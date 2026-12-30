import { prisma } from '@/lib/prisma';
import { ok, route } from '@/lib/api';
import { requirePermission } from '@/lib/auth';

export const GET = route(async () => {
  await requirePermission('payments.read');
  const payments = await prisma.payment.findMany({
    take: 100,
    orderBy: { createdAt: 'desc' },
    include: {
      order: { select: { orderNumber: true, email: true } },
      refunds: true,
    },
  });
  return ok(
    payments.map((p) => ({
      id: p.id,
      orderId: p.orderId,
      orderNumber: p.order.orderNumber,
      customerEmail: p.order.email,
      method: p.method,
      status: p.status,
      amount: p.amount.toString(),
      refundedAmount: p.refundedAmount.toString(),
      currency: p.currency,
      gatewayOrderId: p.gatewayOrderId,
      gatewayPaymentId: p.gatewayPaymentId,
      createdAt: p.createdAt,
    })),
  );
});
