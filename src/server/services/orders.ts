import { randomBytes } from 'node:crypto';
import { Prisma, type OrderStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { HttpError } from '@/lib/auth';
import { priceCart } from '@/server/services/pricing';
import { reserveStock, releaseStock, commitReservation } from '@/server/services/inventory';
import { allocateEditionSerialsTx } from '@/server/services/editions';
import { createGatewayOrder, razorpayConfigured } from '@/lib/payments';
import { D } from '@/lib/money';

export interface CheckoutInput {
  items: { variantId: string; quantity: number }[];
  couponCode?: string | null;
  paymentMethod: 'RAZORPAY' | 'COD';
  idempotencyKey: string;
  userId?: string | null;
  customer: { fullName: string; email: string; phone: string };
  address: { line1: string; line2?: string | null; city: string; state: string; pincode: string; country: string };
}

const RESERVATION_MINUTES = 30;
const orderNumber = () => `BN-${Date.now().toString(36).toUpperCase()}-${randomBytes(2).toString('hex').toUpperCase()}`;

async function isCodEnabled() {
  const s = await prisma.storeSetting.findUnique({ where: { key: 'store.codEnabled' } });
  return s?.value === true;
}

/** Creates an order idempotently. Totals are recomputed server-side; stock is reserved atomically. */
export async function createOrder(input: CheckoutInput) {
  const existing = await prisma.order.findUnique({ where: { idempotencyKey: input.idempotencyKey }, include: { payments: true } });
  if (existing) return { order: existing, replay: true as const };

  if (input.paymentMethod === 'COD' && !(await isCodEnabled())) throw new HttpError(400, 'Cash on delivery is unavailable', 'cod_disabled');
  if (input.paymentMethod === 'RAZORPAY' && !razorpayConfigured()) throw new HttpError(503, 'Online payments are not configured', 'payments_unconfigured');

  const priced = await priceCart(input.items, { couponCode: input.couponCode, userId: input.userId, pincode: input.address.pincode, state: input.address.state });
  const minOrder = await prisma.storeSetting.findUnique({ where: { key: 'store.minOrderAmount' } });
  if (typeof minOrder?.value === 'number' && priced.grandTotal.lt(minOrder.value)) throw new HttpError(400, 'Order below minimum amount', 'min_order');

  let order;
  try {
    order = await prisma.$transaction(async (tx) => {
      for (const l of priced.lines) await reserveStock(tx, l.variantId, l.quantity);
      const o = await tx.order.create({
        data: {
          orderNumber: orderNumber(), userId: input.userId ?? null, email: input.customer.email.toLowerCase(), phone: input.customer.phone,
          paymentMethod: input.paymentMethod, status: 'PENDING', paymentStatus: input.paymentMethod === 'COD' ? 'PENDING' : 'INITIATED',
          subtotal: priced.subtotal, discountTotal: priced.discountTotal, shippingTotal: priced.shippingTotal, taxTotal: priced.taxTotal,
          grandTotal: priced.grandTotal, couponCode: priced.couponCode, idempotencyKey: input.idempotencyKey,
          items: { create: priced.lines.map((l) => ({ productId: l.productId, variantId: l.variantId, name: l.name, sku: l.sku, size: l.size, color: l.color, unitPrice: l.unitPrice, quantity: l.quantity, taxAmount: l.taxAmount, lineTotal: l.lineTotal })) },
          addresses: { create: [{ type: 'SHIPPING', fullName: input.customer.fullName, phone: input.customer.phone, ...input.address, line2: input.address.line2 ?? null }] },
          history: { create: [{ toStatus: 'PENDING', note: 'Order placed' }] },
          payments: { create: [{ method: input.paymentMethod, status: input.paymentMethod === 'COD' ? 'PENDING' : 'INITIATED', amount: priced.grandTotal }] },
        },
        include: { payments: true },
      });
      await tx.stockReservation.createMany({
        data: priced.lines.map((l) => ({ variantId: l.variantId, orderId: o.id, quantity: l.quantity, expiresAt: new Date(Date.now() + RESERVATION_MINUTES * 60_000) })),
      });
      if (priced.couponId) {
        await tx.coupon.update({ where: { id: priced.couponId }, data: { usedCount: { increment: 1 } } });
        await tx.couponUsage.create({ data: { couponId: priced.couponId, userId: input.userId ?? null, orderId: o.id, amount: priced.discountTotal } });
      }
      return o;
    });
  } catch (e) {
    // Concurrent duplicate request with the same idempotency key
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
      const dup = await prisma.order.findUnique({ where: { idempotencyKey: input.idempotencyKey }, include: { payments: true } });
      if (dup) return { order: dup, replay: true as const };
    }
    throw e;
  }

  if (input.paymentMethod === 'COD') {
    await confirmOrder(order.id, 'COD order confirmed');
  } else {
    try {
      const gw = await createGatewayOrder(priced.grandTotal, order.orderNumber);
      await prisma.payment.update({
        where: { id: order.payments[0]!.id },
        data: { gatewayOrderId: gw.id, status: 'PENDING', transactions: { create: [{ kind: 'CREATE', status: 'OK', gatewayRef: gw.id, amount: priced.grandTotal }] } },
      });
      await prisma.order.update({ where: { id: order.id }, data: { paymentStatus: 'PENDING' } });
      return { order: { ...order, paymentStatus: 'PENDING' as const }, replay: false as const, gatewayOrderId: gw.id };
    } catch (e) {
      await cancelOrder(order.id, 'Gateway order creation failed', null);
      throw e;
    }
  }
  return { order, replay: false as const };
}

