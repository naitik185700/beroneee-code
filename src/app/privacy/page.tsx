import type { Metadata } from 'next';
import { SiteHeader } from '@/components/shared/SiteHeader';
import { SiteFooter } from '@/components/shared/SiteFooter';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  alternates: { canonical: '/privacy' },
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[#F1EBDD] text-[#171717]">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 py-24 sm:px-8">
        <p className="text-[10px] uppercase tracking-[0.34em] text-[#88745F]">Legal</p>
        <h1 className="font-editorial mt-3 text-5xl font-light">Privacy Policy</h1>
        <p className="mt-6 text-sm leading-[1.9] text-[#524A42]">
          BERONEE collects only the information required to process orders, maintain accounts, and deliver private dispatch updates when requested. We do not sell customer data.
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
