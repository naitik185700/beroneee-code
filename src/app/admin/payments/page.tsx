'use client';

import { useEffect, useState } from 'react';
import { AdminShell } from '@/components/admin/AdminShell';
import { formatINR } from '@/lib/format';

interface PaymentRow { id: string; orderNumber: string; customerEmail: string; method: string; status: string; amount: string; refundedAmount: string; gatewayPaymentId: string | null; createdAt: string; }

export default function AdminPaymentsPage() {
  const [rows, setRows] = useState<PaymentRow[]>([]);
  useEffect(() => {
    fetch('/api/admin/payments', { cache: 'no-store' }).then((r) => r.json()).then((j) => { if (j?.success) setRows(j.data); });
  }, []);
  return (
    <AdminShell title="Payments & Transactions">
      <div className="overflow-x-auto border border-black/10 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-black/10 bg-[#f5f5f5] text-[10px] uppercase tracking-[0.18em] text-[#777777]">
            <tr><th className="px-4 py-3">Order</th><th>Customer</th><th>Method</th><th>Status</th><th>Amount</th><th>Gateway Ref</th></tr>
          </thead>
          <tbody className="divide-y divide-black/10">
            {rows.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-[#777777]">No payment records yet.</td></tr>
            ) : rows.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-3 font-mono">{p.orderNumber}</td>
                <td>{p.customerEmail}</td>
                <td className="text-[10px] uppercase">{p.method}</td>
                <td className="text-[10px] uppercase font-medium">{p.status}</td>
                <td className="tabular-nums">{formatINR(p.amount)}</td>
                <td className="font-mono text-[11px] text-[#777777]">{p.gatewayPaymentId ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
