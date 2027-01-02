import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { SiteHeader } from '@/components/shared/SiteHeader';
import { SiteFooter } from '@/components/shared/SiteFooter';

export const metadata: Metadata = {
  title: 'Craftsmanship',
  description: 'Materials, construction discipline, and interactive 3D textile study at BERONEE.',
  alternates: { canonical: '/craftsmanship' },
};

export default function CraftsmanshipPage() {
  return (
    <div className="min-h-screen bg-[#F1EBDD] text-[#171717]">
      <SiteHeader />
      <main className="mx-auto max-w-[1440px] px-4 py-20 sm:px-8 sm:py-28">
        <div className="border-b border-[#88745F]/25 pb-12">
          <p className="text-[10px] uppercase tracking-[0.36em] text-[#88745F]">Craftsmanship</p>
          <h1 className="font-editorial mt-4 max-w-4xl text-5xl font-light leading-[1.04] sm:text-7xl">
            Quiet architecture rendered in cloth and shadow.
          </h1>
        </div>

        <div className="mt-16 grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-center">
          <div className="relative aspect-[16/10] overflow-hidden border border-[#88745F]/30 lg:col-span-7">
            <Image src="/images/collections/handcrafted-essentials.jpg" alt="BERONEE garments hanging in the atelier" fill sizes="(max-width: 1024px) 100vw, 60vw" className="object-cover" />
          </div>
          <div className="space-y-5 text-sm leading-[1.9] text-[#524A42] lg:col-span-5">
            <h2 className="font-editorial text-3xl font-light text-[#171717]">Fabric Before Form</h2>
            <p>
              We begin with tactile cloth studies — examining weight, weave density, light absorption, and natural drape before finalizing a silhouette.
            </p>
            <p>
              Each edition is constructed in limited runs so proportion, finish, and consistency remain faithful to the original design intent.
            </p>
            <Link href="/collections/all" className="editorial-link inline-block pt-2 text-[10px] font-medium uppercase tracking-[0.3em] text-[#171717] hover:text-[#88745F]">
              Shop the Collection →
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
