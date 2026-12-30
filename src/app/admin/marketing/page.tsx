'use client';

import { useCallback, useEffect, useState } from 'react';
import { AdminShell } from '@/components/admin/AdminShell';
import { useAdminCsrf } from '@/components/admin/useAdminCsrf';

interface CouponRow { id: string; code: string; type: string; value: string; maxDiscount: string | null; usedCount: number; isActive: boolean; }

export default function AdminMarketingPage() {
  const csrf = useAdminCsrf();
  const [coupons, setCoupons] = useState<CouponRow[]>([]);
  const [form, setForm] = useState({ code: '', type: 'PERCENTAGE', value: '10', maxDiscount: '500' });

  const load = useCallback(async () => {
    const j = await fetch('/api/admin/coupons', { cache: 'no-store' }).then((r) => r.json());
    if (j?.success) setCoupons(j.data);
  }, []);
  useEffect(() => {
    fetch('/api/admin/coupons', { cache: 'no-store' }).then((r) => r.json()).then((j) => { if (j?.success) setCoupons(j.data); }).catch(() => {});
  }, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetch('/api/admin/coupons', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf },
      body: JSON.stringify({ code: form.code, type: form.type, value: form.value, maxDiscount: form.maxDiscount || null }),
    });
    setForm({ code: '', type: 'PERCENTAGE', value: '10', maxDiscount: '500' });
    await load();
  };

  return (
    <AdminShell title="Marketing & Coupons">
      <form onSubmit={create} className="mb-6 grid grid-cols-1 gap-3 border border-black/10 bg-white p-5 sm:grid-cols-4">
        <input required placeholder="Code (e.g. WELCOME10)" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} className="border border-black/20 px-3 py-2 text-xs" />
        <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="border border-black/20 bg-white px-3 py-2 text-xs">
          <option value="PERCENTAGE">Percentage</option>
          <option value="FIXED">Fixed Amount</option>
          <option value="FREE_SHIPPING">Free Shipping</option>
        </select>
        <input placeholder="Value" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} className="border border-black/20 px-3 py-2 text-xs" />
        <button type="submit" className="bg-black py-2 text-[10px] uppercase tracking-[0.22em] text-white">Create Coupon</button>
      </form>
      <div className="border border-black/10 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-black/10 bg-[#f5f5f5] text-[10px] uppercase tracking-[0.18em] text-[#777777]">
            <tr><th className="px-4 py-3">Code</th><th>Type</th><th>Value</th><th>Used</th><th>Active</th></tr>
          </thead>
          <tbody className="divide-y divide-black/10">
            {coupons.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-[#777777]">No coupons created yet.</td></tr>
            ) : coupons.map((c) => (
              <tr key={c.id}><td className="px-4 py-3 font-mono font-medium">{c.code}</td><td>{c.type}</td><td>{c.value}</td><td>{c.usedCount}</td><td>{c.isActive ? 'Yes' : 'No'}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
