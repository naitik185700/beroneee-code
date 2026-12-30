import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ok, fail, route, parseBody, audit, clientIp } from '@/lib/api';
import { requirePermission, assertCsrf } from '@/lib/auth';
import { cancelOrder, transitionOrder } from '@/server/services/orders';

export const GET = route(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  await requirePermission('orders.read');
  const { id } = await ctx.params;
  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, name: true, email: true, phone: true } },
      items: true,
      addresses: true,
      history: { orderBy: { createdAt: 'asc' } },
      payments: { include: { transactions: { orderBy: { createdAt: 'desc' } }, refunds: true } },
      shipments: { include: { events: { orderBy: { occurredAt: 'desc' } } } },
      returns: { include: { items: true } },
    },
  });
  if (!order) return fail(404, 'Order not found', 'not_found');
  return ok({
    ...order,
    subtotal: order.subtotal.toString(),
    discountTotal: order.discountTotal.toString(),
    shippingTotal: order.shippingTotal.toString(),
    taxTotal: order.taxTotal.toString(),
    grandTotal: order.grandTotal.toString(),
  });
});

const patchSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('status'),
    status: z.enum(['CONFIRMED', 'PROCESSING', 'PACKED', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'RETURNED']),
    note: z.string().max(400).optional(),
  }),
  z.object({
    action: z.literal('cancel'),
    note: z.string().min(2).max(400),
  }),
  z.object({
    action: z.literal('shipment'),
    provider: z.string().trim().min(2).max(80),
    trackingNumber: z.string().trim().min(2).max(120),
  }),
  z.object({
    action: z.literal('note'),
    internalNotes: z.string().max(2000),
  }),
]);

export const PATCH = route(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const b = await parseBody(req, patchSchema);

  if (b.action === 'cancel') {
    const user = await requirePermission('orders.cancel');
    assertCsrf(user, req);
    await cancelOrder(id, b.note, user.userId);
    await audit(user.userId, 'ORDER_CANCEL', 'Order', id, { note: b.note }, clientIp(req));
    return ok({ cancelled: true });
  }

  const user = await requirePermission('orders.update');
  assertCsrf(user, req);

  if (b.action === 'status') {
    const updated = await transitionOrder(id, b.status, user.userId, b.note);
    await audit(user.userId, 'ORDER_STATUS', 'Order', id, { to: b.status }, clientIp(req));
    return ok(updated);
  }

  if (b.action === 'shipment') {
    const shipment = await prisma.shipment.create({
      data: {
        orderId: id,
        provider: b.provider,
        trackingNumber: b.trackingNumber,
        status: 'SHIPPED',
        shippedAt: new Date(),
        events: { create: [{ status: 'SHIPPED', note: `Dispatched via ${b.provider}`, source: 'MANUAL' }] },
      },
    });
    await audit(user.userId, 'ORDER_SHIPMENT', 'Order', id, b, clientIp(req));
    return ok(shipment);
  }

  const updated = await prisma.order.update({ where: { id }, data: { internalNotes: b.internalNotes } });
  return ok(updated);
});
