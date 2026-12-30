import type { Metadata } from 'next';
import { SiteHeader } from '@/components/shared/SiteHeader';
import { SiteFooter } from '@/components/shared/SiteFooter';

export const metadata: Metadata = {
  title: 'Shipping & Returns',
  description: 'Delivery standards and limited-edition return policy at BERONEE.',
  alternates: { canonical: '/shipping-and-returns' },
};

export default function ShippingReturnsPage() {
  return (
    <div className="min-h-screen bg-[#F1EBDD] text-[#171717]">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 py-24 sm:px-8">
        <p className="text-[10px] uppercase tracking-[0.34em] text-[#88745F]">Client Care</p>
        <h1 className="font-editorial mt-3 text-5xl font-light">Shipping &amp; Returns</h1>
        <div className="mt-8 space-y-6 text-sm leading-[1.9] text-[#524A42]">
          <p>Complimentary express shipping is applied to orders above ₹5,000 as configured in the store shipping zone.</p>
          <p>Eligible returns may be requested within 7 days of delivery for unworn garments with original tags and packaging intact.</p>
          <p>Because every BERONEE edition is produced in a finite run, cancelled or returned pieces are not automatically restocked without explicit audited review.</p>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
