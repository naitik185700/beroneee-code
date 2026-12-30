import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { HttpError } from '@/lib/auth';

type Tx = Prisma.TransactionClient;

/**
 * Atomically reserve stock. The single conditional UPDATE guarantees that
 * (quantity - reserved) never drops below zero even under concurrent checkouts.
 */
export async function reserveStock(tx: Tx, variantId: string, qty: number) {
  const n = await tx.$executeRaw`
    UPDATE "Inventory" SET reserved = reserved + ${qty}, "updatedAt" = now()
    WHERE "variantId" = ${variantId}::uuid AND (quantity - reserved) >= ${qty}`;
  if (n !== 1) throw new HttpError(409, 'Insufficient stock', 'out_of_stock');
}

export async function releaseStock(tx: Tx, variantId: string, qty: number) {
  await tx.$executeRaw`
    UPDATE "Inventory" SET reserved = GREATEST(reserved - ${qty}, 0), "updatedAt" = now()
    WHERE "variantId" = ${variantId}::uuid`;
}

/** Convert a reservation into a real stock deduction (on payment capture / COD confirm). */
export async function commitReservation(tx: Tx, variantId: string, qty: number, orderNumber: string) {
  const rows = await tx.$queryRaw<{ quantity: number }[]>`
    UPDATE "Inventory" SET quantity = quantity - ${qty}, reserved = GREATEST(reserved - ${qty}, 0), "updatedAt" = now()
    WHERE "variantId" = ${variantId}::uuid AND quantity >= ${qty}
    RETURNING quantity`;
  if (rows.length !== 1) throw new HttpError(409, 'Stock inconsistency', 'stock_inconsistent');
  const newQty = rows[0]!.quantity;
  await tx.inventoryMovement.create({
    data: { variantId, previousQty: newQty + qty, newQty, delta: -qty, reason: 'ORDER_COMMIT', reference: orderNumber },
  });
}

/** Admin manual adjustment with full audit trail. Locks the row and enforces limited-edition caps. */
export async function adjustStock(variantId: string, newQuantity: number, reason: string, adminUserId: string) {
  if (!Number.isInteger(newQuantity) || newQuantity < 0) throw new HttpError(400, 'Invalid quantity', 'validation');
  if (!reason.trim()) throw new HttpError(400, 'Reason required', 'validation');
  return prisma.$transaction(async (tx) => {
    const variant = await tx.productVariant.findUnique({
      where: { id: variantId },
      include: { product: { include: { variants: { where: { deletedAt: null }, include: { inventory: true } } } } },
    });
    if (!variant) throw new HttpError(404, 'Variant not found', 'not_found');

    const rows = await tx.$queryRaw<{ quantity: number; reserved: number }[]>`
      SELECT quantity, reserved FROM "Inventory" WHERE "variantId" = ${variantId}::uuid FOR UPDATE`;
    if (rows.length !== 1) throw new HttpError(404, 'Inventory not found', 'not_found');
    const { quantity: prev, reserved } = rows[0]!;
    if (newQuantity < reserved) throw new HttpError(409, 'Cannot set stock below reserved quantity', 'below_reserved');

    // Limited-edition protection: prevent exceeding original edition quantity once set
    const product = variant.product;
    if (product.originalEditionQuantity !== null && newQuantity > prev) {
      const otherQty = product.variants
        .filter((v) => v.id !== variantId)
        .reduce((sum, v) => sum + (v.inventory?.quantity ?? 0), 0);
      const projectedTotal = otherQty + newQuantity + product.soldQuantity;
      if (projectedTotal > product.originalEditionQuantity) {
        throw new HttpError(
          409,
          `Cannot exceed original edition quantity of ${product.originalEditionQuantity} pieces`,
          'edition_cap_exceeded',
        );
      }
    }

    await tx.inventory.update({ where: { variantId }, data: { quantity: newQuantity } });
    await tx.inventoryMovement.create({
      data: { variantId, previousQty: prev, newQty: newQuantity, delta: newQuantity - prev, reason, adminUserId },
    });

    // If stock drops to zero on a sold-out limited edition, keep archival lock
    const totalRemaining =
      product.variants
        .filter((v) => v.id !== variantId)
        .reduce((sum, v) => sum + Math.max(0, (v.inventory?.quantity ?? 0) - (v.inventory?.reserved ?? 0)), 0) +
      Math.max(0, newQuantity - reserved);
    if (product.isLimited && totalRemaining === 0 && product.soldQuantity > 0) {
      await tx.product.update({ where: { id: product.id }, data: { isSoldOut: true } });
    }

    return { previous: prev, current: newQuantity };
  });
}
