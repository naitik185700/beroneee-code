import { describe, it, expect } from 'vitest';
import { prisma } from '@/lib/prisma';
import { createOrder, cancelOrder, transitionOrder, applyCapturedPayment } from '@/server/services/orders';
import { adjustStock } from '@/server/services/inventory';
import { priceCart } from '@/server/services/pricing';
import { verifyCheckoutSignature, verifyWebhookSignature } from '@/lib/payments';
import { createHmac } from 'node:crypto';

const customer = { fullName: 'T Buyer', email: 'buyer@test.dev', phone: '9999999999' };
const address = { line1: '1 Test St', city: 'Jaipur', state: 'Rajasthan', pincode: '302001', country: 'India' };

async function freshVariant(qty: number) {
  const p = await prisma.product.findFirstOrThrow({ where: { status: 'PUBLISHED' }, include: { variants: true } });
  const v = p.variants[0]!;
  await prisma.inventory.update({ where: { variantId: v.id }, data: { quantity: qty, reserved: 0 } });
  return v;
}
const cod = (variantId: string, quantity: number, key: string, extra: object = {}) =>
  createOrder({ items: [{ variantId, quantity }], paymentMethod: 'COD', idempotencyKey: key, customer, address, ...extra });

describe('pricing (server-side)', () => {
  it('uses DB price, never client price, and applies decimal math', async () => {
    const v = await freshVariant(10);
    const priced = await priceCart([{ variantId: v.id, quantity: 2 }], {});
    const p = await prisma.product.findUniqueOrThrow({ where: { id: v.productId } });
    const unit = (p.salePrice ?? p.basePrice).toString();
    expect(priced.lines[0]!.unitPrice.toString()).toBe(unit);
    expect(priced.subtotal.toString()).toBe(priced.lines[0]!.unitPrice.mul(2).toString());
  });
  it('rejects quantity above stock', async () => {
    const v = await freshVariant(1);
    await expect(priceCart([{ variantId: v.id, quantity: 2 }], {})).rejects.toMatchObject({ status: 409 });
  });
  it('validates coupons server-side', async () => {
    const v = await freshVariant(10);
    await prisma.coupon.create({ data: { code: 'TENOFF', type: 'PERCENTAGE', value: 10, maxDiscount: 100 } });
    const priced = await priceCart([{ variantId: v.id, quantity: 1 }], { couponCode: 'tenoff' });
    expect(Number(priced.discountTotal)).toBeLessThanOrEqual(100);
    await expect(priceCart([{ variantId: v.id, quantity: 1 }], { couponCode: 'NOPE' })).rejects.toMatchObject({ status: 400 });
    await prisma.coupon.create({ data: { code: 'OLD', type: 'FIXED', value: 50, expiresAt: new Date(Date.now() - 1000) } });
    await expect(priceCart([{ variantId: v.id, quantity: 1 }], { couponCode: 'OLD' })).rejects.toMatchObject({ code: 'coupon_expired' });
  });
});

describe('inventory & concurrency', () => {
  it('never oversells under concurrent checkouts', async () => {
    const v = await freshVariant(3);
    const results = await Promise.allSettled(Array.from({ length: 10 }, (_, i) => cod(v.id, 1, `conc-${i}-${Date.now()}`)));
    const okCount = results.filter((r) => r.status === 'fulfilled').length;
    const inv = await prisma.inventory.findUniqueOrThrow({ where: { variantId: v.id } });
    expect(okCount).toBe(3);
    expect(inv.quantity).toBe(0);
    expect(inv.quantity).toBeGreaterThanOrEqual(0);
  });
  it('is idempotent for the same key', async () => {
    const v = await freshVariant(5);
    const key = `idem-${Date.now()}`;
    const [a, b] = await Promise.all([cod(v.id, 1, key), cod(v.id, 1, key)]);
    expect(a.order.id).toBe(b.order.id);
    expect(await prisma.order.count({ where: { idempotencyKey: key } })).toBe(1);
    expect((await prisma.inventory.findUniqueOrThrow({ where: { variantId: v.id } })).quantity).toBe(4);
  });
  it('records adjustments with before/after and refuses below-reserved', async () => {
    const v = await freshVariant(10);
    const admin = await prisma.user.findFirstOrThrow({ where: { type: 'STAFF' } });
    await adjustStock(v.id, 7, 'Cycle count', admin.id);
    const m = await prisma.inventoryMovement.findFirstOrThrow({ where: { variantId: v.id, reason: 'Cycle count' } });
    expect([m.previousQty, m.newQty, m.adminUserId]).toEqual([10, 7, admin.id]);
    await prisma.inventory.update({ where: { variantId: v.id }, data: { reserved: 5 } });
    await expect(adjustStock(v.id, 2, 'bad', admin.id)).rejects.toMatchObject({ status: 409 });
  });
});