const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PROCESSING', 'CANCELLED'],
  PROCESSING: ['PACKED', 'CANCELLED'],
  PACKED: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['OUT_FOR_DELIVERY', 'DELIVERED', 'RETURNED'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'RETURNED'],
  DELIVERED: ['RETURNED'],
  CANCELLED: [],
  RETURNED: [],
};

export async function transitionOrder(orderId: string, to: OrderStatus, actorUserId: string | null, note?: string) {
  return prisma.$transaction(async (tx) => {
    const o = await tx.order.findUnique({ where: { id: orderId } });
    if (!o) throw new HttpError(404, 'Order not found', 'not_found');
    if (!TRANSITIONS[o.status].includes(to)) throw new HttpError(409, `Cannot move order from ${o.status} to ${to}`, 'bad_transition');
    const u = await tx.order.update({ where: { id: orderId }, data: { status: to } });
    await tx.orderStatusHistory.create({ data: { orderId, fromStatus: o.status, toStatus: to, note: note ?? null, actorUserId } });
    return u;
  });
}

/** Moves a PENDING order to CONFIRMED, commits reserved stock, and updates edition sold/sold-out state (idempotent). */
export async function confirmOrder(orderId: string, note: string) {
  await prisma.$transaction(async (tx) => {
    const o = await tx.order.findUnique({
      where: { id: orderId },
      include: { reservations: { where: { status: 'ACTIVE' } }, items: true },
    });
    if (!o || o.status !== 'PENDING') return;
    for (const r of o.reservations) {
      await commitReservation(tx, r.variantId, r.quantity, o.orderNumber);
      await tx.stockReservation.update({ where: { id: r.id }, data: { status: 'COMMITTED' } });
    }

    // Allocate permanent EditionSerial & OwnershipRecord for any formal Edition items
    for (const it of o.items) {
      await allocateEditionSerialsTx(tx, {
        orderId: o.id,
        orderItemId: it.id,
        productId: it.productId,
        variantId: it.variantId,
        quantity: it.quantity,
        userId: o.userId,
      });
    }

    // Track soldQuantity & lock sold-out limited editions permanently
    const byProduct = new Map<string, number>();
    for (const it of o.items) {
      byProduct.set(it.productId, (byProduct.get(it.productId) ?? 0) + it.quantity);
    }
    for (const [productId, soldQty] of byProduct.entries()) {
      const updated = await tx.product.update({
        where: { id: productId },
        data: { soldQuantity: { increment: soldQty } },
        include: { variants: { where: { deletedAt: null }, include: { inventory: true } } },
      });
      const remaining = updated.variants.reduce(
        (sum, v) => sum + Math.max(0, (v.inventory?.quantity ?? 0) - (v.inventory?.reserved ?? 0)),
        0,
      );
      if (remaining === 0 && updated.isLimited) {
        await tx.product.update({ where: { id: productId }, data: { isSoldOut: true } });
      }
    }

    await tx.order.update({ where: { id: orderId }, data: { status: 'CONFIRMED' } });
    await tx.orderStatusHistory.create({ data: { orderId, fromStatus: 'PENDING', toStatus: 'CONFIRMED', note } });
  });
}

