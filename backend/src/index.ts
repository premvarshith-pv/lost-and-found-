import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import path from 'path';
import fs from 'fs';
import { env } from './config/env';
import authRoutes from './routes/auth';
import lostItemRoutes from './routes/lostItems';
import foundItemRoutes from './routes/foundItems';
import matchRoutes from './routes/matches';
import recoveryRoutes from './routes/recovery';
import notificationRoutes from './routes/notifications';
import adminRoutes from './routes/admin';
import demoRoutes from './routes/demo';

const app = express();

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(
  cors({
    origin: true,
    credentials: true,
  })
);
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 500,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api', apiLimiter);

// Serve uploaded images safely
app.use('/uploads', express.static(env.uploadDir));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/lost-items', lostItemRoutes);
app.use('/api/found-items', foundItemRoutes);
app.use('/api/matches', matchRoutes);
app.use('/api/recovery', recoveryRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', demoRoutes);

// Serve built frontend in unified full-stack deployments
const frontendDist = path.resolve(__dirname, '../../frontend/dist');
if (fs.existsSync(frontendDist)) {
  app.use(express.static(frontendDist));
  app.get(/^(?!\/api|\/uploads).*/, (_req, res) => {
    res.sendFile(path.join(frontendDist, 'index.html'));
  });
}

// Global error handler
app.use(
  (
    err: Error,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    console.error('Unhandled error:', err.message);
    res.status(400).json({ error: err.message || 'An unexpected error occurred.' });
  }
);

if (!process.env.VERCEL) {
  app.listen(env.port, () => {
    console.log(`Lost & Found Detective API running on http://localhost:${env.port}`);
  });
}

export default app;
