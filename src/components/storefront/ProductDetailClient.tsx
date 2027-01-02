'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useCart } from '@/components/shared/CartProvider';
import { formatINR } from '@/lib/format';
import { EditionBadge } from '@/components/edition/EditionBadge';
import { ArchivalBanner } from '@/components/edition/ArchivalBanner';
import { ProductCard } from '@/components/storefront/ProductCard';

export interface ProductDetailDTO {
  id: string;
  name: string;
  slug: string;
  sku: string;
  description: string;
  shortDescription: string | null;
  basePrice: string;
  salePrice: string | null;
  fabricComposition: string | null;
  careInstructions: string | null;
  sizeGuide: string | null;
  craftsmanship: string | null;
  isLimited?: boolean;
  isSoldOut?: boolean;
  status?: string;
  editionIdentifier?: string | null;
  originalEditionQuantity?: number | null;
  soldQuantity?: number;
  editionLifecycleStatus?: string | null;
  collectionSlug?: string | null;
  collectionName?: string | null;
  images: { id: string; url: string; alt: string | null }[];
  variants: { id: string; sku: string; size: string; color: string | null; priceOverride: string | null; available: number }[];
  reviews: { id: string; rating: number; title: string | null; body: string | null; author: string; verifiedPurchase: boolean; createdAt: string }[];
  related: { id: string; name: string; slug: string; basePrice: string; salePrice: string | null; image: string | null; isLimited?: boolean; isSoldOut?: boolean }[];
}

