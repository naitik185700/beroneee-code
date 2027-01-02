import { describe, it, expect } from 'vitest';
import { prisma } from '@/lib/prisma';
import { createEdition, setVariantAllocations, transitionEdition } from '@/server/services/editions';
import { processRazorpayWebhookEvent } from '@/server/services/webhooks';

async function createPendingRazorpayOrderForEdition(tag: string, totalQty = 1, orderQty = 1) {
  const user = await prisma.user.findFirstOrThrow({ where: { type: 'CUSTOMER' } });
  const cat = await prisma.category.findFirstOrThrow();
  const product = await prisma.product.create({
    data: {
      name: `Webhook Edition ${tag}`,
      slug: `wh-ed-${tag}`,
      sku: `BN-WH-${tag.toUpperCase()}`,
      basePrice: '10000',
      status: 'PUBLISHED',
      isLimited: true,
      categories: { create: [{ categoryId: cat.id }] },
    },
  });
  const variant = await prisma.productVariant.create({
    data: { productId: product.id, sku: `BN-WH-${tag.toUpperCase()}-M`, size: 'M' },
  });
  await prisma.inventory.create({ data: { variantId: variant.id, quantity: totalQty, reserved: 0 } });

  const edition = await createEdition(
    { productId: product.id, editionCode: `ED-WH-${tag.toUpperCase()}`, editionName: `WH ${tag}`, totalQuantity: totalQty },
    null,
  );
  await setVariantAllocations(edition.id, [{ productVariantId: variant.id, allocatedQuantity: totalQty }], null);
  await transitionEdition(edition.id, 'PUBLISHED', null);

  // Reserve operational stock and create pending Razorpay order
  await prisma.inventory.update({ where: { variantId: variant.id }, data: { reserved: orderQty } });
  const gatewayOrderId = `order_wh_${tag}`;
  const amountRupees = 10000 * orderQty;
  const order = await prisma.order.create({
    data: {
      orderNumber: `BN-WH-${tag.toUpperCase()}`,
      userId: user.id,
      email: user.email,
      phone: '9999999999',
      status: 'PENDING',
      paymentStatus: 'PENDING',
      paymentMethod: 'RAZORPAY',
      subtotal: amountRupees,
      grandTotal: amountRupees,
      idempotencyKey: `wh-idem-${tag}`,
      items: {
        create: [
          {
            productId: product.id,
            variantId: variant.id,
            name: product.name,
            sku: variant.sku,
            size: variant.size,
            unitPrice: 10000,
            quantity: orderQty,
            taxAmount: 0,
            lineTotal: amountRupees,
          },
        ],
      },
      reservations: {
        create: [
          {
            variantId: variant.id,
            quantity: orderQty,
            status: 'ACTIVE',
            expiresAt: new Date(Date.now() + 30 * 60_000),
          },
        ],
      },
      payments: {
        create: [
          {
            method: 'RAZORPAY',
            status: 'PENDING',
            amount: amountRupees,
            gatewayOrderId,
          },
        ],
      },
    },
    include: { payments: true, items: true },
  });

  return { user, product, variant, edition, order, gatewayOrderId, amountPaise: amountRupees * 100 };
}

