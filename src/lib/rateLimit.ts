import { prisma } from '@/lib/prisma';

/**
 * Login throttling is persisted on the User row (failedLogins / lockedUntil) so it
 * survives restarts and works across instances. A small in-memory IP limiter adds
 * a per-process burst guard for generic endpoints.
 */
const hits = new Map<string, { count: number; reset: number }>();

export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = hits.get(key);
  if (!entry || entry.reset < now) {
    hits.set(key, { count: 1, reset: now + windowMs });
    return true;
  }
  entry.count += 1;
  return entry.count <= limit;
}

export const MAX_FAILED_LOGINS = 5;
export const LOCK_MS = 15 * 60 * 1000;

export async function recordFailedLogin(userId: string) {
  const u = await prisma.user.update({ where: { id: userId }, data: { failedLogins: { increment: 1 } } });
  if (u.failedLogins >= MAX_FAILED_LOGINS) {
    await prisma.user.update({ where: { id: userId }, data: { lockedUntil: new Date(Date.now() + LOCK_MS), failedLogins: 0 } });
  }
}

export const resetFailedLogins = (userId: string) =>
  prisma.user.update({ where: { id: userId }, data: { failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() } });
