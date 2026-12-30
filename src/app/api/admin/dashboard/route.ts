import { prisma } from '@/lib/prisma';
import { ok, route } from '@/lib/api';
import { requirePermission } from '@/lib/auth';

export const GET = route(async (req: Request) => {
  await requirePermission('dashboard.read');
  const url = new URL(req.url);
  const range = url.searchParams.get('range') ?? '30d';
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  let since = new Date(now.getTime() - 30 * 86400_000);
  if (range === 'today') since = startOfToday;
  else if (range === '7d') since = new Date(now.getTime() - 7 * 86400_000);
  else if (range === 'year') since = new Date(now.getFullYear(), 0, 1);

  const [
    totalOrders,
    todayOrders,
    pendingOrders,
    completedOrders,
    cancelledOrders,
    totalCustomers,
    newCustomers,
    totalProducts,
    lowStockCount,
    outOfStockCount,
    revenueAgg,
    todayRevAgg,
    monthRevAgg,
    refundAgg,
    recentOrders,
    lowStockItems,
    periodOrders,
    topItems,
  ] = await Promise.all([
    prisma.order.count(),
    prisma.order.count({ where: { createdAt: { gte: startOfToday } } }),
    prisma.order.count({ where: { status: { in: ['PENDING', 'CONFIRMED', 'PROCESSING', 'PACKED'] } } }),
    prisma.order.count({ where: { status: 'DELIVERED' } }),
    prisma.order.count({ where: { status: 'CANCELLED' } }),
    prisma.user.count({ where: { type: 'CUSTOMER', deletedAt: null } }),
    prisma.user.count({ where: { type: 'CUSTOMER', deletedAt: null, createdAt: { gte: startOfMonth } } }),
    prisma.product.count({ where: { deletedAt: null } }),
    prisma.inventory.count({ where: { quantity: { gt: 0, lte: 5 } } }),
    prisma.inventory.count({ where: { quantity: { lte: 0 } } }),
    prisma.order.aggregate({ _sum: { grandTotal: true }, where: { status: { not: 'CANCELLED' } } }),
    prisma.order.aggregate({ _sum: { grandTotal: true }, where: { status: { not: 'CANCELLED' }, createdAt: { gte: startOfToday } } }),
    prisma.order.aggregate({ _sum: { grandTotal: true }, where: { status: { not: 'CANCELLED' }, createdAt: { gte: startOfMonth } } }),
    prisma.refund.aggregate({ _sum: { amount: true }, where: { status: 'PROCESSED' } }),
    prisma.order.findMany({
      take: 8,
      orderBy: { createdAt: 'desc' },
      select: { id: true, orderNumber: true, email: true, status: true, paymentStatus: true, paymentMethod: true, grandTotal: true, createdAt: true },
    }),
    prisma.inventory.findMany({
      where: { quantity: { lte: 5 } },
      take: 8,
      orderBy: { quantity: 'asc' },
      include: { variant: { include: { product: { select: { name: true, slug: true } } } } },
    }),
    prisma.order.findMany({
      where: { createdAt: { gte: since }, status: { not: 'CANCELLED' } },
      select: { createdAt: true, grandTotal: true },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.orderItem.groupBy({
      by: ['productId', 'name'],
      _sum: { quantity: true, lineTotal: true },
      orderBy: { _sum: { quantity: 'desc' } },
      take: 5,
    }),
  ]);

  // Bucket orders by day
  const byDay = new Map<string, { date: string; revenue: number; orders: number }>();
  for (const o of periodOrders) {
    const key = o.createdAt.toISOString().slice(0, 10);
    const cur = byDay.get(key) ?? { date: key, revenue: 0, orders: 0 };
    cur.revenue += Number(o.grandTotal);
    cur.orders += 1;
    byDay.set(key, cur);
  }

  const totalRevenue = Number(revenueAgg._sum.grandTotal ?? 0);
  const validOrderCount = Math.max(0, totalOrders - cancelledOrders);
  const averageOrderValue = validOrderCount > 0 ? totalRevenue / validOrderCount : 0;

  return ok({
    kpis: {
      totalRevenue: totalRevenue.toFixed(2),
      todayRevenue: Number(todayRevAgg._sum.grandTotal ?? 0).toFixed(2),
      monthlyRevenue: Number(monthRevAgg._sum.grandTotal ?? 0).toFixed(2),
      totalOrders,
      todayOrders,
      pendingOrders,
      completedOrders,
      cancelledOrders,
      totalCustomers,
      newCustomers,
      totalProducts,
      lowStockCount,
      outOfStockCount,
      averageOrderValue: averageOrderValue.toFixed(2),
      refundAmount: Number(refundAgg._sum.amount ?? 0).toFixed(2),
    },
    salesSeries: Array.from(byDay.values()),
    recentOrders: recentOrders.map((o) => ({ ...o, grandTotal: o.grandTotal.toString() })),
    lowStockItems: lowStockItems.map((i) => ({
      id: i.id,
      variantId: i.variantId,
      sku: i.variant.sku,
      size: i.variant.size,
      productName: i.variant.product.name,
      quantity: i.quantity,
      reserved: i.reserved,
      threshold: i.lowStockThreshold,
    })),
    topProducts: topItems.map((t) => ({
      productId: t.productId,
      name: t.name,
      units: t._sum.quantity ?? 0,
      revenue: Number(t._sum.lineTotal ?? 0).toFixed(2),
    })),
  });
});
