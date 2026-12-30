'use client';

import { useCallback, useEffect, useState } from 'react';
import { AdminShell } from '@/components/admin/AdminShell';
import { useAdminCsrf } from '@/components/admin/useAdminCsrf';

interface ReviewRow { id: string; rating: number; title: string | null; status: string; verifiedPurchase: boolean; product: { name: string }; user: { name: string }; }

export default function AdminReviewsPage() {
  const csrf = useAdminCsrf();
  const [rows, setRows] = useState<ReviewRow[]>([]);
  const load = useCallback(async () => {
    const j = await fetch('/api/admin/reviews', { cache: 'no-store' }).then((r) => r.json());
    if (j?.success) setRows(j.data);
  }, []);
  useEffect(() => {
    fetch('/api/admin/reviews', { cache: 'no-store' }).then((r) => r.json()).then((j) => { if (j?.success) setRows(j.data); }).catch(() => {});
  }, []);
  const moderate = async (id: string, status: 'APPROVED' | 'REJECTED') => {
    await fetch('/api/admin/reviews', { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf }, body: JSON.stringify({ id, status }) });
    await load();
  };
  return (
    <AdminShell title="Reviews Moderation">
      <div className="border border-black/10 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-black/10 bg-[#f5f5f5] text-[10px] uppercase tracking-[0.18em] text-[#777777]">
            <tr><th className="px-4 py-3">Product</th><th>Author</th><th>Rating</th><th>Status</th><th className="px-4 py-3 text-right">Moderate</th></tr>
          </thead>
          <tbody className="divide-y divide-black/10">
            {rows.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-10 text-center text-[#777777]">No reviews submitted yet.</td></tr>
            ) : rows.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3">{r.product.name}</td>
                <td>{r.user.name} {r.verifiedPurchase ? '· Verified' : ''}</td>
                <td>{r.rating}/5</td>
                <td className="text-[10px] uppercase">{r.status}</td>
                <td className="px-4 py-3 text-right space-x-2">
                  <button type="button" onClick={() => moderate(r.id, 'APPROVED')} className="border border-black px-2 py-1 text-[10px] uppercase">Approve</button>
                  <button type="button" onClick={() => moderate(r.id, 'REJECTED')} className="border border-black/20 px-2 py-1 text-[10px] uppercase">Reject</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
