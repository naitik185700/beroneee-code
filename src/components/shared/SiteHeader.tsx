'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useCart } from '@/components/shared/CartProvider';

interface NavCollection {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  bannerUrl?: string | null;
  status?: string;
}

const FALLBACK_THUMBS = ['/textures/adventurer.jpg', '/textures/historian.jpg', '/textures/linen-back.jpg'];

export function SiteHeader() {
  const { cart } = useCart();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [collectionsOpen, setCollectionsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [collections, setCollections] = useState<NavCollection[]>([]);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    fetch('/api/collections')
      .then((r) => r.json())
      .then((j) => {
        if (j?.success && Array.isArray(j.data)) setCollections(j.data.slice(0, 4));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setCollectionsOpen(false);
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    setSearchOpen(false);
    setMenuOpen(false);
    router.push(`/collections/all?q=${encodeURIComponent(trimmed)}`);
  };

  return (
    <header
      className="sticky top-0 z-40 w-full"
      onMouseLeave={() => setCollectionsOpen(false)}
    >
      {/* Dior-style symmetrical luxury bar with centered official BERONEE logo */}
      <div
        className={`w-full border-b transition-colors duration-500 ${
          scrolled
            ? 'border-[#171717]/15 bg-[#F1EBDD]/96 backdrop-blur-md'
            : 'border-[#171717]/10 bg-[#F1EBDD]/92 backdrop-blur-sm'
        }`}
      >
        <div className="mx-auto grid h-[72px] max-w-[1440px] grid-cols-3 items-center px-4 sm:px-8">
          {/* Left nav */}
          <div className="flex items-center gap-7">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open full navigation menu"
              className="text-[10px] uppercase tracking-[0.26em] text-[#171717] lg:hidden"
            >
              Menu
            </button>

            <nav aria-label="Left navigation" className="hidden items-center gap-8 lg:flex">
              <button
                type="button"
                onMouseEnter={() => setCollectionsOpen(true)}
                onClick={() => setCollectionsOpen((v) => !v)}
                aria-expanded={collectionsOpen}
                className="text-[10px] uppercase tracking-[0.28em] text-[#171717] transition-colors hover:text-[#88745F]"
              >
                Collections
              </button>
              <Link
                href="/story"
                className="text-[10px] uppercase tracking-[0.28em] text-[#171717] transition-colors hover:text-[#88745F]"
              >
                Our World
              </Link>
              <Link
                href="/craftsmanship"
                className="text-[10px] uppercase tracking-[0.28em] text-[#171717] transition-colors hover:text-[#88745F]"
              >
                Atelier
              </Link>
            </nav>
          </div>

          {/* Center: Official BERONEE Logo — always returns to / */}
          <div className="flex justify-center">
            <Link
              href="/"
              aria-label="BERONEE Home"
              onClick={() => {
                setMenuOpen(false);
                setCollectionsOpen(false);
                setSearchOpen(false);
              }}
              className="group flex flex-col items-center justify-center"
            >
              <span className="relative block h-8 w-12 transition-opacity duration-300 group-hover:opacity-75">
                <Image
                  src="/images/beronee-logo-dark.png"
                  alt="BERONEE official logo"
                  fill
                  sizes="48px"
                  className="object-contain"
                  priority
                />
              </span>
              <span className="mt-0.5 text-[9px] font-medium tracking-[0.42em] text-[#171717]">
                BERONEE
              </span>
            </Link>
          </div>

          {/* Right utility nav */}
          <div className="flex items-center justify-end gap-6">
            <Link
              href="/journal"
              className="hidden text-[10px] uppercase tracking-[0.28em] text-[#171717] transition-colors hover:text-[#88745F] lg:inline-block"
            >
              Journal
            </Link>
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Search BERONEE"
              className="hidden text-[10px] uppercase tracking-[0.28em] text-[#171717] transition-colors hover:text-[#88745F] sm:inline-block"
            >
              Search
            </button>
            <Link
              href="/account"
              className="hidden text-[10px] uppercase tracking-[0.28em] text-[#171717] transition-colors hover:text-[#88745F] md:inline-block"
            >
              Account
            </Link>
            <Link
              href="/cart"
              aria-label={`Bag (${cart.itemCount} items)`}
              className="text-[10px] uppercase tracking-[0.28em] text-[#171717] transition-colors hover:text-[#88745F] tabular-nums"
            >
              Bag ({cart.itemCount})
            </Link>
          </div>
        </div>
      </div>

      {/* Editorial Collections Mega Dropdown (Desktop) */}
      {collectionsOpen && (
        <div className="hidden border-b border-[#88745F]/30 bg-[#F1EBDD] shadow-sm lg:block">
          <div className="mx-auto grid max-w-[1440px] grid-cols-12 gap-8 px-8 py-12">
            <div className="col-span-3 flex flex-col justify-between border-r border-[#88745F]/20 pr-6">
              <div>
                <p className="text-[9px] uppercase tracking-[0.34em] text-[#88745F]">Explore</p>
                <ul className="mt-5 space-y-3.5 text-[11px] uppercase tracking-[0.24em] text-[#171717]">
                  <li><Link href="/collections" onClick={() => setCollectionsOpen(false)} className="hover:text-[#88745F]">All Collections</Link></li>
                  <li><Link href="/collections/all" onClick={() => setCollectionsOpen(false)} className="hover:text-[#88745F]">Shop Catalogue</Link></li>
                  <li><Link href="/collections/limited-edition" onClick={() => setCollectionsOpen(false)} className="hover:text-[#88745F]">Limited Editions</Link></li>
                  <li><Link href="/collections/archive" onClick={() => setCollectionsOpen(false)} className="hover:text-[#88745F]">Permanent Archive</Link></li>
                  <li><Link href="/fabric-roll-demo" onClick={() => setCollectionsOpen(false)} className="hover:text-[#88745F]">3D Fabric Study</Link></li>
                </ul>
              </div>
              <p className="mt-6 text-[10px] italic text-[#88745F]">
                When an edition is sold out, it is gone forever.
              </p>
            </div>

            <div className="col-span-9 grid grid-cols-3 gap-6">
              {collections.slice(0, 3).map((c, idx) => (
                <Link
                  key={c.id}
                  href={`/collections/${c.slug}`}
                  onClick={() => setCollectionsOpen(false)}
                  className="group block"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden border border-[#88745F]/25 bg-[#E6DDD0]">
                    <Image
                      src={c.bannerUrl ?? FALLBACK_THUMBS[idx % FALLBACK_THUMBS.length]!}
                      alt={c.name}
                      fill
                      sizes="25vw"
                      className="object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                    />
                  </div>
                  <p className="font-editorial mt-3 text-xl font-light text-[#171717] group-hover:text-[#88745F]">
                    {c.name}
                  </p>
                  <p className="mt-0.5 text-[10px] uppercase tracking-[0.22em] text-[#88745F]">
                    Discover the Story →
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Sleek Search Bar Overlay */}
      {searchOpen && (
        <div className="border-b border-[#88745F]/30 bg-[#F7F3EA] px-4 py-6 sm:px-8">
          <form onSubmit={handleSearch} className="mx-auto flex max-w-2xl items-center gap-4 border-b border-[#171717] pb-2">
            <input
              type="search"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search editions, silhouettes, or SKUs…"
              aria-label="Search garments"
              className="flex-1 bg-transparent font-editorial text-xl font-light text-[#171717] placeholder:text-[#88745F] focus:outline-none"
            />
            <button type="submit" className="text-[10px] uppercase tracking-[0.28em] text-[#171717] hover:text-[#88745F]">
              Search
            </button>
            <button
              type="button"
              onClick={() => setSearchOpen(false)}
              className="text-[10px] uppercase tracking-[0.24em] text-[#88745F] hover:text-[#171717]"
            >
              Close
            </button>
          </form>
        </div>
      )}

      {/* Full-Screen Mobile Editorial Menu */}
      {menuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
          className="fixed inset-0 z-50 flex flex-col justify-between bg-[#171717] px-6 py-8 text-[#F1EBDD] lg:hidden"
        >
          <div className="flex items-center justify-between">
            <Link href="/" onClick={() => setMenuOpen(false)} aria-label="BERONEE Home" className="relative h-8 w-12">
              <Image
                src="/images/beronee-logo-light.png"
                alt="BERONEE"
                fill
                sizes="48px"
                className="object-contain object-left"
              />
            </Link>
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              className="text-[10px] uppercase tracking-[0.28em] text-[#B6A58B]"
            >
              Close
            </button>
          </div>

          <div className="my-auto py-8">
            <form onSubmit={handleSearch} className="mb-10 flex items-center gap-3 border-b border-[#B6A58B]/40 pb-2">
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search editions…"
                className="flex-1 bg-transparent font-editorial text-xl font-light text-[#F1EBDD] placeholder:text-[#B6A58B]/70 focus:outline-none"
              />
              <button type="submit" className="text-[10px] uppercase tracking-[0.24em] text-[#B6A58B]">
                Go
              </button>
            </form>

            <nav className="flex flex-col space-y-5">
              {(
                [
                  ['Home', '/'],
                  ['All Collections', '/collections'],
                  ['Shop Catalogue', '/collections/all'],
                  ['Our World', '/story'],
                  ['The Journal', '/journal'],
                  ['Atelier & Craftsmanship', '/craftsmanship'],
                  ['Permanent Archive', '/collections/archive'],
                  ['3D Fabric Study', '/fabric-roll-demo'],
                  ['Account', '/account'],
                ] as const
              ).map(([label, href]) => (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setMenuOpen(false)}
                  className="font-editorial text-3xl font-light tracking-[0.02em] text-[#F1EBDD] transition-colors hover:text-[#B6A58B]"
                >
                  {label}
                </Link>
              ))}
            </nav>
          </div>

          <p className="text-[10px] uppercase tracking-[0.28em] text-[#B6A58B]/75">
            Every Discovery Begins with the Unknown.
          </p>
        </div>
      )}
    </header>
  );
}
