import type { Metadata } from 'next';
import { SiteHeader } from '@/components/shared/SiteHeader';
import { SiteFooter } from '@/components/shared/SiteFooter';

export const metadata: Metadata = {
  title: 'Contact',
  description: 'Client care and private inquiries for BERONEE.',
  alternates: { canonical: '/contact' },
};

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-[#F1EBDD] text-[#171717]">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 py-24 sm:px-8">
        <p className="text-[10px] uppercase tracking-[0.34em] text-[#88745F]">Client Care</p>
        <h1 className="font-editorial mt-3 text-5xl font-light">Contact</h1>
        <p className="mt-6 text-sm leading-[1.9] text-[#524A42]">
          For private inquiries regarding active editions, archival pieces, sizing guidance, or existing orders, please reach our client care desk or track your order using your order number.
        </p>
        <div className="mt-10 border-t border-[#88745F]/25 pt-8 text-xs leading-relaxed text-[#524A42]">
          <p className="uppercase tracking-[0.24em] text-[#171717]">BERONEE Client Services</p>
          <p className="mt-2">Email configuration will be updated prior to public launch.</p>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
