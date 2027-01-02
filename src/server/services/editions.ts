import type { EditionLifecycleStatus, Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { HttpError } from '@/lib/auth';

type Tx = Prisma.TransactionClient;

export const EDITION_TRANSITIONS: Record<EditionLifecycleStatus, EditionLifecycleStatus[]> = {
  DRAFT: ['PUBLISHED'],
  PUBLISHED: ['SOLD_OUT', 'CLOSED'],
  SOLD_OUT: ['CLOSED'],
  CLOSED: ['ARCHIVED'],
  ARCHIVED: [],
};

export async function createEdition(
  input: {
    productId: string;
    editionCode: string;
    editionName: string;
    totalQuantity: number;
  },
  actorUserId: string | null,
) {
  if (!Number.isInteger(input.totalQuantity) || input.totalQuantity <= 0) {
    throw new HttpError(400, 'Edition totalQuantity must be a positive integer', 'invalid_quantity');
  }

  return prisma.$transaction(async (tx) => {
    const product = await tx.product.findUnique({ where: { id: input.productId } });
    if (!product || product.deletedAt) throw new HttpError(404, 'Product not found', 'not_found');

    const code = input.editionCode.trim().toUpperCase();
    const existingCode = await tx.edition.findUnique({ where: { editionCode: code } });
    if (existingCode) throw new HttpError(409, `Edition code "${code}" already exists`, 'duplicate_edition_code');

    const existingProd = await tx.edition.findUnique({ where: { productId: input.productId } });
    if (existingProd) throw new HttpError(409, 'Product already has an edition', 'edition_exists');

    const edition = await tx.edition.create({
      data: {
        productId: input.productId,
        editionCode: code,
        editionName: input.editionName.trim(),
        totalQuantity: input.totalQuantity,
        allocatedQuantity: 0,
        soldQuantity: 0,
        lifecycleStatus: 'DRAFT',
      },
    });

    await tx.editionLedger.create({
      data: {
        editionId: edition.id,
        eventType: 'EDITION_CREATED',
        quantityChange: input.totalQuantity,
        previousQuantity: 0,
        newQuantity: input.totalQuantity,
        actorUserId,
        metadata: { editionCode: edition.editionCode, editionName: edition.editionName },
      },
    });

    return edition;
  });
}

export async function updateDraftEdition(
  editionId: string,
  input: { editionName?: string; totalQuantity?: number },
  actorUserId: string | null,
) {
  return prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<{ id: string; lifecycleStatus: EditionLifecycleStatus; totalQuantity: number }[]>`
      SELECT id, "lifecycleStatus", "totalQuantity" FROM "Edition" WHERE id = ${editionId}::uuid FOR UPDATE`;
    if (rows.length !== 1) throw new HttpError(404, 'Edition not found', 'not_found');
    const current = rows[0]!;

    if (current.lifecycleStatus !== 'DRAFT') {
      throw new HttpError(409, 'Published or closed editions are immutable and cannot be modified', 'edition_immutable');
    }

    if (input.totalQuantity !== undefined && (!Number.isInteger(input.totalQuantity) || input.totalQuantity <= 0)) {
      throw new HttpError(400, 'Edition totalQuantity must be a positive integer', 'invalid_quantity');
    }

    const updated = await tx.edition.update({
      where: { id: editionId },
      data: {
        ...(input.editionName !== undefined ? { editionName: input.editionName.trim() } : {}),
        ...(input.totalQuantity !== undefined ? { totalQuantity: input.totalQuantity } : {}),
      },
    });

    await tx.editionLedger.create({
      data: {
        editionId,
        eventType: 'EDITION_UPDATED',
        quantityChange: updated.totalQuantity - current.totalQuantity,
        previousQuantity: current.totalQuantity,
        newQuantity: updated.totalQuantity,
        actorUserId,
        metadata: { fields: Object.keys(input) },
      },
    });

    return updated;
  });
}

