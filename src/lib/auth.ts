import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { cookies } from 'next/headers';
import { prisma, isDatabaseConfigured } from './db';

export const AUTH_COOKIE_NAME = 'dairy_admin_token';

function getJwtSecret(): string {
  const secret =
    process.env.JWT_SECRET ||
    process.env.ADMIN_SESSION_SECRET ||
    (process.env.NODE_ENV !== 'production'
      ? 'dev-only-local-secret-change-in-prod'
      : '');
  if (!secret) {
    throw new Error('JWT_SECRET environment variable is required in production.');
  }
  return secret;
}

export interface AdminSessionPayload {
  userId: string;
  email: string;
  role: string;
  name: string;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function signToken(payload: AdminSessionPayload): string {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: '7d' });
}

export function verifyToken(token: string): AdminSessionPayload | null {
  try {
    return jwt.verify(token, getJwtSecret()) as AdminSessionPayload;
  } catch {
    return null;
  }
}

export async function getCurrentAdmin(): Promise<AdminSessionPayload | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;
    if (!token) return null;

    const payload = verifyToken(token);
    if (!payload || !payload.userId || payload.role !== 'ADMIN') return null;

    if (!isDatabaseConfigured()) {
      return payload;
    }

    try {
      let user = await prisma.user.findUnique({
        where: { id: payload.userId },
        select: { id: true, email: true, role: true, name: true },
      });

      if (!user && payload.email) {
        user = await prisma.user.findUnique({
          where: { email: payload.email.toLowerCase().trim() },
          select: { id: true, email: true, role: true, name: true },
        });
      }

      if (user && user.role === 'ADMIN') {
        return {
          userId: user.id,
          email: user.email,
          role: user.role,
          name: user.name,
        };
      }

      const envAdminEmail = (process.env.ADMIN_EMAIL || '').toLowerCase().trim();
      if (
        payload.userId === 'admin-env' &&
        envAdminEmail &&
        payload.email?.toLowerCase().trim() === envAdminEmail
      ) {
        return payload;
      }

      return null;
    } catch {
      // If DB temporarily unreachable, trust cryptographically verified JWT admin payload
      return payload;
    }
  } catch {
    return null;
  }
}
