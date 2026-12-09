import { Router, Response } from 'express';
import path from 'path';
import { prisma } from '../config/prisma';
import { authenticate, AuthRequest } from '../middleware/auth';
import { maskSensitiveText, maskUserContact } from '../utils/security';
import { orchestrator } from '../ai/orchestrator';

const router = Router();

function serializeImages(images: { id: string; filePath: string; originalName: string; mimeType: string }[]) {
  return images.map((img) => ({
    id: img.id,
    url: `/uploads/${path.basename(img.filePath)}`,
    originalName: img.originalName,
    mimeType: img.mimeType,
  }));
}

router.get('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const isAdmin = req.user!.role === 'ADMIN';
    const userId = req.user!.userId;

    const matches = await prisma.match.findMany({
      where: isAdmin
        ? {}
        : {
            OR: [
              { lostItem: { userId } },
              { foundItem: { userId } },
            ],
          },
      include: {
        lostItem: {
          include: {
            images: true,
            user: { select: { id: true, name: true, email: true, department: true, role: true } },
          },
        },
        foundItem: {
          include: {
            images: true,
            user: { select: { id: true, name: true, email: true, department: true, role: true } },
          },
        },
        verificationQuestions: {
          select: { id: true, question: true, hint: true, source: true },
        },
        verificationAttempts: {
          orderBy: { createdAt: 'desc' },
          take: 3,
        },
        recoveryRequests: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { score: 'desc' },
    });

    const formatted = matches.map((m) => {
      const isVerified = m.status === 'VERIFIED' || m.status === 'RECOVERED';
      const isFinder = m.foundItem.userId === userId;
      const revealFoundDetails = isAdmin || isFinder || isVerified;

      return {
        ...m,
        matchingReasons: JSON.parse(m.matchingReasons || '[]'),
        differences: JSON.parse(m.differences || '[]'),
        lostItem: {
          ...m.lostItem,
          images: serializeImages(m.lostItem.images),
          user: maskUserContact(m.lostItem.user, isAdmin || m.lostItem.userId === userId || isVerified),
        },
        foundItem: {
          ...m.foundItem,
          visibleFeatures: revealFoundDetails
            ? m.foundItem.visibleFeatures
            : 'Hidden until ownership verification is completed',
          storageLocation: revealFoundDetails
            ? m.foundItem.storageLocation
            : 'Revealed after verification',
          description: revealFoundDetails
            ? m.foundItem.description
            : maskSensitiveText(m.foundItem.description, m.foundItem.category),
          images: serializeImages(m.foundItem.images),
          user: maskUserContact(m.foundItem.user, revealFoundDetails),
        },
      };
    });

    res.json({ matches: formatted });
  } catch (err) {
    console.error('Get matches error:', err);
    res.status(500).json({ error: 'Failed to load matches' });
  }
});

router.get('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string;
    const userId = req.user!.userId;
    const isAdmin = req.user!.role === 'ADMIN';

    const m = await prisma.match.findUnique({
      where: { id },
      include: {
        lostItem: {
          include: {
            images: true,
            user: { select: { id: true, name: true, email: true, department: true, role: true } },
          },
        },
        foundItem: {
          include: {
            images: true,
            user: { select: { id: true, name: true, email: true, department: true, role: true } },
          },
        },
        verificationQuestions: {
          // NEVER expose expectedAnswer in API responses!
          select: { id: true, question: true, hint: true, source: true },
        },
        verificationAttempts: {
          orderBy: { createdAt: 'desc' },
        },
        recoveryRequests: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!m) {
      res.status(404).json({ error: 'Match not found' });
      return;
    }

    if (!isAdmin && m.lostItem.userId !== userId && m.foundItem.userId !== userId) {
      res.status(403).json({ error: 'You do not have permission to view this match.' });
      return;
    }

    const isVerified = m.status === 'VERIFIED' || m.status === 'RECOVERED';
    const revealFound = isAdmin || m.foundItem.userId === userId || isVerified;

    res.json({
      match: {
        ...m,
        matchingReasons: JSON.parse(m.matchingReasons || '[]'),
        differences: JSON.parse(m.differences || '[]'),
        lostItem: {
          ...m.lostItem,
          images: serializeImages(m.lostItem.images),
          user: maskUserContact(m.lostItem.user, isAdmin || m.lostItem.userId === userId || isVerified),
        },
        foundItem: {
          ...m.foundItem,
          visibleFeatures: revealFound
            ? m.foundItem.visibleFeatures
            : 'Hidden until ownership verification is completed',
          storageLocation: revealFound
            ? m.foundItem.storageLocation
            : 'Revealed after verification',
          description: revealFound
            ? m.foundItem.description
            : maskSensitiveText(m.foundItem.description, m.foundItem.category),
          images: serializeImages(m.foundItem.images),
          user: maskUserContact(m.foundItem.user, revealFound),
        },
      },
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load match details' });
  }
});

router.post('/:id/verify', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string;
    const answers = req.body?.answers;
    if (!Array.isArray(answers) || answers.length === 0) {
      res.status(400).json({ error: 'Please provide answers to the verification questions.' });
      return;
    }

    const match = await prisma.match.findUnique({
      where: { id },
      include: { lostItem: true, verificationQuestions: true },
    });
    if (!match) {
      res.status(404).json({ error: 'Match not found' });
      return;
    }

    if (match.lostItem.userId !== req.user!.userId && req.user!.role !== 'ADMIN') {
      res.status(403).json({ error: 'Only the claimant or an administrator can submit verification.' });
      return;
    }

    // Ensure questions exist
    if (match.verificationQuestions.length === 0) {
      await orchestrator.prepareVerificationAndNotify(match.id);
    }

    const result = await orchestrator.evaluateVerification(
      match.id,
      req.user!.userId,
      answers.map((a) => String(a))
    );

    res.json(result);
  } catch (err) {
    console.error('Verify match error:', err);
    res.status(500).json({ error: 'Failed to verify ownership' });
  }
});

router.post('/:id/reject', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string;
    const match = await prisma.match.findUnique({
      where: { id },
      include: { lostItem: true, foundItem: true },
    });
    if (!match) {
      res.status(404).json({ error: 'Match not found' });
      return;
    }

    if (
      req.user!.role !== 'ADMIN' &&
      match.lostItem.userId !== req.user!.userId &&
      match.foundItem.userId !== req.user!.userId
    ) {
      res.status(403).json({ error: 'Unauthorized to reject this match.' });
      return;
    }

    const updated = await prisma.match.update({
      where: { id },
      data: { status: 'REJECTED' },
    });

    await prisma.activityLog.create({
      data: {
        userId: req.user!.userId,
        action: 'MATCH_REJECTED',
        entityType: 'Match',
        entityId: id,
      },
    });

    res.json({ match: updated });
  } catch (err) {
    res.status(500).json({ error: 'Failed to reject match' });
  }
});

export default router;
