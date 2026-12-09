import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const isVercel = Boolean(process.env.VERCEL);

export const env = {
  port: parseInt(process.env.PORT || '5000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: process.env.DATABASE_URL || (isVercel ? 'file:/tmp/dev.db' : 'file:./dev.db'),
  jwtSecret: process.env.JWT_SECRET || 'lost-and-found-detective-dev-secret-2026',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
  aiProvider: process.env.AI_PROVIDER || 'gemini',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  uploadDir: isVercel
    ? '/tmp/uploads'
    : path.resolve(__dirname, '../../', process.env.UPLOAD_DIR || 'uploads'),
  maxFileSizeBytes: parseInt(process.env.MAX_FILE_SIZE_MB || '5', 10) * 1024 * 1024,
  matchThresholds: {
    high: 80,
    possible: 60,
  },
};

export const isGeminiConfigured = (): boolean => {
  return Boolean(
    env.geminiApiKey &&
      env.geminiApiKey.length > 10 &&
      !env.geminiApiKey.includes('your-gemini-api-key')
  );
};
