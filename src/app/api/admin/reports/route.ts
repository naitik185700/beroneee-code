import { prisma } from '@/lib/prisma';
import { ok, route } from '@/lib/api';
import { requirePermission } from '@/lib/auth';

export const GET = route(async (req: Request) => {
  const url = new URL(req.url);
  const type = url.searchParams.get('type') ?? 'orders';
  const format = url.searchParams.get('format') ?? 'json';

  if (format === 'csv') await requirePermission('reports.export');
  else await requirePermission('reports.read');

  if (type === 'inventory') {
    const rows = await prisma.inventory.findMany({
      include: { variant: { include: { product: { select: { name: true, sku: true, basePrice: true } } } } },
    });
    const data = rows.map((r) => ({
      product: r.variant.product.name,
      sku: r.variant.sku,
      size: r.variant.size,
      quantity: r.quantity,
      reserved: r.reserved,
      available: Math.max(0, r.quantity - r.reserved),
      valueINR: (r.quantity * Number(r.variant.priceOverride ?? r.variant.product.basePrice)).toFixed(2),
    }));
    if (format === 'csv') {
      const header = 'product,sku,size,quantity,reserved,available,valueINR\n';
      const body = data.map((d) => `"${d.product.replace(/"/g, '""')}",${d.sku},${d.size},${d.quantity},${d.reserved},${d.available},${d.valueINR}`).join('\n');
      return new Response(header + body, {
        headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="beronee-inventory.csv"' },
      });
    }
    return ok(data);
  }

  const orders = await prisma.order.findMany({ orderBy: { createdAt: 'desc' }, take: 500 });
  const data = orders.map((o) => ({
    orderNumber: o.orderNumber,
    email: o.email,
    status: o.status,
    paymentStatus: o.paymentStatus,
    paymentMethod: o.paymentMethod,
    subtotal: o.subtotal.toString(),
    discount: o.discountTotal.toString(),
    shipping: o.shippingTotal.toString(),
    tax: o.taxTotal.toString(),
    grandTotal: o.grandTotal.toString(),
    createdAt: o.createdAt.toISOString(),
  }));
  if (format === 'csv') {
    const header = 'orderNumber,email,status,paymentStatus,paymentMethod,subtotal,discount,shipping,tax,grandTotal,createdAt\n';
    const body = data.map((d) => `${d.orderNumber},${d.email},${d.status},${d.paymentStatus},${d.paymentMethod},${d.subtotal},${d.discount},${d.shipping},${d.tax},${d.grandTotal},${d.createdAt}`).join('\n');
    return new Response(header + body, {
      headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="beronee-orders.csv"' },
    });
  }
  return ok(data);
});
