import { Router, Response } from 'express';
import { prisma } from '../config/prisma';
import { authenticate, AuthRequest, requireAdmin } from '../middleware/auth';

const router = Router();

router.use(authenticate, requireAdmin);

router.get('/analytics', async (_req: AuthRequest, res: Response) => {
  try {
    const [
      totalLost,
      totalFound,
      totalMatches,
      recoveredItems,
      matches,
      lostByCategory,
      pendingApprovals,
      flaggedLost,
      flaggedFound,
    ] = await Promise.all([
      prisma.lostItem.count(),
      prisma.foundItem.count(),
      prisma.match.count(),
      prisma.recoveryRequest.count({ where: { status: 'CONFIRMED' } }),
      prisma.match.findMany({ select: { score: true } }),
      prisma.lostItem.groupBy({
        by: ['category'],
        _count: { category: true },
        orderBy: { _count: { category: 'desc' } },
      }),
      prisma.recoveryRequest.count({ where: { status: 'PENDING_APPROVAL' } }),
      prisma.lostItem.count({ where: { flagged: true } }),
      prisma.foundItem.count({ where: { flagged: true } }),
    ]);

    const avgMatchScore =
      matches.length > 0
        ? Math.round(matches.reduce((acc, m) => acc + m.score, 0) / matches.length)
        : 0;

    const totalReports = totalLost + totalFound;
    const recoveryRate = totalLost > 0 ? Math.round((recoveredItems / totalLost) * 100) : 0;

    res.json({
      analytics: {
        totalReports,
        totalLost,
        totalFound,
        totalMatches,
        totalRecovered: recoveredItems,
        recoveryRate,
        avgMatchScore,
        pendingApprovals,
        flaggedReports: flaggedLost + flaggedFound,
        commonCategories: lostByCategory.map((c) => ({
          category: c.category,
          count: c._count.category,
        })),
      },
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load admin analytics' });
  }
});

router.get('/agent-activity', async (_req: AuthRequest, res: Response) => {
  try {
    const executions = await prisma.agentExecution.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    res.json({ executions });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load agent activity' });
  }
});

router.patch('/recovery/:id/approve', async (req: AuthRequest, res: Response) => {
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
        title: 'Admin Approved Sensitive Item Recovery',
        message: `Your claim for "${recovery.match.lostItem.title}" is approved. Proceed to schedule handover.`,
        link: '/recovery',
        relatedId: id,
      },
    });

    res.json({ recovery: updated });
  } catch (err) {
    res.status(500).json({ error: 'Failed to approve recovery' });
  }
});

router.get('/users', async (_req: AuthRequest, res: Response) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        department: true,
        createdAt: true,
        _count: { select: { lostItems: true, foundItems: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ users });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load users' });
  }
});

router.get('/flagged', async (_req: AuthRequest, res: Response) => {
  try {
    const [lostItems, foundItems] = await Promise.all([
      prisma.lostItem.findMany({
        where: { flagged: true },
        include: { user: { select: { id: true, name: true, email: true } } },
      }),
      prisma.foundItem.findMany({
        where: { flagged: true },
        include: { user: { select: { id: true, name: true, email: true } } },
      }),
    ]);
    res.json({ lostItems, foundItems });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load flagged reports' });
  }
});

router.post('/disputes/:matchId/resolve', async (req: AuthRequest, res: Response) => {
  try {
    const matchId = req.params.matchId as string;
    const resolution = (req.body?.resolution as string) || 'APPROVE';
    const nextStatus = resolution === 'REJECT' ? 'REJECTED' : 'VERIFIED';

    const match = await prisma.match.update({
      where: { id: matchId },
      data: { status: nextStatus },
    });

    await prisma.activityLog.create({
      data: {
        userId: req.user!.userId,
        action: `DISPUTE_RESOLVED_${nextStatus}`,
        entityType: 'Match',
        entityId: matchId,
      },
    });

    res.json({ match });
  } catch (err) {
    res.status(500).json({ error: 'Failed to resolve dispute' });
  }
});

export default router;
