'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  roles: string[];
  permissions: string[];
  csrfToken: string;
}

const NAV_ITEMS = [
  ['Dashboard', '/admin/dashboard', 'dashboard.read'],
  ['Products', '/admin/products', 'products.read'],
  ['Categories', '/admin/categories', 'categories.manage'],
  ['Collections', '/admin/collections', 'collections.manage'],
  ['Inventory', '/admin/inventory', 'inventory.read'],
  ['Orders', '/admin/orders', 'orders.read'],
  ['Customers', '/admin/customers', 'customers.read'],
  ['Payments', '/admin/payments', 'payments.read'],
  ['Returns', '/admin/returns', 'returns.read'],
  ['Marketing', '/admin/marketing', 'coupons.manage'],
  ['Reviews', '/admin/reviews', 'reviews.moderate'],
  ['CMS', '/admin/cms', 'cms.read'],
  ['Reports', '/admin/reports', 'reports.read'],
  ['Admin Users', '/admin/users', 'users.manage'],
  ['Settings', '/admin/settings', 'settings.manage'],
] as const;

export function AdminShell({ title, children }: { title: string; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    fetch('/api/auth/me?scope=admin', { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => {
        if (j?.success && j.data) {
          setUser(j.data);
        } else {
          router.replace('/admin/login');
        }
      })
      .catch(() => router.replace('/admin/login'))
      .finally(() => setLoading(false));
  }, [router]);

  const logout = async () => {
    if (!user) return;
    await fetch('/api/auth/logout?scope=admin', {
      method: 'POST',
      headers: { 'x-csrf-token': user.csrfToken },
    });
    router.replace('/admin/login');
  };

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f5f5f5] text-[10px] uppercase tracking-[0.26em] text-[#777777]">
        Verifying staff session…
      </div>
    );
  }

  const allowedNav = NAV_ITEMS.filter(([, , perm]) => user.permissions.includes(perm));

  return (
    <div className="flex min-h-screen bg-[#f5f5f5] text-black">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-60 border-r border-white/10 bg-black text-white transition-transform lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center gap-2.5 border-b border-white/10 px-5">
          <div className="relative h-7 w-10">
            <Image src="/images/beronee-logo-light.png" alt="BERONEE" fill sizes="40px" className="object-contain object-left" />
          </div>
          <span className="text-[11px] font-medium tracking-[0.3em]">ADMIN</span>
        </div>

        <nav className="max-h-[calc(100vh-8rem)] overflow-y-auto px-3 py-4">
          {allowedNav.map(([label, href]) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setMobileOpen(false)}
                className={`mb-0.5 block px-3 py-2 text-[11px] uppercase tracking-[0.18em] transition-colors ${
                  active ? 'bg-white text-black font-medium' : 'text-[#bdbdbd] hover:bg-white/10 hover:text-white'
                }`}
              >
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="absolute inset-x-0 bottom-0 border-t border-white/10 px-5 py-3 text-[10px] text-[#777777]">
          <Link href="/" className="hover:text-white">View Storefront ↗</Link>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-black/10 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setMobileOpen((v) => !v)} className="text-[10px] uppercase tracking-[0.2em] lg:hidden">
              Menu
            </button>
            <div>
              <p className="text-[9px] uppercase tracking-[0.22em] text-[#777777]">BERONEE Operations</p>
              <h1 className="text-sm font-medium tracking-[0.04em] text-black">{title}</h1>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden text-right sm:block">
              <p className="text-xs font-medium text-black">{user.name}</p>
              <p className="text-[10px] uppercase tracking-[0.14em] text-[#777777]">{user.roles[0] ?? 'STAFF'}</p>
            </div>
            <button
              type="button"
              onClick={logout}
              className="border border-black/20 px-3 py-1.5 text-[10px] uppercase tracking-[0.2em] text-black hover:bg-black hover:text-white"
            >
              Sign Out
            </button>
          </div>
        </header>

        <main className="min-w-0 flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
