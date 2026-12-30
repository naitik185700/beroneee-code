import type { Metadata } from 'next';
import { SiteHeader } from '@/components/shared/SiteHeader';
import { SiteFooter } from '@/components/shared/SiteFooter';

export const metadata: Metadata = {
  title: 'Terms & Conditions',
  alternates: { canonical: '/terms' },
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[#F1EBDD] text-[#171717]">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 py-24 sm:px-8">
        <p className="text-[10px] uppercase tracking-[0.34em] text-[#88745F]">Legal</p>
        <h1 className="font-editorial mt-3 text-5xl font-light">Terms &amp; Conditions</h1>
        <p className="mt-6 text-sm leading-[1.9] text-[#524A42]">
          All prices, taxes, availability, and edition quantities are verified server-side at checkout. Once a limited edition sells out, it is permanently closed and archived.
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
