'use client';

import { useEffect, useState } from 'react';
import { AdminShell } from '@/components/admin/AdminShell';
import { useAdminCsrf } from '@/components/admin/useAdminCsrf';

export default function AdminCmsPage() {
  const csrf = useAdminCsrf();
  const [heading, setHeading] = useState('');
  const [description, setDescription] = useState('');
  const [ctaLabel, setCtaLabel] = useState('Discover Collection');
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/admin/cms', { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => {
        const hero = j?.data?.blocks?.find((b: { key: string; data: Record<string, string> }) => b.key === 'home.hero');
        if (hero?.data) {
          setHeading(hero.data.heading ?? '');
          setDescription(hero.data.description ?? '');
          setCtaLabel(hero.data.ctaLabel ?? 'Discover Collection');
        }
      });
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const res = await fetch('/api/admin/cms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf, 'x-publish': 'true' },
      body: JSON.stringify({ key: 'home.hero', status: 'PUBLISHED', data: { heading, description, ctaLabel, ctaHref: '/collections/all' } }),
    });
    if (res.ok) setMsg('Homepage hero updated and published.');
    else setMsg('Unable to update CMS block (check permissions).');
  };

  return (
    <AdminShell title="Content Management (CMS)">
      <form onSubmit={save} className="max-w-2xl space-y-4 border border-black/10 bg-white p-6">
        <p className="text-[10px] uppercase tracking-[0.22em] text-[#777777]">Block: home.hero</p>
        <div>
          <label className="block text-[10px] uppercase tracking-[0.18em] text-[#777777]">Hero Heading</label>
          <input value={heading} onChange={(e) => setHeading(e.target.value)} className="mt-1 w-full border border-black/20 px-3 py-2.5 text-sm" />
        </div>
        <div>
          <label className="block text-[10px] uppercase tracking-[0.18em] text-[#777777]">Hero Description</label>
          <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className="mt-1 w-full border border-black/20 px-3 py-2.5 text-sm" />
        </div>
        <div>
          <label className="block text-[10px] uppercase tracking-[0.18em] text-[#777777]">CTA Label</label>
          <input value={ctaLabel} onChange={(e) => setCtaLabel(e.target.value)} className="mt-1 w-full border border-black/20 px-3 py-2.5 text-sm" />
        </div>
        <button type="submit" className="bg-black px-6 py-3 text-[10px] uppercase tracking-[0.24em] text-white">Save & Publish</button>
        {msg && <p className="text-xs text-[#303030]">{msg}</p>}
      </form>
    </AdminShell>
  );
}
