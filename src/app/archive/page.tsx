import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { prisma } from '@/lib/prisma';
import { SiteHeader } from '@/components/shared/SiteHeader';
import { SiteFooter } from '@/components/shared/SiteFooter';
import { JsonLd } from '@/components/seo/JsonLd';
import { ArchivalBanner } from '@/components/edition/ArchivalBanner';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Permanent Edition Archive',
  description:
    'Explore sold-out, closed, and archived BERONEE editions. Preserved permanently — never restocked, never repeated.',
  alternates: { canonical: '/archive' },
  openGraph: {
    title: 'Permanent Edition Archive | BERONEE',
    description: 'Closed and sold-out BERONEE editions preserved permanently.',
    type: 'website',
  },
};

export default async function ArchivePage() {
  const [archivedEditions, archivedProducts] = await Promise.all([
    prisma.edition
      .findMany({
        where: { lifecycleStatus: { in: ['SOLD_OUT', 'CLOSED', 'ARCHIVED'] } },
        orderBy: [{ archivedAt: 'desc' }, { closedAt: 'desc' }, { updatedAt: 'desc' }],
        include: {
          product: {
            include: { images: { orderBy: { sortOrder: 'asc' }, take: 1 } },
          },
        },
      })
      .catch(() => []),
    prisma.product
      .findMany({
        where: {
          status: 'ARCHIVED',
          deletedAt: null,
          edition: { is: null },
        },
        include: { images: { orderBy: { sortOrder: 'asc' }, take: 1 } },
        orderBy: { updatedAt: 'desc' },
      })
      .catch(() => []),
  ]);

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

  return (
    <div className="min-h-screen bg-[#F1EBDD] text-[#171717]">
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: siteUrl },
            { '@type': 'ListItem', position: 2, name: 'Archive', item: `${siteUrl}/archive` },
          ],
        }}
      />
      <SiteHeader />

      <main className="mx-auto max-w-[1440px] px-4 py-16 sm:px-8 sm:py-24">
        <div className="border-b border-[#88745F]/25 pb-10">
          <p className="text-[10px] uppercase tracking-[0.34em] text-[#88745F]">BERONEE Archive</p>
          <h1 className="font-editorial mt-3 text-5xl font-light sm:text-7xl">
            Permanent Edition Archive
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-[1.85] text-[#524A42]">
            Every BERONEE edition is produced in a fixed quantity. When it sells out or closes, it enters this archive permanently — its photographs, identity, and story preserved forever without automatic restocking.
          </p>
        </div>

        <div className="mt-8">
          <ArchivalBanner
            title="Closed Permanently"
            message="Archived editions cannot be purchased or reopened. Select any piece below to view its original edition record and campaign imagery."
          />
        </div>

        {archivedEditions.length === 0 && archivedProducts.length === 0 ? (
          <div className="mt-14 border border-[#88745F]/25 bg-[#FAF7F0] px-6 py-20 text-center">
            <p className="font-editorial text-3xl font-light text-[#171717]">
              No closed editions yet.
            </p>
            <p className="mt-2 text-xs text-[#88745F]">
              Sold-out and closed limited editions will appear here permanently.
            </p>
            <Link
              href="/collections/all"
              className="editorial-link mt-6 inline-block text-[10px] uppercase tracking-[0.26em] text-[#171717]"
            >
              Explore Active Editions →
            </Link>
          </div>
        ) : (
          <div className="mt-14 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {archivedEditions.map((ed) => (
              <Link key={ed.id} href={`/products/${ed.product.slug}`} className="group flex flex-col">
                <div className="relative aspect-[3/4] w-full overflow-hidden border border-[#88745F]/25 bg-[#171717]">
                  {ed.product.images[0]?.url ? (
                    <Image
                      src={ed.product.images[0].url}
                      alt={ed.product.images[0].alt ?? ed.editionName}
                      fill
                      sizes="(max-width: 768px) 100vw, 33vw"
                      className="object-cover opacity-80 grayscale-[30%] transition-transform duration-700 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-[10px] uppercase tracking-[0.26em] text-[#B6A58B]">
                      BERONEE
                    </div>
                  )}
                  <span className="absolute left-3 top-3 bg-[#171717] px-2.5 py-1 text-[9px] uppercase tracking-[0.24em] text-[#B6A58B]">
                    {ed.lifecycleStatus.replace('_', ' ')}
                  </span>
                </div>
                <div className="mt-4">
                  <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#88745F]">
                    {ed.editionCode} · {ed.soldQuantity}/{ed.totalQuantity} Issued
                  </p>
                  <h2 className="font-editorial mt-1 text-2xl font-light text-[#171717] group-hover:text-[#88745F]">
                    {ed.editionName}
                  </h2>
                </div>
              </Link>
            ))}

            {archivedProducts.map((p) => (
              <Link key={p.id} href={`/products/${p.slug}`} className="group flex flex-col">
                <div className="relative aspect-[3/4] w-full overflow-hidden border border-[#88745F]/25 bg-[#171717]">
                  {p.images[0]?.url ? (
                    <Image
                      src={p.images[0].url}
                      alt={p.images[0].alt ?? p.name}
                      fill
                      sizes="(max-width: 768px) 100vw, 33vw"
                      className="object-cover opacity-80 grayscale-[30%] transition-transform duration-700 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-[10px] uppercase tracking-[0.26em] text-[#B6A58B]">
                      BERONEE
                    </div>
                  )}
                  <span className="absolute left-3 top-3 bg-[#171717] px-2.5 py-1 text-[9px] uppercase tracking-[0.24em] text-[#B6A58B]">
                    Archived
                  </span>
                </div>
                <div className="mt-4">
                  <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#88745F]">
                    SKU {p.sku}
                  </p>
                  <h2 className="font-editorial mt-1 text-2xl font-light text-[#171717] group-hover:text-[#88745F]">
                    {p.name}
                  </h2>
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