export async function setVariantAllocations(
  editionId: string,
  allocations: { productVariantId: string; allocatedQuantity: number }[],
  actorUserId: string | null,
) {
  if (allocations.length === 0) throw new HttpError(400, 'At least one variant allocation is required', 'validation');

  return prisma.$transaction(async (tx) => {
    const editionRows = await tx.$queryRaw<{ id: string; productId: string; lifecycleStatus: EditionLifecycleStatus; totalQuantity: number; allocatedQuantity: number }[]>`
      SELECT id, "productId", "lifecycleStatus", "totalQuantity", "allocatedQuantity" FROM "Edition" WHERE id = ${editionId}::uuid FOR UPDATE`;
    if (editionRows.length !== 1) throw new HttpError(404, 'Edition not found', 'not_found');
    const edition = editionRows[0]!;

    if (edition.lifecycleStatus !== 'DRAFT') {
      throw new HttpError(409, 'Variant allocations can only be modified while edition is DRAFT', 'edition_immutable');
    }

    const seen = new Set<string>();
    let totalAllocated = 0;
    for (const a of allocations) {
      if (!Number.isInteger(a.allocatedQuantity) || a.allocatedQuantity < 0) {
        throw new HttpError(400, 'Allocation quantity must be a non-negative integer', 'invalid_quantity');
      }
      if (seen.has(a.productVariantId)) {
        throw new HttpError(400, 'Duplicate variant in allocation list', 'duplicate_variant');
      }
      seen.add(a.productVariantId);
      totalAllocated += a.allocatedQuantity;
    }

    if (totalAllocated > edition.totalQuantity) {
      throw new HttpError(
        409,
        `Total variant allocation (${totalAllocated}) exceeds edition totalQuantity (${edition.totalQuantity})`,
        'allocation_exceeds_total',
      );
    }

    // Verify all variants belong to this edition's product
    const variants = await tx.productVariant.findMany({
      where: { id: { in: allocations.map((a) => a.productVariantId) }, productId: edition.productId, deletedAt: null },
      select: { id: true },
    });
    if (variants.length !== allocations.length) {
      throw new HttpError(400, 'One or more variants do not belong to this edition product', 'invalid_variant');
    }

    await tx.editionVariantAllocation.deleteMany({ where: { editionId } });
    await tx.editionVariantAllocation.createMany({
      data: allocations.map((a) => ({
        editionId,
        productVariantId: a.productVariantId,
        allocatedQuantity: a.allocatedQuantity,
        soldQuantity: 0,
      })),
    });

    const updated = await tx.edition.update({
      where: { id: editionId },
      data: { allocatedQuantity: totalAllocated },
      include: { allocations: true },
    });

    await tx.editionLedger.create({
      data: {
        editionId,
        eventType: 'ALLOCATION_SET',
        quantityChange: totalAllocated - edition.allocatedQuantity,
        previousQuantity: edition.allocatedQuantity,
        newQuantity: totalAllocated,
        actorUserId,
        metadata: { allocations },
      },
    });

    return updated;
  });
}

export async function transitionEdition(
  editionId: string,
  toStatus: EditionLifecycleStatus,
  actorUserId: string | null,
  note?: string,
) {
  return prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<{ id: string; productId: string; lifecycleStatus: EditionLifecycleStatus; totalQuantity: number; soldQuantity: number }[]>`
      SELECT id, "productId", "lifecycleStatus", "totalQuantity", "soldQuantity" FROM "Edition" WHERE id = ${editionId}::uuid FOR UPDATE`;
    if (rows.length !== 1) throw new HttpError(404, 'Edition not found', 'not_found');
    const edition = rows[0]!;

    if (!EDITION_TRANSITIONS[edition.lifecycleStatus].includes(toStatus)) {
      throw new HttpError(409, `Cannot transition edition from ${edition.lifecycleStatus} to ${toStatus}`, 'invalid_transition');
    }

    if (toStatus === 'PUBLISHED') {
      const allocs = await tx.editionVariantAllocation.findMany({ where: { editionId } });
      if (allocs.length === 0) {
        throw new HttpError(409, 'Edition must have variant allocations before publication', 'missing_allocations');
      }
      const sum = allocs.reduce((s, a) => s + a.allocatedQuantity, 0);
      if (sum !== edition.totalQuantity) {
        throw new HttpError(
          409,
          `Variant allocations (${sum}) must equal edition totalQuantity (${edition.totalQuantity}) before publishing`,
          'allocation_mismatch',
        );
      }

      // Sync operational Inventory & legacy Product fields on publication
      for (const a of allocs) {
        await tx.inventory.upsert({
          where: { variantId: a.productVariantId },
          update: { quantity: a.allocatedQuantity, reserved: 0 },
          create: { variantId: a.productVariantId, quantity: a.allocatedQuantity, reserved: 0 },
        });
      }
      await tx.product.update({
        where: { id: edition.productId },
        data: {
          isLimited: true,
          originalEditionQuantity: edition.totalQuantity,
          isSoldOut: false,
          publishedAt: new Date(),
        },
      });
    }

    const now = new Date();
    const updated = await tx.edition.update({
      where: { id: editionId },
      data: {
        lifecycleStatus: toStatus,
        ...(toStatus === 'PUBLISHED' ? { publishedAt: now } : {}),
        ...(toStatus === 'CLOSED' ? { closedAt: now } : {}),
        ...(toStatus === 'ARCHIVED' ? { archivedAt: now } : {}),
      },
    });

    if (toStatus === 'SOLD_OUT' || toStatus === 'CLOSED' || toStatus === 'ARCHIVED') {
      await tx.product.update({
        where: { id: edition.productId },
        data: {
          isSoldOut: true,
          ...(toStatus === 'ARCHIVED' ? { status: 'ARCHIVED', archivedAt: now } : {}),
        },
      });
    }

    const eventType =
      toStatus === 'PUBLISHED'
        ? 'EDITION_PUBLISHED'
        : toStatus === 'SOLD_OUT'
          ? 'EDITION_SOLD_OUT'
          : toStatus === 'CLOSED'
            ? 'EDITION_CLOSED'
            : 'EDITION_ARCHIVED';

    await tx.editionLedger.create({
      data: {
        editionId,
        eventType,
        quantityChange: 0,
        previousQuantity: edition.soldQuantity,
        newQuantity: edition.soldQuantity,
        actorUserId,
        metadata: { from: edition.lifecycleStatus, to: toStatus, note: note ?? null },
      },
    });

    return updated;
  });
}

