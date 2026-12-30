'use client';

import { useCallback, useEffect, useState } from 'react';
import { AdminShell } from '@/components/admin/AdminShell';
import { useAdminCsrf } from '@/components/admin/useAdminCsrf';
import { formatINR } from '@/lib/format';

interface OrderRow {
  id: string;
  orderNumber: string;
  email: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  grandTotal: string;
  createdAt: string;
}

const STATUSES = ['CONFIRMED', 'PROCESSING', 'PACKED', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED'] as const;

export default function AdminOrdersPage() {
  const csrf = useAdminCsrf();
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const j = await fetch('/api/admin/orders', { cache: 'no-store' }).then((r) => r.json());
    if (j?.success) setOrders(j.data);
  }, []);

  useEffect(() => {
    fetch('/api/admin/orders', { cache: 'no-store' }).then((r) => r.json()).then((j) => { if (j?.success) setOrders(j.data); }).catch(() => {});
  }, []);

  const updateStatus = async (id: string, status: string) => {
    setMsg(null);
    const res = await fetch(`/api/admin/orders/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf },
      body: JSON.stringify({ action: 'status', status }),
    });
    const j = await res.json();
    if (!res.ok || !j?.success) setMsg(j?.error?.message ?? 'Transition rejected');
    else setMsg(`Order moved to ${status}`);
    await load();
  };

  const cancel = async (id: string) => {
    const res = await fetch(`/api/admin/orders/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf },
      body: JSON.stringify({ action: 'cancel', note: 'Cancelled by admin' }),
    });
    const j = await res.json();
    if (!res.ok || !j?.success) setMsg(j?.error?.message ?? 'Cannot cancel order');
    else setMsg('Order cancelled and stock restocked.');
    await load();
  };

  return (
    <AdminShell title="Orders & Fulfillment">
      <div className="mb-4 flex items-center justify-between">
        <p className="text-xs text-[#777777]">{orders.length} order(s)</p>
        <a href="/api/admin/reports?type=orders&format=csv" className="border border-black px-4 py-2 text-[10px] uppercase tracking-[0.2em] hover:bg-black hover:text-white">
          Export Orders CSV
        </a>
      </div>
      {msg && <p className="mb-4 border border-black/20 bg-white px-4 py-2 text-xs">{msg}</p>}

      <div className="overflow-x-auto border border-black/10 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-black/10 bg-[#f5f5f5] text-[10px] uppercase tracking-[0.18em] text-[#777777]">
            <tr>
              <th className="px-4 py-3">Order</th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Payment</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Total</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/10">
            {orders.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-[#777777]">No orders yet.</td></tr>
            ) : orders.map((o) => (
              <tr key={o.id}>
                <td className="px-4 py-3 font-mono">{o.orderNumber}</td>
                <td className="px-4 py-3">{o.email}</td>
                <td className="px-4 py-3 text-[10px] uppercase">{o.paymentMethod} · {o.paymentStatus}</td>
                <td className="px-4 py-3 text-[10px] font-medium uppercase tracking-[0.12em]">{o.status}</td>
                <td className="px-4 py-3 tabular-nums">{formatINR(o.grandTotal)}</td>
                <td className="px-4 py-3 text-right">
                  <div className="flex justify-end gap-1.5">
                    <select
                      aria-label="Change order status"
                      defaultValue=""
                      onChange={(e) => {
                        if (e.target.value) void updateStatus(o.id, e.target.value);
                        e.target.value = '';
                      }}
                      className="border border-black/20 bg-white px-2 py-1 text-[10px]"
                    >
                      <option value="">Move to…</option>
                      {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                    {['PENDING', 'CONFIRMED', 'PROCESSING', 'PACKED'].includes(o.status) && (
                      <button type="button" onClick={() => cancel(o.id)} className="border border-black/20 px-2 py-1 text-[10px] uppercase text-[#777777] hover:text-black">
                        Cancel
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
