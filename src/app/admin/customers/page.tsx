'use client';

import { useEffect, useState } from 'react';
import { AdminShell } from '@/components/admin/AdminShell';
import { formatINR } from '@/lib/format';

interface CustomerRow { id: string; name: string; email: string; phone: string | null; status: string; orderCount: number; lifetimeSpend: string; avgOrderValue: string; createdAt: string; }

export default function AdminCustomersPage() {
  const [rows, setRows] = useState<CustomerRow[]>([]);
  useEffect(() => {
    fetch('/api/admin/customers', { cache: 'no-store' }).then((r) => r.json()).then((j) => { if (j?.success) setRows(j.data); });
  }, []);
  return (
    <AdminShell title="Customers">
      <div className="overflow-x-auto border border-black/10 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-black/10 bg-[#f5f5f5] text-[10px] uppercase tracking-[0.18em] text-[#777777]">
            <tr><th className="px-4 py-3">Customer</th><th>Email</th><th>Orders</th><th>Lifetime Spend</th><th>AOV</th><th>Status</th></tr>
          </thead>
          <tbody className="divide-y divide-black/10">
            {rows.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3 font-medium">{u.name}</td>
                <td>{u.email}</td>
                <td className="tabular-nums">{u.orderCount}</td>
                <td className="tabular-nums">{formatINR(u.lifetimeSpend)}</td>
                <td className="tabular-nums">{formatINR(u.avgOrderValue)}</td>
                <td className="text-[10px] uppercase">{u.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
