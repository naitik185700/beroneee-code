import { describe, it, expect } from 'vitest';
import { prisma } from '@/lib/prisma';
import { createOrder, cancelOrder } from '@/server/services/orders';
import {
  createEdition,
  setVariantAllocations,
  transitionEdition,
  updateDraftEdition,
  getEditionLedger,
  getCustomerOwnershipRecords,
  allocateEditionSerialsTx,
} from '@/server/services/editions';
import { ROLE_PERMISSIONS } from '@/server/policies/permissions';

const customer = { fullName: 'Edition Collector', email: 'collector@beronee.test', phone: '9999999999' };
const address = { line1: '10 Atelier Road', city: 'Jaipur', state: 'Rajasthan', pincode: '302001', country: 'India' };

async function createTestProductWithVariant(slugSuffix: string) {
  const cat = await prisma.category.findFirstOrThrow();
  const product = await prisma.product.create({
    data: {
      name: `Edition Test Piece ${slugSuffix}`,
      slug: `edition-test-${slugSuffix}`,
      sku: `BN-EDT-${slugSuffix.toUpperCase()}`,
      basePrice: '15000',
      status: 'PUBLISHED',
      isLimited: true,
      categories: { create: [{ categoryId: cat.id }] },
    },
  });
  const variant = await prisma.productVariant.create({
    data: {
      productId: product.id,
      sku: `BN-EDT-${slugSuffix.toUpperCase()}-M`,
      size: 'M',
    },
  });
  await prisma.inventory.create({ data: { variantId: variant.id, quantity: 0, reserved: 0 } });
  return { product, variant };
}

