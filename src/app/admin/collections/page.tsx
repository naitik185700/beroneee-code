'use client';

import { useCallback, useEffect, useState } from 'react';
import { AdminShell } from '@/components/admin/AdminShell';
import { useAdminCsrf } from '@/components/admin/useAdminCsrf';
import { slugify } from '@/lib/format';

export default function AdminCollectionsPage() {
  const csrf = useAdminCsrf();
  const [rows, setRows] = useState<{ id: string; name: string; slug: string; status: string; isFeatured: boolean; _count: { products: number } }[]>([]);
  const [name, setName] = useState('');
  const load = useCallback(async () => {
    const j = await fetch('/api/admin/collections', { cache: 'no-store' }).then((r) => r.json());
    if (j?.success) setRows(j.data);
  }, []);
  useEffect(() => {
    fetch('/api/admin/collections', { cache: 'no-store' }).then((r) => r.json()).then((j) => { if (j?.success) setRows(j.data); }).catch(() => {});
  }, []);
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetch('/api/admin/collections', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf }, body: JSON.stringify({ name, slug: slugify(name), status: 'PUBLISHED' }) });
    setName('');
    await load();
  };
  return (
    <AdminShell title="Collections">
      <p className="mb-4 text-xs text-[#777777]">
        Manage active and archived collection worlds. Archived collections remain permanently accessible on the storefront with their stories intact.
      </p>
      <form onSubmit={add} className="mb-5 flex max-w-md gap-2">
        <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="New collection name" className="flex-1 border border-black/20 bg-white px-3 py-2 text-xs" />
        <button type="submit" className="bg-black px-5 py-2 text-[10px] uppercase tracking-[0.2em] text-white">Add</button>
      </form>
      <div className="border border-black/10 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-black/10 bg-[#f5f5f5] text-[10px] uppercase tracking-[0.18em] text-[#777777]">
            <tr><th className="px-4 py-3">Name</th><th>Slug</th><th>Status</th><th>Products</th><th>Preview</th></tr>
          </thead>
          <tbody className="divide-y divide-black/10">
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3 font-medium">{r.name}</td>
                <td className="font-mono text-[#777777]">{r.slug}</td>
                <td className="text-[10px] uppercase">{r.status}</td>
                <td>{r._count.products}</td>
                <td><a href={`/collections/${r.slug}`} target="_blank" rel="noreferrer" className="text-[10px] uppercase tracking-[0.16em] underline">View ↗</a></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
