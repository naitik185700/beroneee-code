import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ok, fail, route, parseBody } from '@/lib/api';
import { verifyCheckoutSignature } from '@/lib/payments';
import { applyCapturedPayment } from '@/server/services/orders';

const schema = z.object({
  razorpay_order_id: z.string().min(4),
  razorpay_payment_id: z.string().min(4),
  razorpay_signature: z.string().min(10),
});

export const POST = route(async (req: Request) => {
  const b = await parseBody(req, schema);
  if (!verifyCheckoutSignature(b.razorpay_order_id, b.razorpay_payment_id, b.razorpay_signature)) {
    return fail(400, 'Invalid payment signature', 'invalid_signature');
  }
  const payment = await prisma.payment.findUnique({ where: { gatewayOrderId: b.razorpay_order_id } });
  if (!payment) return fail(404, 'Payment record not found', 'not_found');

  // Record verified signature; actual capture state is driven by webhook/verified amount.
  await prisma.paymentTransaction.create({
    data: {
      paymentId: payment.id,
      kind: 'VERIFY',
      status: 'OK',
      gatewayRef: b.razorpay_payment_id,
      amount: payment.amount,
      rawPayload: b,
    },
  });
  const captured = await applyCapturedPayment(
    b.razorpay_order_id,
    b.razorpay_payment_id,
    payment.amount.mul(100).toNumber(),
    b,
  );
  return ok({ status: captured.status, orderId: captured.orderId });
});
