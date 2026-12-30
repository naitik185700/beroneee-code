'use client';

import { useState } from 'react';
import { SiteHeader } from '@/components/shared/SiteHeader';
import { SiteFooter } from '@/components/shared/SiteFooter';
import { formatINR } from '@/lib/format';

interface TrackedOrder {
  orderNumber: string;
  status: string;
  paymentStatus: string;
  grandTotal: string;
  history: { id: string; toStatus: string; note: string | null; createdAt: string }[];
  shipments: { provider: string; trackingNumber: string | null; status: string }[];
}

export default function TrackOrderPage() {
  const [orderNumber, setOrderNumber] = useState('');
  const [email, setEmail] = useState('');
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setOrder(null);
    const res = await fetch(`/api/orders?orderNumber=${encodeURIComponent(orderNumber.trim())}&email=${encodeURIComponent(email.trim())}`);
    const json = await res.json();
    if (!res.ok || !json?.success) {
      setError(json?.error?.message ?? 'Order not found');
      return;
    }
    setOrder(json.data);
  };

  return (
    <div className="min-h-screen bg-white text-black">
      <SiteHeader />
      <main className="mx-auto max-w-xl px-4 py-16 sm:px-8">
        <p className="text-[10px] uppercase tracking-[0.28em] text-[#777777]">Order Tracking</p>
        <h1 className="font-editorial mt-2 text-4xl font-light sm:text-5xl">Follow Your Piece</h1>
        <form onSubmit={handleTrack} className="mt-8 space-y-4">
          <input required placeholder="Order number (e.g. BN-...)" value={orderNumber} onChange={(e) => setOrderNumber(e.target.value)} className="w-full border border-black/20 px-3.5 py-3 text-xs focus:border-black focus:outline-none" />
          <input required type="email" placeholder="Email used at checkout" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full border border-black/20 px-3.5 py-3 text-xs focus:border-black focus:outline-none" />
          <button type="submit" className="w-full bg-black py-3.5 text-[10px] uppercase tracking-[0.26em] text-white">
            Track Order
          </button>
        </form>
        {error && <p className="mt-4 text-xs text-black underline">{error}</p>}

        {order && (
          <div className="mt-10 border border-black/15 p-6">
            <div className="flex items-center justify-between border-b border-black/10 pb-4">
              <div>
                <p className="font-mono text-sm text-black">{order.orderNumber}</p>
                <p className="text-[11px] text-[#777777]">{formatINR(order.grandTotal)} · {order.paymentStatus}</p>
              </div>
              <span className="bg-black px-3 py-1 text-[10px] uppercase tracking-[0.2em] text-white">{order.status}</span>
            </div>
            {order.shipments.length > 0 && (
              <div className="mt-4 text-xs text-[#303030]">
                Courier: <strong>{order.shipments[0]!.provider}</strong> · Tracking: <span className="font-mono">{order.shipments[0]!.trackingNumber ?? 'Pending'}</span>
              </div>
            )}
            <ol className="mt-6 space-y-3 border-l border-black/20 pl-4 text-xs">
              {order.history.map((h) => (
                <li key={h.id}>
                  <p className="font-medium uppercase tracking-[0.14em] text-black">{h.toStatus}</p>
                  {h.note && <p className="text-[#303030]">{h.note}</p>}
                  <p className="text-[10px] text-[#777777]">{new Date(h.createdAt).toLocaleString('en-IN')}</p>
                </li>
              ))}
            </ol>
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