/**
 * Allocates permanent serial numbers & ownership records for a verified, paid order item.
 * MUST be invoked inside a PostgreSQL transaction AFTER payment verification (or confirmed COD).
 * Fully idempotent: retries will not duplicate serials, sales, or ownership records.
 */
export async function allocateEditionSerialsTx(
  tx: Tx,
  params: {
    orderId: string;
    orderItemId: string;
    productId: string;
    variantId: string;
    quantity: number;
    userId: string | null;
    actorUserId?: string | null;
  },
) {
  // Check if this product has a formal Edition; legacy non-edition products pass through cleanly
  const editionInit = await tx.edition.findUnique({ where: { productId: params.productId }, select: { id: true } });
  if (!editionInit) return { allocated: 0, serials: [] as number[] };

  // Lock Edition row FOR UPDATE to serialize concurrent serial allocations
  const editionRows = await tx.$queryRaw<{ id: string; lifecycleStatus: EditionLifecycleStatus; totalQuantity: number; soldQuantity: number }[]>`
    SELECT id, "lifecycleStatus", "totalQuantity", "soldQuantity" FROM "Edition" WHERE id = ${editionInit.id}::uuid FOR UPDATE`;
  const edition = editionRows[0]!;

  // Idempotency: if serials already exist for this orderItemId, return them without duplicating
  const existingSerials = await tx.editionSerial.findMany({
    where: { editionId: edition.id, orderItemId: params.orderItemId },
    orderBy: { serialNumber: 'asc' },
  });
  if (existingSerials.length > 0) {
    return { allocated: existingSerials.length, serials: existingSerials.map((s) => s.serialNumber), idempotent: true as const };
  }

  if (edition.lifecycleStatus !== 'PUBLISHED') {
    throw new HttpError(409, `Edition is not available for sale (status: ${edition.lifecycleStatus})`, 'edition_unavailable');
  }

  if (edition.soldQuantity + params.quantity > edition.totalQuantity) {
    throw new HttpError(409, 'Edition sold out — cannot exceed fixed edition quantity', 'edition_sold_out');
  }

  // Lock and update variant allocation ceiling
  const allocRows = await tx.$queryRaw<{ id: string; allocatedQuantity: number; soldQuantity: number }[]>`
    SELECT id, "allocatedQuantity", "soldQuantity" FROM "EditionVariantAllocation"
    WHERE "editionId" = ${edition.id}::uuid AND "productVariantId" = ${params.variantId}::uuid FOR UPDATE`;
  if (allocRows.length !== 1) {
    throw new HttpError(409, 'Variant has no edition allocation', 'no_variant_allocation');
  }
  const alloc = allocRows[0]!;
  if (alloc.soldQuantity + params.quantity > alloc.allocatedQuantity) {
    throw new HttpError(409, 'Insufficient edition allocation for this variant', 'variant_allocation_exhausted');
  }

  await tx.editionVariantAllocation.update({
    where: { id: alloc.id },
    data: { soldQuantity: { increment: params.quantity } },
  });

  // Compute monotonic next serial number (never reusing voided serials)
  const maxRows = await tx.$queryRaw<{ maxSerial: number }[]>`
    SELECT COALESCE(MAX("serialNumber"), 0)::int AS "maxSerial" FROM "EditionSerial" WHERE "editionId" = ${edition.id}::uuid`;
  let nextSerial = (maxRows[0]?.maxSerial ?? 0) + 1;

  if (nextSerial + params.quantity - 1 > edition.totalQuantity) {
    throw new HttpError(409, 'Edition serial sequence exhausted', 'serial_exhausted');
  }

  const allocatedNumbers: number[] = [];
  const now = new Date();
  for (let i = 0; i < params.quantity; i++) {
    const serialNumber = nextSerial++;
    const serial = await tx.editionSerial.create({
      data: {
        editionId: edition.id,
        orderItemId: params.orderItemId,
        serialNumber,
        allocationStatus: 'ALLOCATED',
        allocatedAt: now,
      },
    });
    allocatedNumbers.push(serialNumber);

    await tx.editionLedger.create({
      data: {
        editionId: edition.id,
        eventType: 'SERIAL_ALLOCATED',
        quantityChange: 1,
        previousQuantity: serialNumber - 1,
        newQuantity: serialNumber,
        orderId: params.orderId,
        orderItemId: params.orderItemId,
        actorUserId: params.actorUserId ?? null,
        metadata: { serialNumber, serialId: serial.id },
      },
    });

    if (params.userId) {
      const ownership = await tx.ownershipRecord.create({
        data: {
          userId: params.userId,
          editionId: edition.id,
          editionSerialId: serial.id,
          orderId: params.orderId,
          orderItemId: params.orderItemId,
          ownershipStatus: 'ACTIVE',
          acquiredAt: now,
        },
      });
      await tx.editionLedger.create({
        data: {
          editionId: edition.id,
          eventType: 'OWNERSHIP_CREATED',
          quantityChange: 0,
          previousQuantity: edition.soldQuantity,
          newQuantity: edition.soldQuantity + params.quantity,
          orderId: params.orderId,
          orderItemId: params.orderItemId,
          actorUserId: params.actorUserId ?? null,
          metadata: { ownershipId: ownership.id, userId: params.userId, serialNumber },
        },
      });
    }
  }

  const newSold = edition.soldQuantity + params.quantity;
  const isNowSoldOut = newSold === edition.totalQuantity;

  await tx.edition.update({
    where: { id: edition.id },
    data: {
      soldQuantity: newSold,
      ...(isNowSoldOut ? { lifecycleStatus: 'SOLD_OUT' } : {}),
    },
  });

  await tx.editionLedger.create({
    data: {
      editionId: edition.id,
      eventType: 'SALE_COMMITTED',
      quantityChange: params.quantity,
      previousQuantity: edition.soldQuantity,
      newQuantity: newSold,
      orderId: params.orderId,
      orderItemId: params.orderItemId,
      actorUserId: params.actorUserId ?? null,
      metadata: { serials: allocatedNumbers },
    },
  });

  if (isNowSoldOut) {
    await tx.editionLedger.create({
      data: {
        editionId: edition.id,
        eventType: 'EDITION_SOLD_OUT',
        quantityChange: 0,
        previousQuantity: newSold,
        newQuantity: newSold,
        orderId: params.orderId,
        orderItemId: params.orderItemId,
        actorUserId: params.actorUserId ?? null,
      },
    });
    await tx.product.update({ where: { id: params.productId }, data: { isSoldOut: true } });
  }

  return { allocated: allocatedNumbers.length, serials: allocatedNumbers };
}

