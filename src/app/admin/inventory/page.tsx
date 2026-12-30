'use client';

import { useCallback, useEffect, useState } from 'react';
import { AdminShell } from '@/components/admin/AdminShell';
import { useAdminCsrf } from '@/components/admin/useAdminCsrf';
import { formatINR } from '@/lib/format';

interface InventoryRow {
  variantId: string;
  productName: string;
  variantSku: string;
  size: string;
  quantity: number;
  reserved: number;
  available: number;
}

interface MovementRow {
  id: string;
  sku: string;
  productName: string;
  previousQty: number;
  newQty: number;
  delta: number;
  reason: string;
  actor: string;
  createdAt: string;
}

export default function AdminInventoryPage() {
  const csrf = useAdminCsrf();
  const [valuation, setValuation] = useState('0');
  const [items, setItems] = useState<InventoryRow[]>([]);
  const [movements, setMovements] = useState<MovementRow[]>([]);
  const [editing, setEditing] = useState<{ variantId: string; qty: string; reason: string } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const j = await fetch('/api/admin/inventory', { cache: 'no-store' }).then((r) => r.json());
    if (j?.success) {
      setValuation(j.data.valuation);
      setItems(j.data.items);
      setMovements(j.data.movements);
    }
  }, []);

  useEffect(() => {
    fetch('/api/admin/inventory', { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => {
        if (j?.success) {
          setValuation(j.data.valuation);
          setItems(j.data.items);
          setMovements(j.data.movements);
        }
      })
      .catch(() => {});
  }, []);

  const saveAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setMsg(null);
    const res = await fetch('/api/admin/inventory', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf },
      body: JSON.stringify({ variantId: editing.variantId, newQuantity: Number(editing.qty), reason: editing.reason }),
    });
    const j = await res.json();
    if (!res.ok || !j?.success) {
      setMsg(j?.error?.message ?? 'Adjustment failed');
      return;
    }
    setEditing(null);
    setMsg('Stock adjusted and recorded in audit trail.');
    await load();
  };

  return (
    <AdminShell title="Inventory">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border border-black/10 bg-white p-5">
        <div>
          <p className="text-[10px] uppercase tracking-[0.22em] text-[#777777]">Total Inventory Valuation</p>
          <p className="mt-1 font-mono text-2xl tabular-nums">{formatINR(valuation)}</p>
        </div>
        <a href="/api/admin/reports?type=inventory&format=csv" className="border border-black px-4 py-2 text-[10px] uppercase tracking-[0.2em] hover:bg-black hover:text-white">
          Export CSV
        </a>
      </div>

      {msg && <p className="mb-4 border border-black/20 bg-white px-4 py-2 text-xs">{msg}</p>}

      {editing && (
        <form onSubmit={saveAdjust} className="mb-6 flex flex-wrap items-center gap-3 border border-black bg-white p-4">
          <input type="number" min={0} required value={editing.qty} onChange={(e) => setEditing({ ...editing, qty: e.target.value })} className="w-28 border border-black/20 px-3 py-2 text-xs" placeholder="New qty" />
          <input required value={editing.reason} onChange={(e) => setEditing({ ...editing, reason: e.target.value })} className="flex-1 border border-black/20 px-3 py-2 text-xs" placeholder="Adjustment reason (required)" />
          <button type="submit" className="bg-black px-4 py-2 text-[10px] uppercase tracking-[0.2em] text-white">Save</button>
          <button type="button" onClick={() => setEditing(null)} className="border border-black/20 px-4 py-2 text-[10px] uppercase">Cancel</button>
        </form>
      )}

      <div className="overflow-x-auto border border-black/10 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-black/10 bg-[#f5f5f5] text-[10px] uppercase tracking-[0.18em] text-[#777777]">
            <tr>
              <th className="px-4 py-3">Product</th>
              <th className="px-4 py-3">SKU</th>
              <th className="px-4 py-3">On Hand</th>
              <th className="px-4 py-3">Reserved</th>
              <th className="px-4 py-3">Available</th>
              <th className="px-4 py-3 text-right">Adjust</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/10">
            {items.map((r) => (
              <tr key={r.variantId}>
                <td className="px-4 py-2.5">{r.productName} ({r.size})</td>
                <td className="px-4 py-2.5 font-mono text-[11px] text-[#777777]">{r.variantSku}</td>
                <td className="px-4 py-2.5 tabular-nums">{r.quantity}</td>
                <td className="px-4 py-2.5 tabular-nums">{r.reserved}</td>
                <td className="px-4 py-2.5 font-medium tabular-nums">{r.available}</td>
                <td className="px-4 py-2.5 text-right">
                  <button
                    type="button"
                    onClick={() => setEditing({ variantId: r.variantId, qty: String(r.quantity), reason: 'Manual count' })}
                    className="border border-black/20 px-2.5 py-1 text-[10px] uppercase hover:border-black"
                  >
                    Adjust
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="mt-8 mb-3 text-[10px] font-medium uppercase tracking-[0.22em]">Stock Movement Ledger</h2>
      <div className="overflow-x-auto border border-black/10 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-black/10 bg-[#f5f5f5] text-[10px] uppercase tracking-[0.18em] text-[#777777]">
            <tr><th className="px-4 py-2.5">SKU</th><th>Before → After</th><th>Reason</th><th>Actor</th><th>Time</th></tr>
          </thead>
          <tbody className="divide-y divide-black/10">
            {movements.map((m) => (
              <tr key={m.id}>
                <td className="px-4 py-2 font-mono text-[11px]">{m.sku}</td>
                <td className="tabular-nums">{m.previousQty} → {m.newQty} ({m.delta >= 0 ? `+${m.delta}` : m.delta})</td>
                <td>{m.reason}</td>
                <td className="text-[#777777]">{m.actor}</td>
                <td className="text-[11px] text-[#777777]">{new Date(m.createdAt).toLocaleString('en-IN')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