describe('Phase 1.2 — Razorpay Webhook Reliability', () => {
  it('1, 7, 8: handles duplicate delivery safely and allocates serial & ownership strictly once', async () => {
    const ctx = await createPendingRazorpayOrderForEdition(`dup-${Date.now()}`);
    const eventId = `evt_dup_${Date.now()}`;
    const payload = {
      event: 'payment.captured',
      payload: { payment: { entity: { id: `pay_dup_${Date.now()}`, order_id: ctx.gatewayOrderId, amount: ctx.amountPaise } } },
    };

    const first = await processRazorpayWebhookEvent({ eventId, eventType: 'payment.captured', payload });
    expect(first.processed).toBe(true);
    expect(first.duplicate).toBe(false);

    const second = await processRazorpayWebhookEvent({ eventId, eventType: 'payment.captured', payload });
    expect(second.duplicate).toBe(true);

    const ev = await prisma.paymentWebhookEvent.findUniqueOrThrow({ where: { eventId } });
    expect(ev.status).toBe('PROCESSED');
    expect(ev.processedAt).not.toBeNull();

    const serials = await prisma.editionSerial.findMany({ where: { editionId: ctx.edition.id } });
    const ownerships = await prisma.ownershipRecord.findMany({ where: { editionId: ctx.edition.id } });
    expect(serials.length).toBe(1);
    expect(ownerships.length).toBe(1);
  });

  it('2: handles two simultaneous identical webhook deliveries without P2002 error', async () => {
    const ctx = await createPendingRazorpayOrderForEdition(`sim-${Date.now()}`);
    const eventId = `evt_sim_${Date.now()}`;
    const payload = {
      event: 'payment.captured',
      payload: { payment: { entity: { id: `pay_sim_${Date.now()}`, order_id: ctx.gatewayOrderId, amount: ctx.amountPaise } } },
    };

    const [a, b] = await Promise.all([
      processRazorpayWebhookEvent({ eventId, eventType: 'payment.captured', payload }),
      processRazorpayWebhookEvent({ eventId, eventType: 'payment.captured', payload }),
    ]);

    const processedCount = [a, b].filter((r) => r.processed).length;
    const duplicateCount = [a, b].filter((r) => r.duplicate).length;
    expect(processedCount).toBe(1);
    expect(duplicateCount).toBe(1);

    const serials = await prisma.editionSerial.findMany({ where: { editionId: ctx.edition.id } });
    const ownerships = await prisma.ownershipRecord.findMany({ where: { editionId: ctx.edition.id } });
    expect(serials.length).toBe(1);
    expect(ownerships.length).toBe(1);
  });

  it('3, 4: marks event FAILED on processing error and recovers on retry to PROCESSED', async () => {
    const ctx = await createPendingRazorpayOrderForEdition(`retry-${Date.now()}`);
    const eventId = `evt_retry_${Date.now()}`;
    const payload = {
      event: 'payment.captured',
      payload: { payment: { entity: { id: `pay_retry_${Date.now()}`, order_id: ctx.gatewayOrderId, amount: ctx.amountPaise } } },
    };

    // Temporarily unlink gatewayOrderId to simulate a transient lookup failure during first delivery
    await prisma.payment.update({ where: { id: ctx.order.payments[0]!.id }, data: { gatewayOrderId: `${ctx.gatewayOrderId}_temp` } });

    await expect(
      processRazorpayWebhookEvent({ eventId, eventType: 'payment.captured', payload }),
    ).rejects.toMatchObject({ code: 'not_found' });

    const failedRow = await prisma.paymentWebhookEvent.findUniqueOrThrow({ where: { eventId } });
    expect(failedRow.status).toBe('FAILED');
    expect(failedRow.processedAt).toBeNull();
    expect(failedRow.lastError).toMatch(/not found/i);
    expect(failedRow.attempts).toBe(1);

    // Restore payment gatewayOrderId and retry the EXACT same eventId + payload
    await prisma.payment.update({ where: { id: ctx.order.payments[0]!.id }, data: { gatewayOrderId: ctx.gatewayOrderId } });
    const recovered = await processRazorpayWebhookEvent({ eventId, eventType: 'payment.captured', payload });
    expect(recovered.processed).toBe(true);
    expect(recovered.duplicate).toBe(false);

    const processedRow = await prisma.paymentWebhookEvent.findUniqueOrThrow({ where: { eventId } });
    expect(processedRow.status).toBe('PROCESSED');
    expect(processedRow.processedAt).not.toBeNull();
    expect(processedRow.attempts).toBe(2);
    expect(processedRow.lastError).toBeNull();

    expect(await prisma.editionSerial.count({ where: { editionId: ctx.edition.id } })).toBe(1);
    expect(await prisma.ownershipRecord.count({ where: { editionId: ctx.edition.id } })).toBe(1);
  });

  it('5: out-of-order payment.failed after payment.captured does not downgrade order or payment', async () => {
    const ctx = await createPendingRazorpayOrderForEdition(`ooo-${Date.now()}`);
    const payId = `pay_ooo_${Date.now()}`;

    await processRazorpayWebhookEvent({
      eventId: `evt_ooo_cap_${Date.now()}`,
      eventType: 'payment.captured',
      payload: { event: 'payment.captured', payload: { payment: { entity: { id: payId, order_id: ctx.gatewayOrderId, amount: ctx.amountPaise } } } },
    });

    await processRazorpayWebhookEvent({
      eventId: `evt_ooo_fail_${Date.now()}`,
      eventType: 'payment.failed',
      payload: { event: 'payment.failed', payload: { payment: { entity: { id: payId, order_id: ctx.gatewayOrderId, amount: ctx.amountPaise } } } },
    });

    const payment = await prisma.payment.findUniqueOrThrow({ where: { gatewayOrderId: ctx.gatewayOrderId } });
    const order = await prisma.order.findUniqueOrThrow({ where: { id: ctx.order.id } });
    expect(payment.status).toBe('CAPTURED');
    expect(order.paymentStatus).toBe('CAPTURED');
    expect(order.status).toBe('CONFIRMED');
  });

  it('6, 9: rejects payment amount mismatch, marks FAILED, allocates no serial/ownership, never exceeds edition limit', async () => {
    const ctx = await createPendingRazorpayOrderForEdition(`mismatch-${Date.now()}`, 1, 1);
    const eventId = `evt_mm_${Date.now()}`;

    await expect(
      processRazorpayWebhookEvent({
        eventId,
        eventType: 'payment.captured',
        payload: {
          event: 'payment.captured',
          payload: { payment: { entity: { id: `pay_mm_${Date.now()}`, order_id: ctx.gatewayOrderId, amount: 100 } } },
        },
      }),
    ).rejects.toMatchObject({ code: 'amount_mismatch' });

    const ev = await prisma.paymentWebhookEvent.findUniqueOrThrow({ where: { eventId } });
    expect(ev.status).toBe('FAILED');
    expect(ev.processedAt).toBeNull();
    expect(await prisma.editionSerial.count({ where: { editionId: ctx.edition.id } })).toBe(0);
    expect(await prisma.ownershipRecord.count({ where: { editionId: ctx.edition.id } })).toBe(0);

    const ed = await prisma.edition.findUniqueOrThrow({ where: { id: ctx.edition.id } });
    expect(ed.soldQuantity).toBeLessThanOrEqual(ed.totalQuantity);
    expect(ed.soldQuantity).toBe(0);
  });
});
