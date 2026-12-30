import { prisma } from '@/lib/prisma';
import { ok, fail } from '@/lib/api';
import { verifyWebhookSignature } from '@/lib/payments';
import { applyCapturedPayment } from '@/server/services/orders';

export async function POST(req: Request) {
  const rawBody = await req.text();
  const signature = req.headers.get('x-razorpay-signature') ?? '';
  if (!verifyWebhookSignature(rawBody, signature)) {
    return fail(401, 'Invalid webhook signature', 'invalid_signature');
  }

  let payload: {
    event?: string;
    payload?: {
      payment?: {
        entity?: { id?: string; order_id?: string; amount?: number; status?: string };
      };
    };
  };
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return fail(400, 'Invalid JSON', 'bad_json');
  }

  const eventId = req.headers.get('x-razorpay-event-id') ?? `${payload.event}:${payload.payload?.payment?.entity?.id ?? ''}`;
  const existing = await prisma.paymentWebhookEvent.findUnique({ where: { eventId } });
  if (existing) {
    return ok({ duplicate: true });
  }

  await prisma.paymentWebhookEvent.create({
    data: { eventId, eventType: payload.event ?? 'unknown', payload: payload as never },
  });

  const entity = payload.payload?.payment?.entity;
  if (payload.event === 'payment.captured' && entity?.order_id && entity?.id && typeof entity.amount === 'number') {
    await applyCapturedPayment(entity.order_id, entity.id, entity.amount, payload as never);
  } else if (payload.event === 'payment.failed' && entity?.order_id) {
    const p = await prisma.payment.findUnique({ where: { gatewayOrderId: entity.order_id } });
    if (p && p.status !== 'CAPTURED') {
      await prisma.payment.update({ where: { id: p.id }, data: { status: 'FAILED' } });
      await prisma.order.update({ where: { id: p.orderId }, data: { paymentStatus: 'FAILED' } });
    }
  }

  await prisma.paymentWebhookEvent.update({ where: { eventId }, data: { processedAt: new Date() } });
  return ok({ processed: true });
}
