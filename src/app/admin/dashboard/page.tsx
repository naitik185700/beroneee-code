'use client';

import { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AdminShell } from '@/components/admin/AdminShell';
import { formatINR } from '@/lib/format';

interface DashboardData {
  kpis: {
    totalRevenue: string;
    todayRevenue: string;
    monthlyRevenue: string;
    totalOrders: number;
    todayOrders: number;
    pendingOrders: number;
    completedOrders: number;
    cancelledOrders: number;
    totalCustomers: number;
    newCustomers: number;
    totalProducts: number;
    lowStockCount: number;
    outOfStockCount: number;
    averageOrderValue: string;
    refundAmount: string;
  };
  salesSeries: { date: string; revenue: number; orders: number }[];
  recentOrders: { id: string; orderNumber: string; email: string; status: string; paymentStatus: string; grandTotal: string; createdAt: string }[];
  lowStockItems: { id: string; sku: string; size: string; productName: string; quantity: number; threshold: number }[];
  topProducts: { productId: string; name: string; units: number; revenue: string }[];
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [range, setRange] = useState('30d');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/admin/dashboard?range=${range}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => {
        if (j?.success) setData(j.data);
        else setError(j?.error?.message ?? 'Unable to load dashboard');
      })
      .catch(() => setError('Network error'));
  }, [range]);

  const kpis = data?.kpis;

  return (
    <AdminShell title="Executive Dashboard">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[#777777]">Live metrics queried directly from PostgreSQL.</p>
        <div className="flex gap-1.5">
          {[
            ['Today', 'today'],
            ['7 Days', '7d'],
            ['30 Days', '30d'],
            ['This Year', 'year'],
          ].map(([label, val]) => (
            <button
              key={val}
              type="button"
              onClick={() => setRange(val!)}
              className={`border px-3 py-1.5 text-[10px] uppercase tracking-[0.18em] ${
                range === val ? 'border-black bg-black text-white' : 'border-black/15 bg-white text-[#303030]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="mb-4 border border-black bg-white p-4 text-xs">{error}</p>}

      {kpis && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
            {[
              ['Total Revenue', formatINR(kpis.totalRevenue)],
              ['Monthly Revenue', formatINR(kpis.monthlyRevenue)],
              ['Today Revenue', formatINR(kpis.todayRevenue)],
              ['Avg Order Value', formatINR(kpis.averageOrderValue)],
              ['Refunds', formatINR(kpis.refundAmount)],
              ['Total Orders', String(kpis.totalOrders)],
              ['Pending Orders', String(kpis.pendingOrders)],
              ['Completed Orders', String(kpis.completedOrders)],
              ['Customers', String(kpis.totalCustomers)],
              ['Low Stock SKUs', String(kpis.lowStockCount)],
            ].map(([label, value]) => (
              <div key={label} className="border border-black/10 bg-white p-4">
                <p className="text-[10px] uppercase tracking-[0.2em] text-[#777777]">{label}</p>
                <p className="mt-2 font-mono text-xl text-black tabular-nums">{value}</p>
              </div>
            ))}
          </div>

          {/* Revenue Chart */}
          <section className="mt-6 border border-black/10 bg-white p-5">
            <h2 className="text-[10px] font-medium uppercase tracking-[0.22em] text-black">Daily Revenue (INR)</h2>
            <div className="mt-4 h-64 w-full">
              {data.salesSeries.length === 0 ? (
                <div className="flex h-full items-center justify-center text-xs text-[#777777]">
                  No completed orders in this period yet.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.salesSeries}>
                    <CartesianGrid stroke="#e5e5e5" vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#777777' }} />
                    <YAxis tick={{ fontSize: 10, fill: '#777777' }} />
                    <Tooltip />
                    <Bar dataKey="revenue" fill="#171717" />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </section>

          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Recent Orders */}
            <section className="border border-black/10 bg-white p-5">
              <h2 className="text-[10px] font-medium uppercase tracking-[0.22em] text-black">Recent Orders</h2>
              {data.recentOrders.length === 0 ? (
                <p className="mt-4 text-xs text-[#777777]">No orders yet.</p>
              ) : (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-black/10 text-[10px] uppercase tracking-[0.16em] text-[#777777]">
                      <tr><th className="py-2">Order</th><th>Status</th><th className="text-right">Total</th></tr>
                    </thead>
                    <tbody className="divide-y divide-black/10">
                      {data.recentOrders.map((o) => (
                        <tr key={o.id}>
                          <td className="py-2.5 font-mono">{o.orderNumber}</td>
                          <td className="text-[10px] uppercase tracking-[0.14em]">{o.status}</td>
                          <td className="text-right tabular-nums">{formatINR(o.grandTotal)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Low Stock Alerts */}
            <section className="border border-black/10 bg-white p-5">
              <h2 className="text-[10px] font-medium uppercase tracking-[0.22em] text-black">Low Stock Alerts</h2>
              {data.lowStockItems.length === 0 ? (
                <p className="mt-4 text-xs text-[#777777]">All variants are comfortably stocked.</p>
              ) : (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-black/10 text-[10px] uppercase tracking-[0.16em] text-[#777777]">
                      <tr><th className="py-2">Product</th><th>SKU</th><th className="text-right">Qty</th></tr>
                    </thead>
                    <tbody className="divide-y divide-black/10">
                      {data.lowStockItems.map((i) => (
                        <tr key={i.id}>
                          <td className="py-2.5">{i.productName} ({i.size})</td>
                          <td className="font-mono text-[11px] text-[#777777]">{i.sku}</td>
                          <td className="text-right font-mono tabular-nums">{i.quantity}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </AdminShell>
  );
}
