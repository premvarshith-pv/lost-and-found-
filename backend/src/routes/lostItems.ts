import { Router, Response } from 'express';
import { z } from 'zod';
import path from 'path';
import { prisma } from '../config/prisma';
import { authenticate, AuthRequest, optionalAuthenticate } from '../middleware/auth';
import { uploadImages } from '../middleware/upload';
import { findLocationByName } from '../config/campusLocations';
import { maskSensitiveText, maskUserContact } from '../utils/security';
import { orchestrator } from '../ai/orchestrator';

const router = Router();

const createLostSchema = z.object({
  title: z.string().min(2).max(140),
  category: z.string().min(2).max(60),
  description: z.string().min(5).max(2000),
  dateLost: z.string(),
  timeLost: z.string().optional(),
  locationName: z.string().min(2).max(140),
  latitude: z.coerce.number().optional(),
  longitude: z.coerce.number().optional(),
  color: z.string().max(60).optional(),
  brand: z.string().max(80).optional(),
  distinctiveFeatures: z.string().max(500).optional(),
  contactPreference: z.string().max(60).optional(),
});

function serializeImage(img: { id: string; filePath: string; originalName: string; mimeType: string }) {
  return {
    id: img.id,
    url: `/uploads/${path.basename(img.filePath)}`,
    originalName: img.originalName,
    mimeType: img.mimeType,
  };
}

router.post(
  '/',
  authenticate,
  uploadImages.array('images', 4),
  async (req: AuthRequest, res: Response) => {
    try {
      const parsed = createLostSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid lost item data' });
        return;
      }

      const data = parsed.data;
      const loc = findLocationByName(data.locationName);
      const lat = data.latitude ?? loc?.latitude ?? 37.4275;
      const lng = data.longitude ?? loc?.longitude ?? -122.1697;

      const files = (req.files as Express.Multer.File[]) || [];

      const item = await prisma.lostItem.create({
        data: {
          userId: req.user!.userId,
          title: data.title.trim(),
          category: data.category.trim(),
          description: data.description.trim(),
          dateLost: new Date(data.dateLost),
          timeLost: data.timeLost?.trim() || null,
          locationName: data.locationName.trim(),
          latitude: lat,
          longitude: lng,
          color: data.color?.trim() || null,
          brand: data.brand?.trim() || null,
          distinctiveFeatures: data.distinctiveFeatures?.trim() || null,
          contactPreference: data.contactPreference?.trim() || 'IN_APP',
          images: {
            create: files.map((f) => ({
              filePath: f.path,
              originalName: f.originalname,
              mimeType: f.mimetype,
              sizeBytes: f.size,
            })),
          },
        },
        include: { images: true },
      });

      await prisma.activityLog.create({
        data: {
          userId: req.user!.userId,
          action: 'LOST_ITEM_REPORTED',
          entityType: 'LostItem',
          entityId: item.id,
          detailsJson: JSON.stringify({ title: item.title, category: item.category }),
        },
      });

      // Trigger multi-agent AI orchestrator
      const orchestration = await orchestrator.processLostItem(item.id);

      const updated = await prisma.lostItem.findUnique({
        where: { id: item.id },
        include: {
          images: true,
          matches: {
            include: { foundItem: { include: { images: true } } },
            orderBy: { score: 'desc' },
          },
        },
      });

      res.status(201).json({
        item: {
          ...updated,
          images: updated?.images.map(serializeImage) || [],
        },
        orchestration,
      });
    } catch (err) {
      console.error('Create lost item error:', err);
      res.status(500).json({ error: 'Failed to submit lost item report' });
    }
  }
);

