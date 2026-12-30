import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ok, route, parseBody, audit, clientIp } from '@/lib/api';
import { requirePermission, assertCsrf } from '@/lib/auth';
import { adjustStock } from '@/server/services/inventory';

export const GET = route(async (req: Request) => {
  await requirePermission('inventory.read');
  const url = new URL(req.url);
  const lowOnly = url.searchParams.get('lowOnly') === 'true';

  const [rows, movements] = await Promise.all([
    prisma.inventory.findMany({
      where: lowOnly ? { quantity: { lte: 5 } } : undefined,
      include: {
        variant: {
          include: { product: { select: { id: true, name: true, slug: true, sku: true, status: true, basePrice: true } } },
        },
      },
      orderBy: [{ quantity: 'asc' }, { updatedAt: 'desc' }],
    }),
    prisma.inventoryMovement.findMany({
      take: 30,
      orderBy: { createdAt: 'desc' },
      include: {
        variant: { select: { sku: true, size: true, product: { select: { name: true } } } },
        adminUser: { select: { name: true, email: true } },
      },
    }),
  ]);

  const valuation = rows.reduce(
    (sum, r) => sum + r.quantity * Number(r.variant.priceOverride ?? r.variant.product.basePrice),
    0,
  );

  return ok({
    valuation: valuation.toFixed(2),
    items: rows.map((r) => ({
      id: r.id,
      variantId: r.variantId,
      productName: r.variant.product.name,
      productSku: r.variant.product.sku,
      variantSku: r.variant.sku,
      size: r.variant.size,
      color: r.variant.color,
      quantity: r.quantity,
      reserved: r.reserved,
      available: Math.max(0, r.quantity - r.reserved),
      lowStockThreshold: r.lowStockThreshold,
      updatedAt: r.updatedAt,
    })),
    movements: movements.map((m) => ({
      id: m.id,
      sku: m.variant.sku,
      size: m.variant.size,
      productName: m.variant.product.name,
      previousQty: m.previousQty,
      newQty: m.newQty,
      delta: m.delta,
      reason: m.reason,
      reference: m.reference,
      actor: m.adminUser?.name ?? 'System',
      createdAt: m.createdAt,
    })),
  });
});

const adjustSchema = z.object({
  variantId: z.string().uuid(),
  newQuantity: z.number().int().min(0).max(100000),
  reason: z.string().trim().min(2).max(200),
});

export const POST = route(async (req: Request) => {
  const ctx = await requirePermission('inventory.adjust');
  assertCsrf(ctx, req);
  const b = await parseBody(req, adjustSchema);
  const result = await adjustStock(b.variantId, b.newQuantity, b.reason, ctx.userId);
  await audit(ctx.userId, 'INVENTORY_ADJUST', 'Inventory', b.variantId, { ...result, reason: b.reason }, clientIp(req));
  return ok(result);
});
