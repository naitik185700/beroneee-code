'use client';

import { useEffect, useState } from 'react';
import { AdminShell } from '@/components/admin/AdminShell';
import { useAdminCsrf } from '@/components/admin/useAdminCsrf';

export default function AdminSettingsPage() {
  const csrf = useAdminCsrf();
  const [codEnabled, setCodEnabled] = useState(true);
  const [integrations, setIntegrations] = useState<{ razorpay: boolean; objectStorage: boolean; emailProvider: boolean }>({
    razorpay: false,
    objectStorage: false,
    emailProvider: false,
  });
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/admin/settings', { cache: 'no-store' }).then((r) => r.json()).then((j) => {
      if (j?.success) {
        setCodEnabled(Boolean(j.data.settings['store.codEnabled']));
        setIntegrations(j.data.integrations);
      }
    });
  }, []);

  const toggleCod = async () => {
    const next = !codEnabled;
    const res = await fetch('/api/admin/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf },
      body: JSON.stringify({ key: 'store.codEnabled', value: next }),
    });
    if (res.ok) {
      setCodEnabled(next);
      setMsg(`COD is now ${next ? 'enabled' : 'disabled'}.`);
    }
  };

  return (
    <AdminShell title="System Settings">
      <div className="grid max-w-3xl grid-cols-1 gap-6">
        <div className="border border-black/10 bg-white p-6">
          <h2 className="text-[10px] font-medium uppercase tracking-[0.22em]">Store Checkout</h2>
          <div className="mt-4 flex items-center justify-between text-xs">
            <span>Cash on Delivery (COD)</span>
            <button type="button" onClick={toggleCod} className={`border px-4 py-1.5 text-[10px] uppercase tracking-[0.18em] ${codEnabled ? 'border-black bg-black text-white' : 'border-black/20'}`}>
              {codEnabled ? 'Enabled' : 'Disabled'}
            </button>
          </div>
          {msg && <p className="mt-3 text-xs text-[#303030]">{msg}</p>}
        </div>

        <div className="border border-black/10 bg-white p-6">
          <h2 className="text-[10px] font-medium uppercase tracking-[0.22em]">External Integrations (Env Variables)</h2>
          <ul className="mt-4 divide-y divide-black/10 text-xs">
            {[
              ['Razorpay Payments', integrations.razorpay, 'RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET'],
              ['Cloud Object Storage (S3 / R2)', integrations.objectStorage, 'S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY'],
              ['Transactional Email', integrations.emailProvider, 'EMAIL_PROVIDER_API_KEY, EMAIL_FROM'],
            ].map(([name, live, vars]) => (
              <li key={name as string} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <p className="font-medium text-black">{name as string}</p>
                  <p className="font-mono text-[10px] text-[#777777]">{vars as string}</p>
                </div>
                <span className={`px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] ${live ? 'bg-black text-white' : 'border border-black/20 text-[#777777]'}`}>
                  {live ? 'Configured' : 'Not Configured'}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </AdminShell>
  );
}
