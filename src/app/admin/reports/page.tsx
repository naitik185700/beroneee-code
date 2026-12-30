'use client';

import { AdminShell } from '@/components/admin/AdminShell';

export default function AdminReportsPage() {
  return (
    <AdminShell title="Reports & Exports">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[
          { title: 'Orders Report', desc: 'Complete orders ledger with discounts, taxes, and payment statuses.', href: '/api/admin/reports?type=orders&format=csv' },
          { title: 'Inventory Valuation', desc: 'On-hand, reserved, and available stock per variant with INR value.', href: '/api/admin/reports?type=inventory&format=csv' },
        ].map((r) => (
          <div key={r.title} className="border border-black/10 bg-white p-6">
            <h2 className="text-sm font-medium text-black">{r.title}</h2>
            <p className="mt-2 text-xs text-[#777777]">{r.desc}</p>
            <a href={r.href} className="mt-5 inline-block bg-black px-5 py-2.5 text-[10px] uppercase tracking-[0.22em] text-white">
              Download CSV
            </a>
          </div>
        ))}
      </div>
    </AdminShell>
  );
}
