import { createHmac, timingSafeEqual } from 'node:crypto';
import Razorpay from 'razorpay';
import { toPaise, type Money } from '@/lib/money';
import { HttpError } from '@/lib/auth';

export const razorpayConfigured = () => Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);

function client() {
  if (!razorpayConfigured()) throw new HttpError(503, 'Online payments are not configured', 'payments_unconfigured');
  return new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID!, key_secret: process.env.RAZORPAY_KEY_SECRET! });
}

const safeEq = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/** Checkout signature: HMAC_SHA256(order_id|payment_id, key_secret). */
export function verifyCheckoutSignature(gatewayOrderId: string, paymentId: string, signature: string, secret = process.env.RAZORPAY_KEY_SECRET ?? '') {
  if (!secret) return false;
  const expected = createHmac('sha256', secret).update(`${gatewayOrderId}|${paymentId}`).digest('hex');
  return safeEq(expected, signature);
}

/** Webhook signature: HMAC_SHA256(raw body, webhook_secret). Must use the RAW body. */
export function verifyWebhookSignature(rawBody: string, signature: string, secret = process.env.RAZORPAY_WEBHOOK_SECRET ?? '') {
  if (!secret) return false;
  const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
  return safeEq(expected, signature);
}

export async function createGatewayOrder(amount: Money, receipt: string) {
  const o = await client().orders.create({ amount: toPaise(amount), currency: 'INR', receipt });
  return { id: o.id as string };
}

export async function createGatewayRefund(gatewayPaymentId: string, amount: Money, idempotencyKey: string) {
  const r = await client().payments.refund(gatewayPaymentId, { amount: toPaise(amount), notes: { idempotencyKey } });
  return { id: r.id as string };
}