describe('Phase 1 — Edition Engine integrity & lifecycle', () => {
  it('enforces unique edition codes and positive quantities', async () => {
    const a = await createTestProductWithVariant(`uniq-a-${Date.now()}`);
    const b = await createTestProductWithVariant(`uniq-b-${Date.now()}`);
    const code = `ED-UNIQ-${Date.now()}`;

    await createEdition({ productId: a.product.id, editionCode: code, editionName: 'Unique Run', totalQuantity: 5 }, null);
    await expect(
      createEdition({ productId: b.product.id, editionCode: code, editionName: 'Dup Run', totalQuantity: 5 }, null),
    ).rejects.toMatchObject({ status: 409, code: 'duplicate_edition_code' });

    await expect(
      createEdition({ productId: b.product.id, editionCode: `${code}-ZERO`, editionName: 'Zero', totalQuantity: 0 }, null),
    ).rejects.toMatchObject({ status: 400, code: 'invalid_quantity' });
  });

  it('requires variant allocations to equal totalQuantity before publishing', async () => {
    const { product, variant } = await createTestProductWithVariant(`alloc-${Date.now()}`);
    const ed = await createEdition(
      { productId: product.id, editionCode: `ED-ALLOC-${Date.now()}`, editionName: 'Alloc Check', totalQuantity: 10 },
      null,
    );
    await expect(transitionEdition(ed.id, 'PUBLISHED', null)).rejects.toMatchObject({ status: 409 });

    await setVariantAllocations(ed.id, [{ productVariantId: variant.id, allocatedQuantity: 6 }], null);
    await expect(transitionEdition(ed.id, 'PUBLISHED', null)).rejects.toMatchObject({ code: 'allocation_mismatch' });

    await expect(
      setVariantAllocations(ed.id, [{ productVariantId: variant.id, allocatedQuantity: 12 }], null),
    ).rejects.toMatchObject({ code: 'allocation_exceeds_total' });

    await setVariantAllocations(ed.id, [{ productVariantId: variant.id, allocatedQuantity: 10 }], null);
    const pub = await transitionEdition(ed.id, 'PUBLISHED', null);
    expect(pub.lifecycleStatus).toBe('PUBLISHED');
  });

  it('enforces published quantity immutability in both service layer and PostgreSQL trigger', async () => {
    const { product, variant } = await createTestProductWithVariant(`imm-${Date.now()}`);
    const ed = await createEdition(
      { productId: product.id, editionCode: `ED-IMM-${Date.now()}`, editionName: 'Immutable', totalQuantity: 5 },
      null,
    );
    await setVariantAllocations(ed.id, [{ productVariantId: variant.id, allocatedQuantity: 5 }], null);
    await transitionEdition(ed.id, 'PUBLISHED', null);

    await expect(updateDraftEdition(ed.id, { totalQuantity: 10 }, null)).rejects.toMatchObject({ code: 'edition_immutable' });
    await expect(prisma.edition.update({ where: { id: ed.id }, data: { totalQuantity: 10 } })).rejects.toThrow(/immutable/i);
  });

  it('blocks reopening sold-out/closed/archived editions and enforces append-only ledger', async () => {
    const { product, variant } = await createTestProductWithVariant(`life-${Date.now()}`);
    const ed = await createEdition(
      { productId: product.id, editionCode: `ED-LIFE-${Date.now()}`, editionName: 'Lifecycle', totalQuantity: 2 },
      null,
    );
    await setVariantAllocations(ed.id, [{ productVariantId: variant.id, allocatedQuantity: 2 }], null);
    await transitionEdition(ed.id, 'PUBLISHED', null);

    // Invalid jump straight to ARCHIVED
    await expect(transitionEdition(ed.id, 'ARCHIVED', null)).rejects.toMatchObject({ status: 409 });

    await transitionEdition(ed.id, 'CLOSED', null);
    // Cannot reopen CLOSED -> PUBLISHED
    await expect(prisma.edition.update({ where: { id: ed.id }, data: { lifecycleStatus: 'PUBLISHED' } })).rejects.toThrow(/Invalid edition transition/i);

    await transitionEdition(ed.id, 'ARCHIVED', null);
    await expect(
      createOrder({ items: [{ variantId: variant.id, quantity: 1 }], paymentMethod: 'COD', idempotencyKey: `arch-${Date.now()}`, customer, address }),
    ).rejects.toMatchObject({ status: 404 });

    // Append-only ledger trigger check
    const ledger = await getEditionLedger(ed.id);
    expect(ledger.length).toBeGreaterThanOrEqual(4);
    await expect(prisma.editionLedger.delete({ where: { id: ledger[0]!.id } })).rejects.toThrow(/append-only/i);
    await expect(prisma.editionLedger.update({ where: { id: ledger[0]!.id }, data: { quantityChange: 99 } })).rejects.toThrow(/append-only/i);
  });

  it('enforces serial uniqueness, permanence, idempotent ownership creation, and no restock on cancel', async () => {
    const user = await prisma.user.findFirstOrThrow({ where: { type: 'CUSTOMER' } });
    const { product, variant } = await createTestProductWithVariant(`ser-${Date.now()}`);
    const ed = await createEdition(
      { productId: product.id, editionCode: `ED-SER-${Date.now()}`, editionName: 'Serial Run', totalQuantity: 2 },
      null,
    );
    await setVariantAllocations(ed.id, [{ productVariantId: variant.id, allocatedQuantity: 2 }], null);
    await transitionEdition(ed.id, 'PUBLISHED', null);

    const { order } = await createOrder({
      items: [{ variantId: variant.id, quantity: 1 }],
      paymentMethod: 'COD',
      idempotencyKey: `ser-ord-${Date.now()}`,
      userId: user.id,
      customer,
      address,
    });
    const orderItem = await prisma.orderItem.findFirstOrThrow({ where: { orderId: order.id } });

    // Re-running serial allocation for the same orderItemId must be idempotent
    const replay = await prisma.$transaction((tx) =>
      allocateEditionSerialsTx(tx, {
        orderId: order.id,
        orderItemId: orderItem.id,
        productId: product.id,
        variantId: variant.id,
        quantity: 1,
        userId: user.id,
      }),
    );
    expect(replay.serials).toEqual([1]);

    const ownerships = await getCustomerOwnershipRecords(user.id);
    const matching = ownerships.filter((o) => o.editionId === ed.id);
    expect(matching.length).toBe(1);
    expect(matching[0]!.editionSerial.serialNumber).toBe(1);

    // Serial delete & renumber blocked by trigger
    await expect(prisma.editionSerial.delete({ where: { id: matching[0]!.editionSerial.id } })).rejects.toThrow(/permanent/i);

    // Cancel committed order -> NO restock, NO serial reuse
    await cancelOrder(order.id, 'Customer cancel test', null);
    const edAfter = await prisma.edition.findUniqueOrThrow({ where: { id: ed.id } });
    expect(edAfter.soldQuantity).toBe(1);
  });

  it('enforces least-privilege RBAC for new edition permissions', () => {
    expect(ROLE_PERMISSIONS.SUPER_ADMIN).toContain('editions.publish');
    expect(ROLE_PERMISSIONS.ADMIN).toContain('editions.archive');
    expect(ROLE_PERMISSIONS.PRODUCT_MANAGER).toContain('editions.create');
    expect(ROLE_PERMISSIONS.PRODUCT_MANAGER).not.toContain('editions.publish');
    expect(ROLE_PERMISSIONS.CUSTOMER_SUPPORT).toContain('editions.ownership.read');
    expect(ROLE_PERMISSIONS.CUSTOMER_SUPPORT).not.toContain('editions.ownership.manage');
    expect(ROLE_PERMISSIONS.MARKETING_MANAGER).not.toContain('editions.update');
  });
});