export async function listEditions() {
  return prisma.edition.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      product: { select: { id: true, name: true, slug: true, sku: true, status: true } },
      allocations: { include: { variant: { select: { id: true, size: true, sku: true } } } },
      _count: { select: { serials: true, ownershipRecords: true } },
    },
  });
}

export async function getEditionById(id: string) {
  const ed = await prisma.edition.findUnique({
    where: { id },
    include: {
      product: { select: { id: true, name: true, slug: true, sku: true, status: true } },
      allocations: { include: { variant: { select: { id: true, size: true, sku: true, color: true } } } },
      serials: { orderBy: { serialNumber: 'asc' }, take: 200 },
      _count: { select: { serials: true, ownershipRecords: true, ledgerEvents: true } },
    },
  });
  if (!ed) throw new HttpError(404, 'Edition not found', 'not_found');
  return ed;
}

export async function getEditionLedger(editionId: string) {
  return prisma.editionLedger.findMany({
    where: { editionId },
    orderBy: { createdAt: 'desc' },
    take: 500,
  });
}

export async function getCustomerOwnershipRecords(userId: string) {
  return prisma.ownershipRecord.findMany({
    where: { userId },
    orderBy: { acquiredAt: 'desc' },
    include: {
      edition: { select: { id: true, editionCode: true, editionName: true, totalQuantity: true, lifecycleStatus: true } },
      editionSerial: { select: { id: true, serialNumber: true, allocationStatus: true } },
      order: { select: { id: true, orderNumber: true, createdAt: true } },
      orderItem: { select: { id: true, name: true, size: true, sku: true } },
    },
  });
}

export async function listOwnershipRecords(editionId?: string) {
  return prisma.ownershipRecord.findMany({
    where: editionId ? { editionId } : undefined,
    orderBy: { acquiredAt: 'desc' },
    take: 200,
    include: {
      user: { select: { id: true, name: true, email: true } },
      edition: { select: { id: true, editionCode: true, editionName: true, totalQuantity: true } },
      editionSerial: { select: { id: true, serialNumber: true, allocationStatus: true } },
      order: { select: { id: true, orderNumber: true } },
    },
  });
}
