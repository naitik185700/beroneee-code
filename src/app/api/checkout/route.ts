import { z } from 'zod';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { ok, route, parseBody } from '@/lib/api';
import { getAuth } from '@/lib/auth';
import { createOrder } from '@/server/services/orders';
import { razorpayConfigured } from '@/lib/payments';

const schema = z.object({
  idempotencyKey: z.string().min(8).max(120),
  paymentMethod: z.enum(['RAZORPAY', 'COD']),
  couponCode: z.string().trim().max(40).nullable().optional(),
  items: z
    .array(z.object({ variantId: z.string().uuid(), quantity: z.number().int().min(1).max(20) }))
    .min(1)
    .max(50),
  customer: z.object({
    fullName: z.string().trim().min(2).max(120),
    email: z.string().trim().toLowerCase().email().max(200),
    phone: z.string().trim().min(8).max(20),
  }),
  address: z.object({
    line1: z.string().trim().min(3).max(200),
    line2: z.string().trim().max(200).nullable().optional(),
    city: z.string().trim().min(2).max(100),
    state: z.string().trim().min(2).max(100),
    pincode: z.string().trim().min(4).max(12),
    country: z.string().trim().min(2).max(80).default('India'),
  }),
});

export const GET = route(async () => {
  const cod = await prisma.storeSetting.findUnique({ where: { key: 'store.codEnabled' } });
  return ok({
    razorpayConfigured: razorpayConfigured(),
    razorpayKeyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || null,
    codEnabled: cod?.value === true,
  });
});

export const POST = route(async (req: Request) => {
  const auth = await getAuth('storefront');
  const b = await parseBody(req, schema);
  const result = await createOrder({
    ...b,
    userId: auth?.userId ?? null,
    couponCode: b.couponCode ?? null,
    address: { ...b.address, line2: b.address.line2 ?? null },
  });

  // Clear active cart after order creation
  if (!result.replay) {
    const jar = await cookies();
    const guestToken = jar.get('bn_guest_cart')?.value;
    if (auth) {
      await prisma.cartItem.deleteMany({ where: { cart: { userId: auth.userId } } });
      await prisma.cart.updateMany({ where: { userId: auth.userId }, data: { couponCode: null } });
    } else if (guestToken) {
      await prisma.cartItem.deleteMany({ where: { cart: { guestToken } } });
      await prisma.cart.updateMany({ where: { guestToken }, data: { couponCode: null } });
    }
  }

  return ok({
    orderId: result.order.id,
    orderNumber: result.order.orderNumber,
    status: result.order.status,
    paymentStatus: result.order.paymentStatus,
    paymentMethod: result.order.paymentMethod,
    grandTotal: result.order.grandTotal.toString(),
    gatewayOrderId: 'gatewayOrderId' in result ? result.gatewayOrderId : null,
    razorpayKeyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || null,
    replay: result.replay,
  });
});
