import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ok, fail, route, parseBody, audit, clientIp } from '@/lib/api';
import { requirePermission, assertCsrf } from '@/lib/auth';

export const GET = route(async () => {
  await requirePermission('returns.read');
  const rows = await prisma.returnRequest.findMany({
    take: 100,
    orderBy: { createdAt: 'desc' },
    include: {
      order: { select: { orderNumber: true, email: true, grandTotal: true } },
      items: { include: { orderItem: { select: { name: true, size: true, variantId: true } } } },
    },
  });
  return ok(rows);
});

const patchSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(['APPROVED', 'REJECTED', 'RECEIVED', 'INSPECTED', 'REFUNDED', 'CLOSED']),
  inspection: z.enum(['PASSED', 'FAILED']).optional(),
  restock: z.boolean().optional(),
  adminNote: z.string().max(500).optional(),
});

export const PATCH = route(async (req: Request) => {
  const ctx = await requirePermission('returns.manage');
  assertCsrf(ctx, req);
  const b = await parseBody(req, patchSchema);
  const existing = await prisma.returnRequest.findUnique({ where: { id: b.id }, include: { items: { include: { orderItem: true } } } });
  if (!existing) return fail(404, 'Return request not found', 'not_found');

  // Never restock automatically unless inspection passed and restock explicitly approved
  const doRestock = Boolean(b.restock && b.inspection === 'PASSED' && !existing.restock);

  const updated = await prisma.$transaction(async (tx) => {
    const r = await tx.returnRequest.update({
      where: { id: b.id },
      data: {
        status: b.status,
        inspection: b.inspection ?? existing.inspection,
        restock: existing.restock || doRestock,
        adminNote: b.adminNote ?? existing.adminNote,
      },
    });
    if (doRestock) {
      for (const item of existing.items) {
        const inv = await tx.inventory.update({
          where: { variantId: item.orderItem.variantId },
          data: { quantity: { increment: item.quantity } },
        });
        await tx.inventoryMovement.create({
          data: {
            variantId: item.orderItem.variantId,
            previousQty: inv.quantity - item.quantity,
            newQty: inv.quantity,
            delta: item.quantity,
            reason: 'RETURN_RESTOCK',
            reference: existing.id,
            adminUserId: ctx.userId,
          },
        });
      }
    }
    return r;
  });

  await audit(ctx.userId, 'RETURN_UPDATE', 'ReturnRequest', b.id, { status: b.status, restocked: doRestock }, clientIp(req));
  return ok(updated);
});