/**
 * Cancels an order.
 * ACTIVE (unpaid) reservations are safely released.
 * COMMITTED (paid/confirmed) stock is NOT automatically restored to inventory per BERONEE limited-edition rules;
 * an audited ORDER_CANCEL_NO_RESTOCK movement is recorded instead.
 */
export async function cancelOrder(orderId: string, note: string, actorUserId: string | null) {
  await prisma.$transaction(async (tx) => {
    const o = await tx.order.findUnique({ where: { id: orderId }, include: { reservations: true, items: true } });
    if (!o) throw new HttpError(404, 'Order not found', 'not_found');
    if (!TRANSITIONS[o.status].includes('CANCELLED')) throw new HttpError(409, `Cannot cancel an order that is ${o.status}`, 'bad_transition');
    for (const r of o.reservations) {
      if (r.status === 'ACTIVE') {
        await releaseStock(tx, r.variantId, r.quantity);
        await tx.stockReservation.update({ where: { id: r.id }, data: { status: 'RELEASED' } });
      } else if (r.status === 'COMMITTED') {
        const inv = await tx.inventory.findUnique({ where: { variantId: r.variantId } });
        const qtyNow = inv?.quantity ?? 0;
        await tx.inventoryMovement.create({
          data: {
            variantId: r.variantId,
            previousQty: qtyNow,
            newQty: qtyNow,
            delta: 0,
            reason: 'ORDER_CANCEL_NO_RESTOCK',
            reference: o.orderNumber,
            adminUserId: actorUserId,
          },
        });
        const orderItem = o.items.find((it) => it.variantId === r.variantId);
        if (orderItem) {
          const ed = await tx.edition.findUnique({ where: { productId: orderItem.productId }, select: { id: true, soldQuantity: true } });
          if (ed) {
            await tx.editionLedger.create({
              data: {
                editionId: ed.id,
                eventType: 'ORDER_CANCEL_NO_RESTOCK',
                quantityChange: 0,
                previousQuantity: ed.soldQuantity,
                newQuantity: ed.soldQuantity,
                orderId: o.id,
                orderItemId: orderItem.id,
                actorUserId,
                metadata: { note },
              },
            });
          }
        }
        await tx.stockReservation.update({ where: { id: r.id }, data: { status: 'RELEASED' } });
      }
    }
    if (o.paymentStatus !== 'CAPTURED') await tx.payment.updateMany({ where: { orderId, status: { in: ['INITIATED', 'PENDING'] } }, data: { status: 'FAILED' } });
    await tx.order.update({ where: { id: orderId }, data: { status: 'CANCELLED' } });
    await tx.orderStatusHistory.create({ data: { orderId, fromStatus: o.status, toStatus: 'CANCELLED', note, actorUserId } });
  });
}

/** Releases expired, unpaid reservations. Intended for a cron/worker. */
export async function expireStaleReservations(now = new Date()) {
  const stale = await prisma.order.findMany({
    where: { status: 'PENDING', paymentMethod: 'RAZORPAY', reservations: { some: { status: 'ACTIVE', expiresAt: { lt: now } } } },
    select: { id: true },
  });
  for (const o of stale) await cancelOrder(o.id, 'Payment window expired', null).catch(() => undefined);
  return stale.length;
}

/** Marks an order paid from a VERIFIED capture. Idempotent per gateway payment id. */
export async function applyCapturedPayment(gatewayOrderId: string, gatewayPaymentId: string, amountPaise: number, raw: Prisma.InputJsonValue) {
  const payment = await prisma.payment.findUnique({ where: { gatewayOrderId }, include: { order: true } });
  if (!payment) throw new HttpError(404, 'Payment not found', 'not_found');
  if (payment.status === 'CAPTURED') return payment; // duplicate event
  if (!D(amountPaise).div(100).eq(payment.amount)) throw new HttpError(400, 'Amount mismatch', 'amount_mismatch');
  await prisma.$transaction(async (tx) => {
    await tx.payment.update({ where: { id: payment.id }, data: { status: 'CAPTURED', gatewayPaymentId, transactions: { create: [{ kind: 'CAPTURE', status: 'OK', gatewayRef: gatewayPaymentId, amount: payment.amount, rawPayload: raw }] } } });
    await tx.order.update({ where: { id: payment.orderId }, data: { paymentStatus: 'CAPTURED' } });
  });
  await confirmOrder(payment.orderId, 'Payment captured');
  return prisma.payment.findUniqueOrThrow({ where: { id: payment.id } });
}
