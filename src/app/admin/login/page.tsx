'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, scope: 'admin' }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error?.message ?? 'Invalid credentials');
        return;
      }
      router.push('/admin/dashboard');
      router.refresh();
    } catch {
      setError('Network error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f5f5f5] px-4 text-black">
      <div className="w-full max-w-sm border border-black/15 bg-white p-8">
        <div className="flex items-center gap-3">
          <div className="relative h-9 w-12">
            <Image src="/images/beronee-logo-dark.png" alt="BERONEE" fill sizes="48px" className="object-contain object-left" />
          </div>
          <div>
            <p className="text-[11px] font-medium tracking-[0.32em]">BERONEE</p>
            <p className="text-[9px] uppercase tracking-[0.22em] text-[#777777]">Staff Operations</p>
          </div>
        </div>

        <h1 className="font-editorial mt-6 text-3xl font-light">Admin Sign In</h1>
        <form onSubmit={submit} className="mt-6 space-y-4">
          <input
            required
            type="email"
            placeholder="Staff email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full border border-black/20 px-3.5 py-2.5 text-xs focus:border-black focus:outline-none"
          />
          <input
            required
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full border border-black/20 px-3.5 py-2.5 text-xs focus:border-black focus:outline-none"
          />
          {error && <p className="text-xs text-black underline">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-black py-3 text-[10px] uppercase tracking-[0.26em] text-white transition-colors hover:bg-[#303030]"
          >
            {loading ? 'Signing in…' : 'Enter Dashboard'}
          </button>
        </form>
        <p className="mt-6 text-[10px] leading-relaxed text-[#777777]">
          Protected by Argon2id password hashing, scoped HTTP-only sessions, CSRF tokens, and server-side RBAC.
        </p>
      </div>
    </div>
  );
}