export function ProductDetailClient({ product }: { product: ProductDetailDTO }) {
  const { addItem, loading, error } = useCart();
  const [activeImg, setActiveImg] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [selectedId, setSelectedId] = useState<string>(
    product.variants.find((v) => v.available > 0)?.id ?? product.variants[0]?.id ?? '',
  );
  const [qty, setQty] = useState(1);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [wishMsg, setWishMsg] = useState<string | null>(null);

  const selected = product.variants.find((v) => v.id === selectedId);
  const totalAvailable = product.variants.reduce((s, v) => s + v.available, 0);
  const permanentlySoldOut = Boolean(
    product.isSoldOut || product.status === 'ARCHIVED' || totalAvailable <= 0,
  );
  const price = selected?.priceOverride ?? product.salePrice ?? product.basePrice;
  const hasDiscount = Boolean(
    product.salePrice && !selected?.priceOverride && Number(product.salePrice) < Number(product.basePrice),
  );
  const currentImage = product.images[activeImg]?.url ?? '/images/collections/signature-hero.jpg';

  const handleAdd = async () => {
    if (!selected || permanentlySoldOut) return;
    setFeedback(null);
    const ok = await addItem(selected.id, qty);
    if (ok) setFeedback('Added to your bag.');
  };

  const handleWishlist = async () => {
    setWishMsg(null);
    const me = await fetch('/api/auth/me').then((r) => r.json());
    if (!me?.data?.csrfToken) {
      setWishMsg('Sign in on the Account page to save items.');
      return;
    }
    const res = await fetch('/api/account/wishlist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-csrf-token': me.data.csrfToken },
      body: JSON.stringify({ productId: product.id }),
    });
    const json = await res.json();
    if (json?.success) setWishMsg(json.data.saved ? 'Saved to wishlist.' : 'Removed from wishlist.');
  };

  return (
    <main className="mx-auto max-w-[1440px] px-4 py-12 sm:px-8 sm:py-16">
      <div className="mb-8 text-[10px] uppercase tracking-[0.26em] text-[#88745F]">
        <Link href="/collections" className="hover:text-[#171717]">Collections</Link>
        {product.collectionSlug && product.collectionName && (
          <>
            <span className="mx-2">/</span>
            <Link href={`/collections/${product.collectionSlug}`} className="hover:text-[#171717]">
              {product.collectionName}
            </Link>
          </>
        )}
        <span className="mx-2">/</span>
        <span className="text-[#171717]">{product.name}</span>
      </div>

      <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
        {/* Oversized Editorial Gallery */}
        <div className="lg:col-span-7">
          <button
            type="button"
            onClick={() => setZoomed((z) => !z)}
            aria-label={zoomed ? 'Reset image zoom' : 'Zoom in on garment photo'}
            className={`relative block aspect-[4/5] w-full overflow-hidden border border-[#88745F]/25 bg-[#E6DDD0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#171717] ${
              zoomed ? 'cursor-zoom-out' : 'cursor-zoom-in'
            }`}
          >
            <Image
              src={currentImage}
              alt={product.images[activeImg]?.alt ?? product.name}
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 58vw"
              className={`object-cover transition-transform duration-700 ease-out ${
                zoomed ? 'scale-125' : 'scale-100 hover:scale-[1.03]'
              } ${permanentlySoldOut ? 'opacity-80 grayscale-[30%]' : ''}`}
            />
          </button>

          {product.images.length > 1 && (
            <div className="mt-4 flex gap-3 overflow-x-auto pb-1">
              {product.images.map((img, i) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setActiveImg(i)}
                  aria-label={`View image ${i + 1}`}
                  className={`relative h-24 w-20 shrink-0 overflow-hidden border transition-colors ${
                    activeImg === i ? 'border-[#171717]' : 'border-[#88745F]/25 hover:border-[#88745F]'
                  }`}
                >
                  <Image src={img.url} alt={img.alt ?? product.name} fill sizes="80px" className="object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Minimal Luxury Details & Purchase Controls */}
        <div className="lg:col-span-5">
          <div className="lg:sticky lg:top-24">
            <p className="font-mono text-[10px] uppercase tracking-[0.26em] text-[#88745F]">
              SKU {selected?.sku ?? product.sku}
            </p>

            <h1 className="font-editorial mt-3 text-4xl font-light leading-[1.06] text-[#171717] sm:text-5xl">
              {product.name}
            </h1>

            <div className="mt-4">
              <EditionBadge
                editionIdentifier={product.editionIdentifier}
                originalEditionQuantity={product.originalEditionQuantity}
                available={selected?.available ?? totalAvailable}
                isSoldOut={permanentlySoldOut}
                isLimited={product.isLimited}
              />
            </div>

            <div className="mt-6 flex items-baseline gap-3 border-b border-[#88745F]/25 pb-6">
              <span className="text-xl tabular-nums text-[#171717]">
                {permanentlySoldOut ? 'Archived Edition' : formatINR(price)}
              </span>
              {!permanentlySoldOut && hasDiscount && (
                <span className="text-sm text-[#88745F] line-through">{formatINR(product.basePrice)}</span>
              )}
              {!permanentlySoldOut && (
                <span className="text-[10px] uppercase tracking-[0.22em] text-[#88745F]">
                  Inclusive of taxes
                </span>
              )}
            </div>

            <p className="mt-6 text-sm leading-[1.85] text-[#524A42]">{product.description}</p>

            {permanentlySoldOut ? (
              <div className="mt-8">
                <ArchivalBanner
                  title="Sold Out — Permanent Archive"
                  originalQuantity={product.originalEditionQuantity}
                  message="This edition will never return. Original photographs, edition details, and its collection narrative remain preserved in the BERONEE archive."
                />
                {product.collectionSlug && (
                  <Link
                    href={`/collections/${product.collectionSlug}`}
                    className="editorial-link mt-6 text-[10px] font-medium uppercase tracking-[0.28em] text-[#171717] hover:text-[#88745F]"
                  >
                    Return to Collection Story →
                  </Link>
                )}
              </div>
            ) : (
              <>
                {/* Size selector */}
                <div className="mt-8">
                  <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.24em]">
                    <span className="text-[#171717]">Select Size</span>
                    <span className="text-[#88745F]">
                      {selected ? (selected.available > 0 ? `${selected.available} available` : 'Sold out') : ''}
                    </span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {product.variants.map((v) => {
                      const active = v.id === selectedId;
                      const out = v.available <= 0;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          disabled={out}
                          onClick={() => setSelectedId(v.id)}
                          className={`min-w-12 border px-4 py-2.5 text-[11px] uppercase tracking-[0.2em] transition-colors ${
                            out
                              ? 'cursor-not-allowed border-[#88745F]/20 text-[#88745F]/50 line-through'
                              : active
                                ? 'border-[#171717] bg-[#171717] text-[#F1EBDD]'
                                : 'border-[#88745F]/35 bg-transparent text-[#171717] hover:border-[#171717]'
                          }`}
                        >
                          {v.size}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Quantity & Add to Bag */}
                <div className="mt-8 flex items-stretch gap-3">
                  <div className="flex items-center border border-[#88745F]/35 bg-[#FAF7F0]">
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                      className="px-3.5 py-3 text-sm text-[#171717] hover:bg-[#E6DDD0]"
                    >
                      −
                    </button>
                    <span className="w-8 text-center text-xs tabular-nums">{qty}</span>
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.min(selected?.available ?? 1, q + 1))}
                      aria-label="Increase quantity"
                      className="px-3.5 py-3 text-sm text-[#171717] hover:bg-[#E6DDD0]"
                    >
                      +
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={loading || !selected || selected.available <= 0}
                    onClick={handleAdd}
                    className="flex-1 bg-[#171717] px-6 py-3.5 text-[10px] font-medium uppercase tracking-[0.3em] text-[#F1EBDD] transition-colors hover:bg-[#262421] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {loading ? 'Adding…' : 'Add to Bag'}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleWishlist}
                  className="mt-4 text-[10px] uppercase tracking-[0.26em] text-[#88745F] underline underline-offset-4 hover:text-[#171717]"
                >
                  Save to Wishlist
                </button>

                {feedback && <p className="mt-3 text-xs text-[#171717]">{feedback}</p>}
                {error && <p className="mt-3 text-xs text-[#7a2e2e]">{error}</p>}
                {wishMsg && <p className="mt-2 text-xs text-[#88745F]">{wishMsg}</p>}
              </>
            )}

            {/* Editorial Details Accordions */}
            <div className="mt-10 divide-y divide-[#88745F]/25 border-y border-[#88745F]/25">
              {[
                ['Fabric & Composition', product.fabricComposition],
                ['Craftsmanship', product.craftsmanship],
                ['Size Guide & Fit', product.sizeGuide],
                ['Care Instructions', product.careInstructions],
                ['Shipping & Edition Policy', 'Complimentary express shipping above ₹5,000. Because every edition is produced in a fixed quantity, exchanges depend on remaining stock and sold-out editions cannot be restocked.'],
              ]
                .filter(([, content]) => Boolean(content))
                .map(([label, content]) => (
                  <details key={label} className="group py-4">
                    <summary className="flex cursor-pointer list-none items-center justify-between text-[10px] font-medium uppercase tracking-[0.26em] text-[#171717]">
                      <span>{label}</span>
                      <span className="text-[#88745F] transition-transform group-open:rotate-45">+</span>
                    </summary>
                    <p className="mt-3 text-xs leading-relaxed text-[#524A42]">{content}</p>
                  </details>
                ))}
            </div>

            {product.collectionSlug && !permanentlySoldOut && (
              <div className="mt-8">
                <Link
                  href={`/collections/${product.collectionSlug}`}
                  className="editorial-link text-[10px] uppercase tracking-[0.28em] text-[#88745F] hover:text-[#171717]"
                >
                  Explore the Story: {product.collectionName} →
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Reviews */}
      {product.reviews.length > 0 && (
        <section className="mt-24 border-t border-[#88745F]/25 pt-14">
          <p className="text-[10px] uppercase tracking-[0.3em] text-[#88745F]">Client Impressions</p>
          <h2 className="font-editorial mt-2 text-3xl font-light sm:text-4xl">Reviews</h2>
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {product.reviews.map((r) => (
              <article key={r.id} className="border border-[#88745F]/25 bg-[#FAF7F0] p-6">
                <p className="text-[10px] uppercase tracking-[0.22em] text-[#88745F]">
                  {'★'.repeat(r.rating)}{'☆'.repeat(Math.max(0, 5 - r.rating))}
                  {r.verifiedPurchase && <span className="ml-2">· Verified</span>}
                </p>
                {r.title && <h3 className="font-editorial mt-2 text-xl font-light">{r.title}</h3>}
                {r.body && <p className="mt-2 text-xs leading-relaxed text-[#524A42]">{r.body}</p>}
                <p className="mt-4 text-[10px] uppercase tracking-[0.2em] text-[#88745F]">{r.author}</p>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Related Pieces */}
      {product.related.length > 0 && (
        <section className="mt-24 border-t border-[#88745F]/25 pt-14">
          <p className="text-[10px] uppercase tracking-[0.3em] text-[#88745F]">From the Archive</p>
          <h2 className="font-editorial mt-2 text-3xl font-light sm:text-4xl">Companion Pieces</h2>
          <div className="mt-8 grid grid-cols-2 gap-6 lg:grid-cols-4">
            {product.related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
