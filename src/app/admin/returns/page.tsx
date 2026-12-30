'use client';

import { useCallback, useEffect, useState } from 'react';
import { AdminShell } from '@/components/admin/AdminShell';
import { useAdminCsrf } from '@/components/admin/useAdminCsrf';

interface ReturnRow { id: string; reason: string; status: string; restock: boolean; order: { orderNumber: string; email: string }; }

export default function AdminReturnsPage() {
  const csrf = useAdminCsrf();
  const [rows, setRows] = useState<ReturnRow[]>([]);
  const load = useCallback(async () => {
    const j = await fetch('/api/admin/returns', { cache: 'no-store' }).then((r) => r.json());
    if (j?.success) setRows(j.data);
  }, []);
  useEffect(() => {
    fetch('/api/admin/returns', { cache: 'no-store' }).then((r) => r.json()).then((j) => { if (j?.success) setRows(j.data); }).catch(() => {});
  }, []);
  const approve = async (id: string) => {
    await fetch('/api/admin/returns', { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf }, body: JSON.stringify({ id, status: 'APPROVED' }) });
    await load();
  };
  return (
    <AdminShell title="Returns & Refunds">
      <div className="border border-black/10 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-black/10 bg-[#f5f5f5] text-[10px] uppercase tracking-[0.18em] text-[#777777]">
            <tr><th className="px-4 py-3">Order</th><th>Reason</th><th>Status</th><th>Restocked</th><th className="px-4 py-3 text-right">Action</th></tr>
          </thead>
          <tbody className="divide-y divide-black/10">
            {rows.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-10 text-center text-[#777777]">No return requests yet.</td></tr>
            ) : rows.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3 font-mono">{r.order.orderNumber}</td>
                <td>{r.reason}</td>
                <td className="text-[10px] uppercase">{r.status}</td>
                <td>{r.restock ? 'Yes' : 'No'}</td>
                <td className="px-4 py-3 text-right">
                  {r.status === 'REQUESTED' && <button type="button" onClick={() => approve(r.id)} className="border border-black px-2.5 py-1 text-[10px] uppercase">Approve</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
