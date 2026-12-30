'use client';

import { useCallback, useEffect, useState } from 'react';
import { AdminShell } from '@/components/admin/AdminShell';
import { useAdminCsrf } from '@/components/admin/useAdminCsrf';
import { formatINR, slugify } from '@/lib/format';

interface ProductRow {
  id: string;
  name: string;
  slug: string;
  sku: string;
  status: string;
  basePrice: string;
  salePrice: string | null;
  totalStock: number;
  variantCount: number;
}

export default function AdminProductsPage() {
  const csrf = useAdminCsrf();
  const [items, setItems] = useState<ProductRow[]>([]);
  const [q, setQ] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: '', sku: '', basePrice: '', shortDescription: '', status: 'PUBLISHED', initialStock: '15', imageUrl: '' });
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/admin/products?q=${encodeURIComponent(q)}`, { cache: 'no-store' });
    const j = await res.json();
    if (j?.success) setItems(j.data);
  }, [q]);

  useEffect(() => {
    fetch(`/api/admin/products?q=${encodeURIComponent(q)}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => {
        if (j?.success) setItems(j.data);
      })
      .catch(() => {});
  }, [q]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setMsg(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', 'products');
      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        headers: { 'x-csrf-token': csrf },
        body: fd,
      });
      const j = await res.json();
      if (!res.ok || !j?.success) {
        setMsg(j?.error?.message ?? 'Image upload failed');
      } else {
        setForm((prev) => ({ ...prev, imageUrl: j.data.url }));
        setMsg('Garment photo uploaded.');
      }
    } finally {
      setUploading(false);
    }
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const res = await fetch('/api/admin/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf },
      body: JSON.stringify({
        name: form.name,
        slug: slugify(form.name),
        sku: form.sku.toUpperCase(),
        basePrice: form.basePrice,
        shortDescription: form.shortDescription,
        status: form.status,
        sizes: ['S', 'M', 'L', 'XL'],
        initialStock: Number(form.initialStock) || 0,
        imageUrl: form.imageUrl.trim() || undefined,
      }),
    });
    const j = await res.json();
    if (!res.ok || !j?.success) {
      setMsg(j?.error?.message ?? 'Failed to create product');
      return;
    }
    setShowCreate(false);
    setForm({ name: '', sku: '', basePrice: '', shortDescription: '', status: 'PUBLISHED', initialStock: '15', imageUrl: '' });
    setMsg('Product created with S/M/L/XL variants.');
    await load();
  };

  const toggleStatus = async (p: ProductRow) => {
    const next = p.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED';
    await fetch(`/api/admin/products/${p.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf },
      body: JSON.stringify({ status: next }),
    });
    await load();
  };

  const archive = async (id: string) => {
    await fetch(`/api/admin/products/${id}`, { method: 'DELETE', headers: { 'x-csrf-token': csrf } });
    await load();
  };

  return (
    <AdminShell title="Products">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search product or SKU..."
          className="w-full max-w-xs border border-black/20 bg-white px-3 py-2 text-xs focus:border-black focus:outline-none"
        />
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="bg-black px-5 py-2 text-[10px] uppercase tracking-[0.22em] text-white"
        >
          {showCreate ? 'Close Form' : '+ New Product'}
        </button>
      </div>

      {msg && <p className="mb-4 border border-black/20 bg-white px-4 py-2 text-xs">{msg}</p>}

      {showCreate && (
        <form onSubmit={create} className="mb-6 grid grid-cols-1 gap-3 border border-black/15 bg-white p-5 sm:grid-cols-2 lg:grid-cols-3">
          <input required placeholder="Product name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="border border-black/20 px-3 py-2 text-xs" />
          <input required placeholder="SKU (e.g. BN-COAT-009)" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} className="border border-black/20 px-3 py-2 text-xs" />
          <input required placeholder="Base price (INR)" value={form.basePrice} onChange={(e) => setForm({ ...form, basePrice: e.target.value })} className="border border-black/20 px-3 py-2 text-xs" />
          <input placeholder="Short description" value={form.shortDescription} onChange={(e) => setForm({ ...form, shortDescription: e.target.value })} className="border border-black/20 px-3 py-2 text-xs" />
          <input type="number" min={0} placeholder="Stock per size" value={form.initialStock} onChange={(e) => setForm({ ...form, initialStock: e.target.value })} className="border border-black/20 px-3 py-2 text-xs" />
          <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="border border-black/20 bg-white px-3 py-2 text-xs">
            <option value="PUBLISHED">Published</option>
            <option value="DRAFT">Draft</option>
          </select>
          <div className="flex flex-col gap-2 sm:col-span-2 lg:col-span-3 sm:flex-row sm:items-center">
            <input
              placeholder="Garment image URL (or upload below)"
              value={form.imageUrl}
              onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
              className="flex-1 border border-black/20 px-3 py-2 text-xs"
            />
            <label className="cursor-pointer border border-black/25 bg-[#f5f5f5] px-4 py-2 text-center text-[10px] uppercase tracking-[0.2em] hover:border-black">
              {uploading ? 'Uploading…' : 'Upload Clothing Photo'}
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleUpload} className="hidden" />
            </label>
          </div>
          <button type="submit" className="bg-black py-2.5 text-[10px] uppercase tracking-[0.22em] text-white sm:col-span-2 lg:col-span-3">
            Save Product
          </button>
        </form>
      )}

      <div className="overflow-x-auto border border-black/10 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-black/10 bg-[#f5f5f5] text-[10px] uppercase tracking-[0.18em] text-[#777777]">
            <tr>
              <th className="px-4 py-3">Product</th>
              <th className="px-4 py-3">SKU</th>
              <th className="px-4 py-3">Price</th>
              <th className="px-4 py-3">Variants</th>
              <th className="px-4 py-3">Stock</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/10">
            {items.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-3 font-medium">{p.name}</td>
                <td className="px-4 py-3 font-mono text-[11px] text-[#777777]">{p.sku}</td>
                <td className="px-4 py-3 tabular-nums">{formatINR(p.salePrice ?? p.basePrice)}</td>
                <td className="px-4 py-3">{p.variantCount}</td>
                <td className="px-4 py-3 tabular-nums">{p.totalStock}</td>
                <td className="px-4 py-3 text-[10px] uppercase tracking-[0.14em]">{p.status}</td>
                <td className="px-4 py-3 text-right space-x-2">
                  <button type="button" onClick={() => toggleStatus(p)} className="border border-black/20 px-2.5 py-1 text-[10px] uppercase hover:border-black">
                    {p.status === 'PUBLISHED' ? 'Unpublish' : 'Publish'}
                  </button>
                  <button type="button" onClick={() => archive(p.id)} className="border border-black/20 px-2.5 py-1 text-[10px] uppercase text-[#777777] hover:text-black">
                    Archive
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