router.get('/', optionalAuthenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { q, category, status, mine } = req.query as Record<string, string>;
    const where: Record<string, unknown> = {};

    if (category && category !== 'ALL') {
      where.category = category;
    }
    if (status && status !== 'ALL') {
      where.status = status;
    }
    if (mine === 'true' && req.user) {
      where.userId = req.user.userId;
    }

    const items = await prisma.lostItem.findMany({
      where,
      include: {
        images: true,
        user: { select: { id: true, name: true, email: true, department: true, role: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Natural language query filtering across description, location, date, color, brand
    let filtered = items;
    if (q && q.trim().length > 0) {
      const tokens = q
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((t) => t.length > 2 && !['lost', 'near', 'the', 'and', 'with', 'yesterday', 'today'].includes(t));

      if (tokens.length > 0) {
        filtered = items
          .map((item) => {
            const haystack = `${item.title} ${item.category} ${item.description} ${item.locationName} ${item.color || ''} ${item.brand || ''} ${item.distinctiveFeatures || ''}`.toLowerCase();
            const hits = tokens.filter((t) => haystack.includes(t)).length;
            return { item, hits };
          })
          .filter((entry) => entry.hits > 0)
          .sort((a, b) => b.hits - a.hits)
          .map((entry) => entry.item);
      }
    }

    const isAdmin = req.user?.role === 'ADMIN';
    const sanitized = filtered.map((item) => {
      const isOwner = req.user?.userId === item.userId;
      const reveal = isAdmin || isOwner;
      return {
        ...item,
        description: reveal ? item.description : maskSensitiveText(item.description, item.category),
        distinctiveFeatures: reveal
          ? item.distinctiveFeatures
          : maskSensitiveText(item.distinctiveFeatures, item.category),
        user: maskUserContact(item.user, reveal),
        images: item.images.map(serializeImage),
      };
    });

    res.json({ items: sanitized });
  } catch (err) {
    console.error('Get lost items error:', err);
    res.status(500).json({ error: 'Failed to load lost items' });
  }
});

router.get('/:id', optionalAuthenticate, async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string;
    const item = await prisma.lostItem.findUnique({
      where: { id },
      include: {
        images: true,
        user: { select: { id: true, name: true, email: true, department: true, role: true } },
        matches: { orderBy: { score: 'desc' } },
      },
    });
    if (!item) {
      res.status(404).json({ error: 'Lost item not found' });
      return;
    }

    const reveal = req.user?.role === 'ADMIN' || req.user?.userId === item.userId;
    res.json({
      item: {
        ...item,
        description: reveal ? item.description : maskSensitiveText(item.description, item.category),
        user: maskUserContact(item.user, reveal),
        images: item.images.map(serializeImage),
      },
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load lost item' });
  }
});

router.patch('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string;
    const existing = await prisma.lostItem.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Lost item not found' });
      return;
    }
    if (existing.userId !== req.user!.userId && req.user!.role !== 'ADMIN') {
      res.status(403).json({ error: 'You can only edit your own lost-item reports.' });
      return;
    }

    const schema = z.object({
      title: z.string().min(2).max(140).optional(),
      description: z.string().min(5).max(2000).optional(),
      locationName: z.string().min(2).max(140).optional(),
      status: z.enum(['OPEN', 'MATCHED', 'VERIFIED', 'RECOVERED', 'CLOSED']).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid update payload' });
      return;
    }

    const updated = await prisma.lostItem.update({
      where: { id },
      data: parsed.data,
      include: { images: true },
    });

    res.json({ item: { ...updated, images: updated.images.map(serializeImage) } });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update lost item' });
  }
});

router.delete('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string;
    const existing = await prisma.lostItem.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Lost item not found' });
      return;
    }
    if (existing.userId !== req.user!.userId && req.user!.role !== 'ADMIN') {
      res.status(403).json({ error: 'You can only delete your own lost-item reports.' });
      return;
    }

    await prisma.lostItem.delete({ where: { id } });
    res.json({ message: 'Lost item report deleted.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete lost item' });
  }
});

router.post('/:id/flag', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string;
    const reason = (req.body?.reason as string) || 'Suspicious or inaccurate report';
    await prisma.lostItem.update({
      where: { id },
      data: { flagged: true, flagReason: reason },
    });
    res.json({ message: 'Report flagged for administrator review.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to flag report' });
  }
});

export default router;
