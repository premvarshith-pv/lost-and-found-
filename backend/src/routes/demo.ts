import { Router, Response } from 'express';
import { prisma } from '../config/prisma';
import { authenticate, AuthRequest } from '../middleware/auth';
import { orchestrator } from '../ai/orchestrator';
import { seedDatabase } from '../seed';
import { CAMPUS_LOCATIONS, ITEM_CATEGORIES } from '../config/campusLocations';
import { aiProvider } from '../ai/aiProvider';

const router = Router();

router.get('/health', (_req, res: Response) => {
  res.json({
    status: 'ok',
    aiMode: aiProvider.isLiveAI() ? 'GEMINI_LIVE' : 'DEMO_DETERMINISTIC',
    provider: aiProvider.name,
  });
});

router.get('/campus-locations', (_req, res: Response) => {
  res.json({ locations: CAMPUS_LOCATIONS, categories: ITEM_CATEGORIES });
});

router.get('/agent-activity', authenticate, async (_req: AuthRequest, res: Response) => {
  try {
    const executions = await prisma.agentExecution.findMany({
      orderBy: { createdAt: 'desc' },
      take: 60,
    });
    res.json({ executions });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load agent activity' });
  }
});

router.post('/demo/run-detective', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    let { lostItemId, foundItemId, scenario } = req.body || {};

    if (!lostItemId || !foundItemId) {
      const lostItems = await prisma.lostItem.findMany({ orderBy: { createdAt: 'asc' } });
      const foundItems = await prisma.foundItem.findMany({ orderBy: { createdAt: 'asc' } });

      if (scenario === 'negative') {
        // Pick mismatched items (e.g. Wallet vs Textbook) to demonstrate negative case
        const wallet = lostItems.find((i) => i.category === 'Wallets and purses') || lostItems[0];
        const book = foundItems.find((i) => i.category === 'Books') || foundItems[foundItems.length - 1];
        lostItemId = wallet?.id;
        foundItemId = book?.id;
      } else {
        const walletLost = lostItems.find((i) => i.category === 'Wallets and purses') || lostItems[0];
        const walletFound = foundItems.find((i) => i.category === 'Wallets and purses') || foundItems[0];
        lostItemId = walletLost?.id;
        foundItemId = walletFound?.id;
      }
    }

    if (!lostItemId || !foundItemId) {
      res.status(400).json({ error: 'No sample lost/found items available. Reset demo data first.' });
      return;
    }

    const result = await orchestrator.runDemoDetective(lostItemId, foundItemId);
    res.json(result);
  } catch (err) {
    console.error('Demo detective error:', err);
    res.status(500).json({ error: 'Failed to run AI Detective pipeline' });
  }
});

router.post('/demo/reset', authenticate, async (_req: AuthRequest, res: Response) => {
  try {
    const stats = await seedDatabase();
    res.json({ message: 'Demo data reset successfully.', stats });
  } catch (err) {
    console.error('Reset demo error:', err);
    res.status(500).json({ error: 'Failed to reset demo data' });
  }
});

export default router;
