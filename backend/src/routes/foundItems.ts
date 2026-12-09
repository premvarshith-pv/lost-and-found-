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

const createFoundSchema = z.object({
  title: z.string().min(2).max(140),
  category: z.string().min(2).max(60),
  description: z.string().min(5).max(2000),
  dateFound: z.string(),
  timeFound: z.string().optional(),
  locationName: z.string().min(2).max(140),
  latitude: z.coerce.number().optional(),
  longitude: z.coerce.number().optional(),
  color: z.string().max(60).optional(),
  brand: z.string().max(80).optional(),
  visibleFeatures: z.string().max(500).optional(),
  storageLocation: z.string().min(2).max(140),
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
      const parsed = createFoundSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid found item data' });
        return;
      }

      const data = parsed.data;
      const loc = findLocationByName(data.locationName);
      const lat = data.latitude ?? loc?.latitude ?? 37.4275;
      const lng = data.longitude ?? loc?.longitude ?? -122.1697;

      const files = (req.files as Express.Multer.File[]) || [];

      const item = await prisma.foundItem.create({
        data: {
          userId: req.user!.userId,
          title: data.title.trim(),
          category: data.category.trim(),
          description: data.description.trim(),
          dateFound: new Date(data.dateFound),
          timeFound: data.timeFound?.trim() || null,
          locationName: data.locationName.trim(),
          latitude: lat,
          longitude: lng,
          color: data.color?.trim() || null,
          brand: data.brand?.trim() || null,
          visibleFeatures: data.visibleFeatures?.trim() || null,
          storageLocation: data.storageLocation.trim(),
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
          action: 'FOUND_ITEM_REPORTED',
          entityType: 'FoundItem',
          entityId: item.id,
          detailsJson: JSON.stringify({ title: item.title, category: item.category }),
        },
      });

      const orchestration = await orchestrator.processFoundItem(item.id);

      const updated = await prisma.foundItem.findUnique({
        where: { id: item.id },
        include: {
          images: true,
          matches: {
            include: { lostItem: { include: { images: true } } },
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
      console.error('Create found item error:', err);
      res.status(500).json({ error: 'Failed to submit found item report' });
    }
  }
);

router.get('/', optionalAuthenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { q, category, status, mine } = req.query as Record<string, string>;
    const where: Record<string, unknown> = {};

    if (category && category !== 'ALL') where.category = category;
    if (status && status !== 'ALL') where.status = status;
    if (mine === 'true' && req.user) where.userId = req.user.userId;

    const items = await prisma.foundItem.findMany({
      where,
      include: {
        images: true,
        user: { select: { id: true, name: true, email: true, department: true, role: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    let filtered = items;
    if (q && q.trim().length > 0) {
      const tokens = q
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((t) => t.length > 2);

      if (tokens.length > 0) {
        filtered = items
          .map((item) => {
            const haystack = `${item.title} ${item.category} ${item.description} ${item.locationName} ${item.color || ''} ${item.brand || ''}`.toLowerCase();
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
        // Hide distinctive visibleFeatures from non-owners/non-admins so verification stays secure
        visibleFeatures: reveal ? item.visibleFeatures : 'Protected for ownership verification',
        description: reveal ? item.description : maskSensitiveText(item.description, item.category),
        user: maskUserContact(item.user, reveal),
        images: item.images.map(serializeImage),
      };
    });

    res.json({ items: sanitized });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load found items' });
  }
});

router.get('/:id', optionalAuthenticate, async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string;
    const item = await prisma.foundItem.findUnique({
      where: { id },
      include: {
        images: true,
        user: { select: { id: true, name: true, email: true, department: true, role: true } },
      },
    });
    if (!item) {
      res.status(404).json({ error: 'Found item not found' });
      return;
    }

    const reveal = req.user?.role === 'ADMIN' || req.user?.userId === item.userId;
    res.json({
      item: {
        ...item,
        visibleFeatures: reveal ? item.visibleFeatures : 'Protected for ownership verification',
        description: reveal ? item.description : maskSensitiveText(item.description, item.category),
        user: maskUserContact(item.user, reveal),
        images: item.images.map(serializeImage),
      },
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load found item' });
  }
});

router.delete('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string;
    const existing = await prisma.foundItem.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Found item not found' });
      return;
    }
    if (existing.userId !== req.user!.userId && req.user!.role !== 'ADMIN') {
      res.status(403).json({ error: 'You can only delete your own found-item reports.' });
      return;
    }

    await prisma.foundItem.delete({ where: { id } });
    res.json({ message: 'Found item report deleted.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete found item' });
  }
});

router.post('/:id/flag', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string;
    const reason = (req.body?.reason as string) || 'Suspicious or inaccurate report';
    await prisma.foundItem.update({
      where: { id },
      data: { flagged: true, flagReason: reason },
    });
    res.json({ message: 'Found item report flagged for administrator review.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to flag report' });
  }
});

export default router;