describe('orders', () => {
  it('follows valid transitions and rejects invalid ones', async () => {
    const v = await freshVariant(5);
    const { order } = await cod(v.id, 1, `tr-${Date.now()}`);
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe('CONFIRMED');
    await expect(transitionOrder(order.id, 'DELIVERED', null)).rejects.toMatchObject({ status: 409 });
    await transitionOrder(order.id, 'PROCESSING', null);
    const hist = await prisma.orderStatusHistory.count({ where: { orderId: order.id } });
    expect(hist).toBe(3);
  });
  it('does not auto-restock committed stock on cancellation and records audit trail', async () => {
    const v = await freshVariant(5);
    const { order } = await cod(v.id, 2, `cx-${Date.now()}`);
    expect((await prisma.inventory.findUniqueOrThrow({ where: { variantId: v.id } })).quantity).toBe(3);
    await cancelOrder(order.id, 'Customer request', null);
    expect((await prisma.inventory.findUniqueOrThrow({ where: { variantId: v.id } })).quantity).toBe(3);
    const m = await prisma.inventoryMovement.findFirst({ where: { reference: order.orderNumber, reason: 'ORDER_CANCEL_NO_RESTOCK' } });
    expect(m).not.toBeNull();
  });
  it('blocks Razorpay orders when gateway is unconfigured (no fake success)', async () => {
    const v = await freshVariant(5);
    await expect(createOrder({ items: [{ variantId: v.id, quantity: 1 }], paymentMethod: 'RAZORPAY', idempotencyKey: `rz-${Date.now()}`, customer, address })).rejects.toMatchObject({ status: 503 });
  });
});

describe('payment verification', () => {
  it('verifies checkout signatures and rejects tampering', () => {
    const sig = createHmac('sha256', 'test_secret_key').update('order_1|pay_1').digest('hex');
    expect(verifyCheckoutSignature('order_1', 'pay_1', sig)).toBe(true);
    expect(verifyCheckoutSignature('order_1', 'pay_2', sig)).toBe(false);
    expect(verifyCheckoutSignature('order_1', 'pay_1', 'deadbeef')).toBe(false);
  });
  it('verifies webhook signatures', () => {
    const body = '{"event":"payment.captured"}';
    const sig = createHmac('sha256', 'test_webhook_secret').update(body).digest('hex');
    expect(verifyWebhookSignature(body, sig)).toBe(true);
    expect(verifyWebhookSignature(body + ' ', sig)).toBe(false);
  });
  it('captures once; duplicate events are no-ops; amount mismatch rejected', async () => {
    const v = await freshVariant(5);
    const { order } = await cod(v.id, 1, `pay-${Date.now()}`);
    // Simulate a gateway-backed payment on a pending order
    const o2 = await prisma.order.create({ data: { orderNumber: `BN-T-${Date.now()}`, email: 'a@b.c', phone: '1', paymentMethod: 'RAZORPAY', subtotal: 100, grandTotal: 100, payments: { create: [{ method: 'RAZORPAY', amount: 100, gatewayOrderId: `gw_${Date.now()}`, status: 'PENDING' }] } }, include: { payments: true } });
    const gw = o2.payments[0]!.gatewayOrderId!;
    await expect(applyCapturedPayment(gw, 'pay_x', 5000, {})).rejects.toMatchObject({ code: 'amount_mismatch' });
    await applyCapturedPayment(gw, 'pay_x', 10000, {});
    await applyCapturedPayment(gw, 'pay_x', 10000, {});
    expect(await prisma.paymentTransaction.count({ where: { payment: { gatewayOrderId: gw }, kind: 'CAPTURE' } })).toBe(1);
    expect(order.id).toBeTruthy();
  });
});
