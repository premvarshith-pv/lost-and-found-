import { Router, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { authenticate, AuthRequest } from '../middleware/auth';
import { suggestSafeHandoverLocation } from '../config/campusLocations';

const router = Router();

router.get('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const isAdmin = req.user!.role === 'ADMIN';
    const userId = req.user!.userId;

    const recoveries = await prisma.recoveryRequest.findMany({
      where: isAdmin
        ? {}
        : {
            OR: [{ claimantId: userId }, { finderId: userId }],
          },
      include: {
        match: {
          include: {
            lostItem: { select: { id: true, title: true, category: true, locationName: true } },
            foundItem: { select: { id: true, title: true, category: true, storageLocation: true } },
          },
        },
        claimant: { select: { id: true, name: true, email: true, department: true } },
        finder: { select: { id: true, name: true, email: true, department: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });

    res.json({ recoveries });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load recovery requests' });
  }
});

router.post('/:id/approve', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    if (req.user!.role !== 'ADMIN') {
      res.status(403).json({ error: 'Only a Campus Administrator can approve sensitive recoveries.' });
      return;
    }

    const id = req.params.id as string;
    const recovery = await prisma.recoveryRequest.findUnique({
      where: { id },
      include: { match: { include: { lostItem: true } } },
    });
    if (!recovery) {
      res.status(404).json({ error: 'Recovery request not found' });
      return;
    }

    const updated = await prisma.recoveryRequest.update({
      where: { id },
      data: {
        status: 'APPROVED',
        approvedById: req.user!.userId,
        adminConfirmed: true,
        notes: (req.body?.notes as string) || 'Approved by Campus Administrator.',
      },
    });

    await prisma.match.update({
      where: { id: recovery.matchId },
      data: { status: 'VERIFIED' },
    });

    await prisma.notification.create({
      data: {
        userId: recovery.claimantId,
        type: 'RECOVERY_UPDATE',
        title: 'Recovery Approved by Campus Admin',
        message: `Your claim for "${recovery.match.lostItem.title}" has been approved. Please schedule a safe campus handover.`,
        link: '/recovery',
        relatedId: id,
      },
    });

    res.json({ recovery: updated });
  } catch (err) {
    res.status(500).json({ error: 'Failed to approve recovery' });
  }
});

router.post('/:id/schedule', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string;
    const schema = z.object({
      handoverLocation: z.string().min(2).max(200),
      handoverTime: z.string().min(2).max(100),
      notes: z.string().max(500).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please specify a handover location and time.' });
      return;
    }

    const recovery = await prisma.recoveryRequest.findUnique({
      where: { id },
      include: { match: { include: { lostItem: true } } },
    });
    if (!recovery) {
      res.status(404).json({ error: 'Recovery request not found' });
      return;
    }

    if (
      req.user!.role !== 'ADMIN' &&
      recovery.claimantId !== req.user!.userId &&
      recovery.finderId !== req.user!.userId
    ) {
      res.status(403).json({ error: 'Unauthorized to schedule this handover.' });
      return;
    }

    if (recovery.requiresAdminApproval && recovery.status === 'PENDING_APPROVAL') {
      res.status(400).json({
        error: 'This sensitive item requires Campus Administrator approval before scheduling handover.',
      });
      return;
    }

    const location =
      parsed.data.handoverLocation ||
      suggestSafeHandoverLocation(recovery.match.lostItem.category);

    const updated = await prisma.recoveryRequest.update({
      where: { id },
      data: {
        status: 'HANDOVER_SCHEDULED',
        handoverLocation: location,
        handoverTime: parsed.data.handoverTime,
        notes: parsed.data.notes || recovery.notes,
      },
    });

    const otherUserId =
      req.user!.userId === recovery.claimantId ? recovery.finderId : recovery.claimantId;

    await prisma.notification.create({
      data: {
        userId: otherUserId,
        type: 'RECOVERY_UPDATE',
        title: 'Handover Scheduled',
        message: `Handover for "${recovery.match.lostItem.title}" is scheduled at ${location} (${parsed.data.handoverTime}).`,
        link: '/recovery',
        relatedId: id,
      },
    });

    res.json({ recovery: updated });
  } catch (err) {
    res.status(500).json({ error: 'Failed to schedule handover' });
  }
});

router.post('/:id/confirm', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string;
    const recovery = await prisma.recoveryRequest.findUnique({
      where: { id },
      include: { match: { include: { lostItem: true } } },
    });
    if (!recovery) {
      res.status(404).json({ error: 'Recovery request not found' });
      return;
    }

    const userId = req.user!.userId;
    const isAdmin = req.user!.role === 'ADMIN';
    const isClaimant = recovery.claimantId === userId;
    const isFinder = recovery.finderId === userId;

    if (!isAdmin && !isClaimant && !isFinder) {
      res.status(403).json({ error: 'Unauthorized to confirm this recovery.' });
      return;
    }

    const nextClaimant = recovery.claimantConfirmed || isClaimant;
    const nextFinder = recovery.finderConfirmed || isFinder;
    const nextAdmin = recovery.adminConfirmed || isAdmin;

    // Require explicit confirmation (claimant + finder, or admin override)
    const fullyConfirmed = (nextClaimant && nextFinder) || isAdmin;

    const updated = await prisma.recoveryRequest.update({
      where: { id },
      data: {
        claimantConfirmed: nextClaimant,
        finderConfirmed: nextFinder,
        adminConfirmed: nextAdmin,
        status: fullyConfirmed ? 'CONFIRMED' : 'RETURNED',
      },
    });

    if (fullyConfirmed) {
      await prisma.$transaction([
        prisma.match.update({
          where: { id: recovery.matchId },
          data: { status: 'RECOVERED' },
        }),
        prisma.lostItem.update({
          where: { id: recovery.match.lostItemId },
          data: { status: 'RECOVERED' },
        }),
        prisma.foundItem.update({
          where: { id: recovery.match.foundItemId },
          data: { status: 'RECOVERED' },
        }),
        prisma.notification.createMany({
          data: [
            {
              userId: recovery.claimantId,
              type: 'RECOVERY_CONFIRMED',
              title: 'Item Successfully Recovered!',
              message: `Recovery confirmed for "${recovery.match.lostItem.title}". Case closed.`,
              link: '/recovery',
              relatedId: id,
            },
            {
              userId: recovery.finderId,
              type: 'RECOVERY_CONFIRMED',
              title: 'Item Return Confirmed!',
              message: `Thank you for returning "${recovery.match.lostItem.title}"! Case closed.`,
              link: '/recovery',
              relatedId: id,
            },
          ],
        }),
      ]);
    }

    res.json({ recovery: updated, fullyConfirmed });
  } catch (err) {
    res.status(500).json({ error: 'Failed to confirm recovery' });
  }
});

export default router;
