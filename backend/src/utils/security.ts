import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';

export interface JwtPayload {
  userId: string;
  email: string;
  role: string;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function comparePassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

export function verifyToken(token: string): JwtPayload {
  return jwt.verify(token, env.jwtSecret) as JwtPayload;
}

/**
 * Masks sensitive ID numbers, emails, or phone numbers before ownership is verified.
 */
export function maskSensitiveText(text: string | null | undefined, category?: string): string {
  if (!text) return '';
  let masked = text
    // Mask email addresses
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[REDACTED EMAIL]')
    // Mask phone numbers
    .replace(/\b(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/g, '[REDACTED PHONE]');

  if (category === 'ID cards' || category === 'Wallets and purses') {
    // Mask 6+ digit ID/card numbers
    masked = masked.replace(/\b\d{4,16}\b/g, (m) => {
      if (m.length <= 4) return m;
      return '*'.repeat(m.length - 2) + m.slice(-2);
    });
  }
  return masked;
}

export function maskUserContact(user: {
  id: string;
  name: string;
  email?: string;
  department?: string;
  role?: string;
}, revealFull: boolean) {
  if (revealFull) {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      department: user.department,
      role: user.role,
    };
  }
  const firstName = user.name.split(' ')[0];
  return {
    id: user.id,
    name: `${firstName} (Verified Student)`,
    department: user.department,
    role: user.role,
  };
}
