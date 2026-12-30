'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { SiteHeader } from '@/components/shared/SiteHeader';
import { SiteFooter } from '@/components/shared/SiteFooter';
import { formatINR } from '@/lib/format';

interface MeUser {
  id: string;
  name: string;
  email: string;
  csrfToken: string;
}

interface OrderSummary {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  grandTotal: string;
  createdAt: string;
}

export default function AccountPage() {
  const [user, setUser] = useState<MeUser | null>(null);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [wishlist, setWishlist] = useState<{ productId: string; name: string; slug: string; basePrice: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadAccount = useCallback(async () => {
    setLoading(true);
    const me = await fetch('/api/auth/me').then((r) => r.json()).catch(() => null);
    if (me?.success && me.data) {
      setUser(me.data);
      const [ord, wl] = await Promise.all([
        fetch('/api/orders').then((r) => r.json()),
        fetch('/api/account/wishlist').then((r) => r.json()),
      ]);
      if (ord?.success) setOrders(ord.data);
      if (wl?.success) setWishlist(wl.data);
    } else {
      setUser(null);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then(async (me) => {
        if (!active) return;
        if (me?.success && me.data) {
          setUser(me.data);
          const [ord, wl] = await Promise.all([
            fetch('/api/orders').then((r) => r.json()),
            fetch('/api/account/wishlist').then((r) => r.json()),
          ]);
          if (!active) return;
          if (ord?.success) setOrders(ord.data);
          if (wl?.success) setWishlist(wl.data);
        } else {
          setUser(null);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
    const body = mode === 'login' ? { email, password, scope: 'storefront' } : { name, email, password };
    const res = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const json = await res.json();
    if (!res.ok || !json?.success) {
      setError(json?.error?.message ?? 'Authentication failed');
      return;
    }
    await loadAccount();
  };

  const logout = async () => {
    if (!user) return;
    await fetch('/api/auth/logout', { method: 'POST', headers: { 'x-csrf-token': user.csrfToken } });
    setUser(null);
    setOrders([]);
    setWishlist([]);
  };

  return (
    <div className="min-h-screen bg-white text-black">
      <SiteHeader />
      <main className="mx-auto max-w-[1100px] px-4 py-14 sm:px-8">
        {loading ? (
          <p className="text-xs uppercase tracking-[0.22em] text-[#777777]">Loading account…</p>
        ) : !user ? (
          <div className="mx-auto max-w-md border border-black/15 p-8">
            <h1 className="font-editorial text-4xl font-light">{mode === 'login' ? 'Sign In' : 'Create Account'}</h1>
            <p className="mt-2 text-xs text-[#777777]">Access your orders, saved pieces, and addresses.</p>
            <form onSubmit={handleAuth} className="mt-6 space-y-4">
              {mode === 'register' && (
                <input required placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} className="w-full border border-black/20 px-3.5 py-3 text-xs focus:border-black focus:outline-none" />
              )}
              <input required type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full border border-black/20 px-3.5 py-3 text-xs focus:border-black focus:outline-none" />
              <input required type="password" minLength={mode === 'register' ? 10 : 1} placeholder={mode === 'register' ? 'Password (min 10 characters)' : 'Password'} value={password} onChange={(e) => setPassword(e.target.value)} className="w-full border border-black/20 px-3.5 py-3 text-xs focus:border-black focus:outline-none" />
              {error && <p className="text-xs text-black underline">{error}</p>}
              <button type="submit" className="w-full bg-black py-3.5 text-[10px] uppercase tracking-[0.26em] text-white">
                {mode === 'login' ? 'Sign In' : 'Create Account'}
              </button>
            </form>
            <div className="mt-5 flex justify-between text-[11px] text-[#777777]">
              <button type="button" onClick={() => setMode(mode === 'login' ? 'register' : 'login')} className="hover:text-black">
                {mode === 'login' ? 'Need an account? Register' : 'Already have an account? Sign in'}
              </button>
              <Link href="/orders/track" className="hover:text-black">Track order</Link>
            </div>
          </div>
        ) : (
          <div className="space-y-12">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-black/10 pb-6">
              <div>
                <p className="text-[10px] uppercase tracking-[0.28em] text-[#777777]">Client Account</p>
                <h1 className="font-editorial mt-2 text-4xl font-light">{user.name}</h1>
                <p className="mt-1 text-xs text-[#777777]">{user.email}</p>
              </div>
              <button type="button" onClick={logout} className="border border-black px-5 py-2 text-[10px] uppercase tracking-[0.22em] hover:bg-black hover:text-white">
                Sign Out
              </button>
            </div>

            <section>
              <h2 className="text-[10px] font-medium uppercase tracking-[0.26em] text-black">Order History</h2>
              {orders.length === 0 ? (
                <p className="mt-4 text-xs text-[#777777]">No orders placed yet.</p>
              ) : (
                <div className="mt-4 divide-y divide-black/10 border-y border-black/10">
                  {orders.map((o) => (
                    <div key={o.id} className="flex flex-wrap items-center justify-between gap-4 py-4 text-xs">
                      <div>
                        <p className="font-mono text-black">{o.orderNumber}</p>
                        <p className="text-[11px] text-[#777777]">{new Date(o.createdAt).toLocaleDateString('en-IN')}</p>
                      </div>
                      <span className="border border-black/20 px-2.5 py-1 text-[10px] uppercase tracking-[0.18em]">{o.status}</span>
                      <span className="tabular-nums">{formatINR(o.grandTotal)}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section id="wishlist">
              <h2 className="text-[10px] font-medium uppercase tracking-[0.26em] text-black">Wishlist</h2>
              {wishlist.length === 0 ? (
                <p className="mt-4 text-xs text-[#777777]">No saved pieces yet.</p>
              ) : (
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
                  {wishlist.map((w) => (
                    <Link key={w.productId} href={`/products/${w.slug}`} className="border border-black/10 p-4 hover:border-black">
                      <p className="text-sm text-black">{w.name}</p>
                      <p className="mt-1 text-xs tabular-nums text-[#777777]">{formatINR(w.basePrice)}</p>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
