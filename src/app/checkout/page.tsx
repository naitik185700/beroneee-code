'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { SiteHeader } from '@/components/shared/SiteHeader';
import { SiteFooter } from '@/components/shared/SiteFooter';
import { useCart } from '@/components/shared/CartProvider';
import { formatINR } from '@/lib/format';

export default function CheckoutPage() {
  const { cart, refresh } = useCart();
  const [options, setOptions] = useState<{ razorpayConfigured: boolean; codEnabled: boolean }>({
    razorpayConfigured: false,
    codEnabled: true,
  });
  const [paymentMethod, setPaymentMethod] = useState<'COD' | 'RAZORPAY'>('COD');
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    line1: '',
    line2: '',
    city: '',
    state: '',
    pincode: '',
    country: 'India',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<{ orderNumber: string; grandTotal: string; status: string } | null>(null);

  useEffect(() => {
    fetch('/api/checkout')
      .then((r) => r.json())
      .then((j) => {
        if (j?.success && j.data) {
          setOptions(j.data);
          setPaymentMethod(j.data.codEnabled ? 'COD' : 'RAZORPAY');
        }
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const idempotencyKey = `ck-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idempotencyKey,
          paymentMethod,
          couponCode: cart.couponCode,
          items: cart.items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
          customer: { fullName: form.fullName, email: form.email, phone: form.phone },
          address: {
            line1: form.line1,
            line2: form.line2 || null,
            city: form.city,
            state: form.state,
            pincode: form.pincode,
            country: form.country,
          },
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error?.message ?? 'Unable to place order');
        return;
      }
      setConfirmation({
        orderNumber: json.data.orderNumber,
        grandTotal: json.data.grandTotal,
        status: json.data.status,
      });
      await refresh();
    } catch {
      setError('Network error while placing order');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmation) {
    return (
      <div className="min-h-screen bg-white text-black">
        <SiteHeader />
        <main className="mx-auto max-w-xl px-4 py-24 text-center sm:px-8">
          <p className="text-[10px] uppercase tracking-[0.3em] text-[#777777]">Order Received</p>
          <h1 className="font-editorial mt-3 text-4xl font-light sm:text-5xl">Thank you.</h1>
          <p className="mt-4 text-sm text-[#303030]">
            Your order <strong className="font-mono text-black">{confirmation.orderNumber}</strong> is{' '}
            <span className="uppercase">{confirmation.status}</span>.
          </p>
          <p className="mt-2 text-sm tabular-nums text-[#777777]">Total: {formatINR(confirmation.grandTotal)}</p>
          <div className="mt-8 flex justify-center gap-4">
            <Link href="/orders/track" className="bg-black px-7 py-3 text-[10px] uppercase tracking-[0.24em] text-white">
              Track Order
            </Link>
            <Link href="/collections/all" className="border border-black px-7 py-3 text-[10px] uppercase tracking-[0.24em] text-black">
              Continue Shopping
            </Link>
          </div>
        </main>
        <SiteFooter />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white text-black">
      <SiteHeader />
      <main className="mx-auto max-w-[1280px] px-4 py-14 sm:px-8">
        <h1 className="font-editorial text-4xl font-light sm:text-5xl">Checkout</h1>

        {cart.items.length === 0 ? (
          <div className="mt-12 border border-black/10 p-12 text-center">
            <p className="text-sm text-[#303030]">Your bag is empty.</p>
            <Link href="/collections/all" className="mt-4 inline-block underline">Browse pieces</Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-10 grid grid-cols-1 gap-12 lg:grid-cols-12">
            <div className="space-y-8 lg:col-span-7">
              <section>
                <h2 className="text-[10px] font-medium uppercase tracking-[0.26em] text-black">Contact Details</h2>
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <input required placeholder="Full name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="border border-black/20 px-3.5 py-3 text-xs focus:border-black focus:outline-none sm:col-span-2" />
                  <input required type="email" placeholder="Email address" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="border border-black/20 px-3.5 py-3 text-xs focus:border-black focus:outline-none" />
                  <input required placeholder="Mobile number" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="border border-black/20 px-3.5 py-3 text-xs focus:border-black focus:outline-none" />
                </div>
              </section>

              <section>
                <h2 className="text-[10px] font-medium uppercase tracking-[0.26em] text-black">Shipping Address</h2>
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <input required placeholder="Street address" value={form.line1} onChange={(e) => setForm({ ...form, line1: e.target.value })} className="border border-black/20 px-3.5 py-3 text-xs focus:border-black focus:outline-none sm:col-span-2" />
                  <input placeholder="Apartment / Landmark (optional)" value={form.line2} onChange={(e) => setForm({ ...form, line2: e.target.value })} className="border border-black/20 px-3.5 py-3 text-xs focus:border-black focus:outline-none sm:col-span-2" />
                  <input required placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="border border-black/20 px-3.5 py-3 text-xs focus:border-black focus:outline-none" />
                  <input required placeholder="State" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="border border-black/20 px-3.5 py-3 text-xs focus:border-black focus:outline-none" />
                  <input required placeholder="PIN code" value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value })} className="border border-black/20 px-3.5 py-3 text-xs focus:border-black focus:outline-none" />
                  <input required placeholder="Country" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} className="border border-black/20 px-3.5 py-3 text-xs focus:border-black focus:outline-none" />
                </div>
              </section>

              <section>
                <h2 className="text-[10px] font-medium uppercase tracking-[0.26em] text-black">Payment Method</h2>
                <div className="mt-4 space-y-3">
                  <label className={`flex cursor-pointer items-center justify-between border p-4 text-xs ${paymentMethod === 'COD' ? 'border-black bg-[#f5f5f5]' : 'border-black/15'}`}>
                    <span className="flex items-center gap-3">
                      <input type="radio" name="pm" checked={paymentMethod === 'COD'} disabled={!options.codEnabled} onChange={() => setPaymentMethod('COD')} />
                      <span>Cash on Delivery (COD)</span>
                    </span>
                    <span className="text-[10px] uppercase tracking-[0.2em] text-[#777777]">{options.codEnabled ? 'Available' : 'Disabled'}</span>
                  </label>

                  <label className={`flex cursor-pointer items-center justify-between border p-4 text-xs ${paymentMethod === 'RAZORPAY' ? 'border-black bg-[#f5f5f5]' : 'border-black/15'} ${!options.razorpayConfigured ? 'opacity-60' : ''}`}>
                    <span className="flex items-center gap-3">
                      <input type="radio" name="pm" checked={paymentMethod === 'RAZORPAY'} disabled={!options.razorpayConfigured} onChange={() => setPaymentMethod('RAZORPAY')} />
                      <span>Razorpay (UPI / Cards / Net Banking)</span>
                    </span>
                    <span className="text-[10px] uppercase tracking-[0.2em] text-[#777777]">
                      {options.razorpayConfigured ? 'Live' : 'Requires API Keys'}
                    </span>
                  </label>
                </div>
              </section>

              {error && <p className="border border-black bg-[#f5f5f5] px-4 py-3 text-xs text-black">{error}</p>}
            </div>

            <aside className="border border-black/15 bg-[#f5f5f5] p-6 lg:col-span-5 lg:self-start">
              <h2 className="text-[10px] font-medium uppercase tracking-[0.26em] text-black">Order Summary</h2>
              <ul className="mt-4 divide-y divide-black/10 text-xs">
                {cart.items.map((item) => (
                  <li key={item.itemId} className="flex justify-between py-2.5">
                    <span>{item.name} ({item.size}) × {item.quantity}</span>
                    <span className="tabular-nums">{formatINR(item.lineTotal)}</span>
                  </li>
                ))}
              </ul>
              <dl className="mt-4 space-y-2 border-t border-black/10 pt-4 text-xs">
                <div className="flex justify-between"><dt className="text-[#777777]">Subtotal</dt><dd className="tabular-nums">{formatINR(cart.subtotal)}</dd></div>
                {Number(cart.discountTotal) > 0 && <div className="flex justify-between"><dt className="text-[#777777]">Discount</dt><dd className="tabular-nums">−{formatINR(cart.discountTotal)}</dd></div>}
                <div className="flex justify-between"><dt className="text-[#777777]">Shipping</dt><dd className="tabular-nums">{Number(cart.shippingTotal) === 0 ? 'Complimentary' : formatINR(cart.shippingTotal)}</dd></div>
                <div className="flex justify-between"><dt className="text-[#777777]">Included Tax</dt><dd className="tabular-nums">{formatINR(cart.taxTotal)}</dd></div>
                <div className="flex justify-between border-t border-black/15 pt-3 text-sm font-medium text-black"><dt>Total</dt><dd className="tabular-nums">{formatINR(cart.grandTotal)}</dd></div>
              </dl>
              <button
                type="submit"
                disabled={submitting}
                className="mt-6 w-full bg-black py-3.5 text-[10px] uppercase tracking-[0.26em] text-white transition-colors hover:bg-[#303030] disabled:bg-[#bdbdbd]"
              >
                {submitting ? 'Placing Order…' : `Place Order · ${formatINR(cart.grandTotal)}`}
              </button>
            </aside>
          </form>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
