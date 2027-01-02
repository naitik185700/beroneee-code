import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { applyCapturedPayment } from '@/server/services/orders';

export interface RazorpayWebhookPayload {
  event?: string;
  payload?: {
    payment?: {
      entity?: { id?: string; order_id?: string; amount?: number; status?: string };
    };
  };
}

export type ClaimResult =
  | { action: 'process'; attempt: number }
  | { action: 'duplicate' }
  | { action: 'in_progress' };

/**
 * Safely claims a webhook event for processing.
 * Handles concurrent duplicate deliveries (Prisma P2002) and permits recovery of FAILED/RECEIVED events.
 */
export async function claimWebhookEvent(
  eventId: string,
  eventType: string,
  payload: Prisma.InputJsonValue,
): Promise<ClaimResult> {
  try {
    await prisma.paymentWebhookEvent.create({
      data: {
        eventId,
        eventType,
        payload,
        status: 'PROCESSING',
        attempts: 1,
        lockedAt: new Date(),
      },
    });
    return { action: 'process', attempt: 1 };
  } catch (e) {
    if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')) {
      throw e;
    }
  }

  // Concurrent or retried delivery: lock existing row and inspect state atomically
  return prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<
      { id: string; status: 'RECEIVED' | 'PROCESSING' | 'PROCESSED' | 'FAILED'; processedAt: Date | null; attempts: number }[]
    >`SELECT id, status, "processedAt", attempts FROM "PaymentWebhookEvent" WHERE "eventId" = ${eventId} FOR UPDATE`;

    if (rows.length !== 1) {
      // Edge case: retry insert if row somehow disappeared
      return { action: 'duplicate' };
    }
    const existing = rows[0]!;

    if (existing.status === 'PROCESSED' || existing.processedAt !== null) {
      return { action: 'duplicate' };
    }

    if (existing.status === 'PROCESSING') {
      return { action: 'in_progress' };
    }

    // RECEIVED or FAILED -> reclaim for retry
    const updated = await tx.paymentWebhookEvent.update({
      where: { id: existing.id },
      data: {
        status: 'PROCESSING',
        attempts: { increment: 1 },
        lockedAt: new Date(),
        lastError: null,
      },
      select: { attempts: true },
    });

    return { action: 'process', attempt: updated.attempts };
  });
}

export async function markWebhookProcessed(eventId: string) {
  await prisma.paymentWebhookEvent.update({
    where: { eventId },
    data: {
      status: 'PROCESSED',
      processedAt: new Date(),
      lockedAt: null,
      lastError: null,
    },
  });
}

export async function markWebhookFailed(eventId: string, err: unknown) {
  const message = err instanceof Error ? err.message : String(err);
  await prisma.paymentWebhookEvent.update({
    where: { eventId },
    data: {
      status: 'FAILED',
      lastError: message.slice(0, 1000),
      lockedAt: null,
    },
  });
}

/**
 * Orchestrates idempotent, recoverable Razorpay webhook processing.
 * Only marks the event PROCESSED after payment, edition, serial, and ownership writes all succeed.
 */
export async function processRazorpayWebhookEvent(params: {
  eventId: string;
  eventType: string;
  payload: RazorpayWebhookPayload;
}) {
  const claim = await claimWebhookEvent(
    params.eventId,
    params.eventType,
    params.payload as Prisma.InputJsonValue,
  );

  if (claim.action === 'duplicate') {
    return { duplicate: true as const, processed: false as const };
  }
  if (claim.action === 'in_progress') {
    return { duplicate: true as const, inProgress: true as const, processed: false as const };
  }

  try {
    const entity = params.payload.payload?.payment?.entity;
    if (
      params.eventType === 'payment.captured' &&
      entity?.order_id &&
      entity?.id &&
      typeof entity.amount === 'number'
    ) {
      await applyCapturedPayment(
        entity.order_id,
        entity.id,
        entity.amount,
        params.payload as Prisma.InputJsonValue,
      );
    } else if (params.eventType === 'payment.failed' && entity?.order_id) {
      const p = await prisma.payment.findUnique({ where: { gatewayOrderId: entity.order_id } });
      if (p && p.status !== 'CAPTURED') {
        await prisma.payment.update({ where: { id: p.id }, data: { status: 'FAILED' } });
        await prisma.order.update({ where: { id: p.orderId }, data: { paymentStatus: 'FAILED' } });
      }
    }

    await markWebhookProcessed(params.eventId);
    return { duplicate: false as const, processed: true as const, attempt: claim.attempt };
  } catch (err) {
    await markWebhookFailed(params.eventId, err);
    throw err;
  }
}
