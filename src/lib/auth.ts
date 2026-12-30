import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { hash, verify } from '@node-rs/argon2';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { ROLE_PERMISSIONS, type PermissionKey } from '@/server/policies/permissions';

export const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7;
export const ADMIN_SESSION_TTL_MS = 1000 * 60 * 60 * 8;
const COOKIE = { storefront: 'bn_session', admin: 'bn_admin_session' } as const;
export type Scope = keyof typeof COOKIE;

export const hashPassword = (pw: string) =>
  hash(pw, { memoryCost: 19456, timeCost: 2, parallelism: 1 }); // argon2id default
export const verifyPassword = (h: string, pw: string) => verify(h, pw).catch(() => false);

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

export class HttpError extends Error {
  constructor(public status: number, message: string, public code = 'error') {
    super(message);
  }
}

export interface AuthContext {
  userId: string;
  email: string;
  name: string;
  type: 'CUSTOMER' | 'STAFF';
  permissions: Set<string>;
  roles: string[];
  sessionId: string;
  csrfToken: string;
}

export async function createSession(
  userId: string,
  scope: Scope,
  meta: { ip?: string | null; userAgent?: string | null } = {},
) {
  const token = randomBytes(32).toString('hex');
  const csrfToken = randomBytes(24).toString('hex');
  const ttl = scope === 'admin' ? ADMIN_SESSION_TTL_MS : SESSION_TTL_MS;
  const expiresAt = new Date(Date.now() + ttl);
  await prisma.session.create({
    data: { userId, tokenHash: sha256(token), csrfToken, scope, expiresAt, ip: meta.ip ?? null, userAgent: meta.userAgent ?? null },
  });
  const jar = await cookies();
  jar.set(COOKIE[scope], token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    expires: expiresAt,
  });
  return { csrfToken, expiresAt };
}

export async function loadAuthFromToken(token: string | undefined, scope: Scope): Promise<AuthContext | null> {
  if (!token) return null;
  const session = await prisma.session.findUnique({
    where: { tokenHash: sha256(token) },
    include: { user: { include: { roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } } } } },
  });
  if (!session || session.revokedAt || session.expiresAt < new Date() || session.scope !== scope) return null;
  const u = session.user;
  if (u.status !== 'ACTIVE' || u.deletedAt) return null;
  const roles = u.roles.map((r) => r.role.name);
  const permissions = new Set<string>();
  for (const r of u.roles) for (const p of r.role.permissions) permissions.add(p.permission.key);
  return { userId: u.id, email: u.email, name: u.name, type: u.type, permissions, roles, sessionId: session.id, csrfToken: session.csrfToken };
}

export async function getAuth(scope: Scope): Promise<AuthContext | null> {
  const jar = await cookies();
  return loadAuthFromToken(jar.get(COOKIE[scope])?.value, scope);
}

export async function destroySession(scope: Scope) {
  const jar = await cookies();
  const token = jar.get(COOKIE[scope])?.value;
  if (token) await prisma.session.updateMany({ where: { tokenHash: sha256(token) }, data: { revokedAt: new Date() } });
  jar.delete(COOKIE[scope]);
}

export async function revokeAllSessions(userId: string) {
  await prisma.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
}

export function hasPermission(ctx: AuthContext, perm: PermissionKey) {
  return ctx.permissions.has(perm);
}

export async function requirePermission(perm: PermissionKey): Promise<AuthContext> {
  const ctx = await getAuth('admin');
  if (!ctx || ctx.type !== 'STAFF') throw new HttpError(401, 'Authentication required', 'unauthenticated');
  if (!hasPermission(ctx, perm)) throw new HttpError(403, 'Forbidden', 'forbidden');
  return ctx;
}

export async function requireCustomer(): Promise<AuthContext> {
  const ctx = await getAuth('storefront');
  if (!ctx) throw new HttpError(401, 'Authentication required', 'unauthenticated');
  return ctx;
}

/** CSRF: state-changing cookie-authenticated requests must carry the session's token. */
export function assertCsrf(ctx: AuthContext, req: Request) {
  const sent = req.headers.get('x-csrf-token') ?? '';
  const a = Buffer.from(sent);
  const b = Buffer.from(ctx.csrfToken);
  if (a.length !== b.length || !timingSafeEqual(a, b)) throw new HttpError(403, 'Invalid CSRF token', 'csrf');
}

export { ROLE_PERMISSIONS };
