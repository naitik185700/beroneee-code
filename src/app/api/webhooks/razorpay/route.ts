import { ok, fail } from '@/lib/api';
import { verifyWebhookSignature } from '@/lib/payments';
import { processRazorpayWebhookEvent, type RazorpayWebhookPayload } from '@/server/services/webhooks';

export async function POST(req: Request) {
  const rawBody = await req.text();
  const signature = req.headers.get('x-razorpay-signature') ?? '';
  if (!verifyWebhookSignature(rawBody, signature)) {
    return fail(401, 'Invalid webhook signature', 'invalid_signature');
  }

  let payload: RazorpayWebhookPayload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return fail(400, 'Invalid JSON', 'bad_json');
  }

  const eventId =
    req.headers.get('x-razorpay-event-id') ??
    `${payload.event ?? 'unknown'}:${payload.payload?.payment?.entity?.id ?? ''}`;

  try {
    const result = await processRazorpayWebhookEvent({
      eventId,
      eventType: payload.event ?? 'unknown',
      payload,
    });
    return ok(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Webhook processing failed';
    return fail(500, message, 'webhook_processing_failed');
  }
}
