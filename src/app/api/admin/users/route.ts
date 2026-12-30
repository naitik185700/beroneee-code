import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ok, route, parseBody, audit, clientIp } from '@/lib/api';
import { requirePermission, assertCsrf } from '@/lib/auth';

export const GET = route(async () => {
  await requirePermission('users.manage');
  const [staff, roles, logs] = await Promise.all([
    prisma.user.findMany({
      where: { type: 'STAFF', deletedAt: null },
      select: {
        id: true,
        name: true,
        email: true,
        status: true,
        lastLoginAt: true,
        roles: { include: { role: { select: { name: true } } } },
      },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.role.findMany({ select: { id: true, name: true, _count: { select: { permissions: true } } }, orderBy: { name: 'asc' } }),
    prisma.auditLog.findMany({
      take: 30,
      orderBy: { createdAt: 'desc' },
      include: { actor: { select: { email: true, name: true } } },
    }),
  ]);
  return ok({
    staff: staff.map((u) => ({ ...u, roles: u.roles.map((r) => r.role.name) })),
    roles,
    auditLogs: logs,
  });
});

const patchSchema = z.object({
  userId: z.string().uuid(),
  status: z.enum(['ACTIVE', 'SUSPENDED']),
});

export const PATCH = route(async (req: Request) => {
  const ctx = await requirePermission('users.manage');
  assertCsrf(ctx, req);
  const b = await parseBody(req, patchSchema);
  const updated = await prisma.user.update({ where: { id: b.userId }, data: { status: b.status } });
  await audit(ctx.userId, 'STAFF_STATUS', 'User', b.userId, { status: b.status }, clientIp(req));
  return ok({ id: updated.id, status: updated.status });
});
