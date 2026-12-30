'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { SiteHeader } from '@/components/shared/SiteHeader';
import { SiteFooter } from '@/components/shared/SiteFooter';
import { useCart } from '@/components/shared/CartProvider';
import { formatINR } from '@/lib/format';

export default function CartPage() {
  const { cart, updateQty, removeItem, applyCoupon, error } = useCart();
  const [couponInput, setCouponInput] = useState('');

  return (
    <div className="min-h-screen bg-white text-black">
      <SiteHeader />
      <main className="mx-auto max-w-[1280px] px-4 py-14 sm:px-8">
        <h1 className="font-editorial text-4xl font-light sm:text-5xl">Shopping Bag</h1>

        {cart.items.length === 0 ? (
          <div className="mt-16 border border-black/10 py-20 text-center">
            <p className="font-editorial text-2xl text-[#303030]">Your bag is currently empty.</p>
            <Link href="/collections/all" className="mt-6 inline-block bg-black px-8 py-3 text-[10px] uppercase tracking-[0.26em] text-white">
              Discover Collection
            </Link>
          </div>
        ) : (
          <div className="mt-10 grid grid-cols-1 gap-12 lg:grid-cols-12">
            <div className="divide-y divide-black/10 border-y border-black/10 lg:col-span-8">
              {cart.items.map((item) => (
                <div key={item.itemId} className="flex gap-5 py-6">
                  <Link href={`/products/${item.slug}`} className="relative h-28 w-22 shrink-0 overflow-hidden border border-black/10 bg-[#f5f5f5]">
                    {item.image && <Image src={item.image} alt={item.name} fill sizes="88px" className="object-cover" />}
                  </Link>
                  <div className="flex flex-1 flex-col justify-between">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <Link href={`/products/${item.slug}`} className="text-sm font-medium text-black hover:underline">
                          {item.name}
                        </Link>
                        <p className="mt-1 text-[11px] uppercase tracking-[0.18em] text-[#777777]">
                          Size {item.size} · {item.sku}
                        </p>
                      </div>
                      <span className="text-sm tabular-nums text-black">{formatINR(item.lineTotal)}</span>
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center border border-black/20">
                        <button type="button" onClick={() => updateQty(item.variantId, item.quantity - 1)} className="px-3 py-1 text-xs">−</button>
                        <span className="w-8 text-center text-xs tabular-nums">{item.quantity}</span>
                        <button type="button" onClick={() => updateQty(item.variantId, item.quantity + 1)} className="px-3 py-1 text-xs">+</button>
                      </div>
                      <button type="button" onClick={() => removeItem(item.variantId)} className="text-[10px] uppercase tracking-[0.22em] text-[#777777] hover:text-black">
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <aside className="border border-black/15 bg-[#f5f5f5] p-6 lg:col-span-4 lg:self-start">
              <h2 className="text-[10px] font-medium uppercase tracking-[0.26em] text-black">Order Summary</h2>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void applyCoupon(couponInput.trim() || null);
                }}
                className="mt-5 flex gap-2"
              >
                <input
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="Coupon code"
                  className="flex-1 border border-black/20 bg-white px-3 py-2 text-xs text-black placeholder:text-[#777777] focus:border-black focus:outline-none"
                />
                <button type="submit" className="border border-black px-4 py-2 text-[10px] uppercase tracking-[0.2em] hover:bg-black hover:text-white">
                  Apply
                </button>
              </form>
              {cart.couponCode && (
                <div className="mt-2 flex items-center justify-between text-[11px] text-[#303030]">
                  <span>Applied: {cart.couponCode}</span>
                  <button type="button" onClick={() => applyCoupon(null)} className="underline">Remove</button>
                </div>
              )}
              {(cart.couponError || error) && <p className="mt-2 text-xs text-black">{cart.couponError || error}</p>}

              <dl className="mt-6 space-y-2.5 border-t border-black/10 pt-4 text-xs">
                <div className="flex justify-between">
                  <dt className="text-[#777777]">Subtotal</dt>
                  <dd className="tabular-nums">{formatINR(cart.subtotal)}</dd>
                </div>
                {Number(cart.discountTotal) > 0 && (
                  <div className="flex justify-between">
                    <dt className="text-[#777777]">Discount</dt>
                    <dd className="tabular-nums">−{formatINR(cart.discountTotal)}</dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt className="text-[#777777]">Shipping</dt>
                  <dd className="tabular-nums">{Number(cart.shippingTotal) === 0 ? 'Complimentary' : formatINR(cart.shippingTotal)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#777777]">Included Tax</dt>
                  <dd className="tabular-nums">{formatINR(cart.taxTotal)}</dd>
                </div>
                <div className="flex justify-between border-t border-black/15 pt-3 text-sm font-medium text-black">
                  <dt>Total</dt>
                  <dd className="tabular-nums">{formatINR(cart.grandTotal)}</dd>
                </div>
              </dl>

              <Link
                href="/checkout"
                className="mt-6 block w-full bg-black py-3.5 text-center text-[10px] uppercase tracking-[0.26em] text-white transition-colors hover:bg-[#303030]"
              >
                Proceed to Checkout
              </Link>
              <p className="mt-3 text-center text-[10px] text-[#777777]">
                All prices and discounts are verified server-side.
              </p>
            </aside>
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