describe('Phase 1 — MANDATORY REAL POSTGRESQL CONCURRENCY TEST (100 vs 10)', () => {
  it('allows strictly 10 allocations out of 100 simultaneous checkout attempts with zero duplicates or overselling', async () => {
    const user = await prisma.user.findFirstOrThrow({ where: { type: 'CUSTOMER' } });
    const { product, variant } = await createTestProductWithVariant(`conc100-${Date.now()}`);
    const ed = await createEdition(
      { productId: product.id, editionCode: `ED-CONC100-${Date.now()}`, editionName: 'Concurrency 100v10', totalQuantity: 10 },
      null,
    );
    await setVariantAllocations(ed.id, [{ productVariantId: variant.id, allocatedQuantity: 10 }], null);
    await transitionEdition(ed.id, 'PUBLISHED', null);

    const runId = Date.now();
    const attempts = Array.from({ length: 100 }, (_, i) =>
      createOrder({
        items: [{ variantId: variant.id, quantity: 1 }],
        paymentMethod: 'COD',
        idempotencyKey: `conc100-${runId}-${i}`,
        userId: user.id,
        customer,
        address,
      }),
    );

    const results = await Promise.allSettled(attempts);
    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');

    const finalEdition = await prisma.edition.findUniqueOrThrow({ where: { id: ed.id } });
    const serials = await prisma.editionSerial.findMany({ where: { editionId: ed.id }, orderBy: { serialNumber: 'asc' } });
    const ownerships = await prisma.ownershipRecord.findMany({ where: { editionId: ed.id } });
    const uniqueSerialNums = new Set(serials.map((s) => s.serialNumber));
    const finalInv = await prisma.inventory.findUniqueOrThrow({ where: { variantId: variant.id } });

    console.log(
      `[CONCURRENCY 100v10] fulfilled=${fulfilled.length} rejected=${rejected.length} ` +
        `editionSold=${finalEdition.soldQuantity}/${finalEdition.totalQuantity} ` +
        `status=${finalEdition.lifecycleStatus} serials=${serials.length} uniqueSerials=${uniqueSerialNums.size} ` +
        `ownerships=${ownerships.length} inventoryQty=${finalInv.quantity}`,
    );

    expect(fulfilled.length).toBe(10);
    expect(rejected.length).toBe(90);
    expect(finalEdition.soldQuantity).toBe(10);
    expect(finalEdition.lifecycleStatus).toBe('SOLD_OUT');
    expect(serials.length).toBe(10);
    expect(uniqueSerialNums.size).toBe(10);
    expect(serials.map((s) => s.serialNumber)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(ownerships.length).toBe(10);
    expect(finalInv.quantity).toBe(0);
  }, 60000);
});
