import fs from 'fs';
import path from 'path';
import { PrismaClient } from '@prisma/client';

if (process.env.VERCEL) {
  const tmpDb = '/tmp/dev.db';
  if (!fs.existsSync(tmpDb)) {
    const templateDb = path.resolve(__dirname, '../../prisma/seed-template.db');
    if (fs.existsSync(templateDb)) {
      fs.copyFileSync(templateDb, tmpDb);
    }
  }
  process.env.DATABASE_URL = `file:${tmpDb}`;
}

export const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
});
