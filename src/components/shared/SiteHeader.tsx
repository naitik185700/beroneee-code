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

const FALLBACK_THUMBS = [
  '/images/story/scene-rajasthan-fort.jpg',
  '/images/collections/signature-hero.jpg',
  '/images/story/scene-desert.jpg',
];

export function SiteHeader({ overlayHero = false }: { overlayHero?: boolean }) {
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
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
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

  const isTransparent = overlayHero && !scrolled && !collectionsOpen && !searchOpen;

  return (
    <header
      className={`${
        overlayHero ? 'fixed inset-x-0 top-0' : 'sticky top-0'
      } z-40 w-full transition-all duration-500`}
      onMouseLeave={() => setCollectionsOpen(false)}
    >
      {/* Merged transparent-to-obsidian luxury header */}
      <div
        className={`w-full transition-all duration-500 ${
          isTransparent
            ? 'border-b border-white/10 bg-gradient-to-b from-[#070707]/85 via-[#070707]/45 to-transparent'
            : 'border-b border-white/12 bg-[#0b0b0b]/94 backdrop-blur-md shadow-[0_8px_30px_rgba(0,0,0,0.35)]'
        }`}
      >
        <div className="mx-auto grid h-[76px] max-w-[1440px] grid-cols-3 items-center px-4 sm:px-8">
          {/* Left navigation */}
          <div className="flex items-center gap-7">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open full navigation menu"
              className="text-[10px] uppercase tracking-[0.28em] text-[#E5E7EB] transition-colors hover:text-white lg:hidden"
            >
              Menu
            </button>

            <nav aria-label="Left navigation" className="hidden items-center gap-8 lg:flex">
              <button
                type="button"
                onMouseEnter={() => setCollectionsOpen(true)}
                onClick={() => setCollectionsOpen((v) => !v)}
                aria-expanded={collectionsOpen}
                className="text-[10px] uppercase tracking-[0.28em] text-[#E5E7EB]/90 transition-colors hover:text-white"
              >
                Collections
              </button>
              <Link
                href="/collections/the-meaning-of-unknown"
                className="text-[10px] uppercase tracking-[0.28em] text-[#E5E7EB]/90 transition-colors hover:text-white"
              >
                Episode 01
              </Link>
              <Link
                href="/story"
                className="text-[10px] uppercase tracking-[0.28em] text-[#E5E7EB]/90 transition-colors hover:text-white"
              >
                Our World
              </Link>
            </nav>
          </div>

          {/* Center: Official Silver-Touched BERONEE Logo -> always returns Home (/) */}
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
              <span
                className="relative block h-8 w-12 transition-all duration-300 group-hover:scale-[1.04]"
                style={{
                  filter: 'brightness(1.18) drop-shadow(0 0 8px rgba(226,232,240,0.32))',
                }}
              >
                <Image
                  src="/images/beronee-logo-light.png"
                  alt="BERONEE official logo"
                  fill
                  sizes="48px"
                  className="object-contain"
                  priority
                />
              </span>
              <span
                className="mt-0.5 text-[9px] font-medium tracking-[0.44em]"
                style={{
                  background: 'linear-gradient(120deg, #a1a1aa 0%, #f8fafc 50%, #9ca3af 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                }}
              >
                BERONEE
              </span>
            </Link>
          </div>

          {/* Right utility navigation */}
          <div className="flex items-center justify-end gap-6">
            <Link
              href="/archive"
              className="hidden text-[10px] uppercase tracking-[0.28em] text-[#E5E7EB]/90 transition-colors hover:text-white lg:inline-block"
            >
              Archive
            </Link>
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Search BERONEE"
              className="hidden text-[10px] uppercase tracking-[0.28em] text-[#E5E7EB]/90 transition-colors hover:text-white sm:inline-block"
            >
              Search
            </button>
            <Link
              href="/account"
              className="hidden text-[10px] uppercase tracking-[0.28em] text-[#E5E7EB]/90 transition-colors hover:text-white md:inline-block"
            >
              Account
            </Link>
            <Link
              href="/cart"
              aria-label={`Bag (${cart.itemCount} items)`}
              className="border border-white/25 px-3.5 py-1.5 text-[10px] uppercase tracking-[0.24em] text-[#F1EBDD] transition-colors hover:border-white hover:bg-white hover:text-[#0b0b0b] tabular-nums"
            >
              Bag ({cart.itemCount})
            </Link>
          </div>
        </div>
      </div>

      {/* Collections Mega Dropdown (Dark Obsidian) */}
      {collectionsOpen && (
        <div className="hidden border-b border-white/12 bg-[#0d0d0d]/98 text-[#F1EBDD] backdrop-blur-xl lg:block">
          <div className="mx-auto grid max-w-[1440px] grid-cols-12 gap-8 px-8 py-12">
            <div className="col-span-3 flex flex-col justify-between border-r border-white/12 pr-6">
              <div>
                <p className="text-[9px] uppercase tracking-[0.34em] text-[#94a3b8]">Explore</p>
                <ul className="mt-5 space-y-3.5 text-[11px] uppercase tracking-[0.24em] text-[#E5E7EB]">
                  <li><Link href="/collections/the-meaning-of-unknown" onClick={() => setCollectionsOpen(false)} className="hover:text-white">Episode 01 · The Story</Link></li>
                  <li><Link href="/collections" onClick={() => setCollectionsOpen(false)} className="hover:text-white">All Collections</Link></li>
                  <li><Link href="/collections/all" onClick={() => setCollectionsOpen(false)} className="hover:text-white">Shop Catalogue</Link></li>
                  <li><Link href="/archive" onClick={() => setCollectionsOpen(false)} className="hover:text-white">Permanent Archive</Link></li>
                </ul>
              </div>
              <p className="mt-6 text-[10px] italic text-[#94a3b8]">
                Every Discovery Begins with the Unknown.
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
                  <div className="relative aspect-[16/10] w-full overflow-hidden border border-white/15 bg-[#171717]">
                    <Image
                      src={c.bannerUrl ?? FALLBACK_THUMBS[idx % FALLBACK_THUMBS.length]!}
                      alt={c.name}
                      fill
                      sizes="25vw"
                      className="object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                    />
                  </div>
                  <p className="font-editorial mt-3 text-xl font-light text-[#F1EBDD] group-hover:text-white">
                    {c.name}
                  </p>
                  <p className="mt-0.5 text-[10px] uppercase tracking-[0.22em] text-[#94a3b8]">
                    Discover the Story →
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Search Overlay */}
      {searchOpen && (
        <div className="border-b border-white/15 bg-[#0c0c0c]/98 px-4 py-6 text-[#F1EBDD] backdrop-blur-xl sm:px-8">
          <form onSubmit={handleSearch} className="mx-auto flex max-w-2xl items-center gap-4 border-b border-white/40 pb-2">
            <input
              type="search"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search editions, silhouettes, or SKUs…"
              aria-label="Search garments"
              className="flex-1 bg-transparent font-editorial text-xl font-light text-white placeholder:text-[#94a3b8] focus:outline-none"
            />
            <button type="submit" className="text-[10px] uppercase tracking-[0.28em] text-[#E5E7EB] hover:text-white">
              Search
            </button>
            <button
              type="button"
              onClick={() => setSearchOpen(false)}
              className="text-[10px] uppercase tracking-[0.24em] text-[#94a3b8] hover:text-white"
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
          className="fixed inset-0 z-50 flex flex-col justify-between bg-[#080808] px-6 py-8 text-[#F1EBDD] lg:hidden"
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
              className="text-[10px] uppercase tracking-[0.28em] text-[#94a3b8]"
            >
              Close
            </button>
          </div>

          <div className="my-auto py-8">
            <form onSubmit={handleSearch} className="mb-10 flex items-center gap-3 border-b border-white/25 pb-2">
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search editions…"
                className="flex-1 bg-transparent font-editorial text-xl font-light text-white placeholder:text-[#94a3b8] focus:outline-none"
              />
              <button type="submit" className="text-[10px] uppercase tracking-[0.24em] text-[#E5E7EB]">
                Go
              </button>
            </form>

            <nav className="flex flex-col space-y-5">
              {(
                [
                  ['Home', '/'],
                  ['Episode 01 · The Story', '/collections/the-meaning-of-unknown'],
                  ['All Collections', '/collections'],
                  ['Shop Catalogue', '/collections/all'],
                  ['Permanent Archive', '/archive'],
                  ['Our World', '/story'],
                  ['The Journal', '/journal'],
                  ['Craftsmanship', '/craftsmanship'],
                  ['Account', '/account'],
                ] as const
              ).map(([label, href]) => (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setMenuOpen(false)}
                  className="font-editorial text-3xl font-light tracking-[0.02em] text-[#F1EBDD] transition-colors hover:text-white"
                >
                  {label}
                </Link>
              ))}
            </nav>
          </div>

          <p className="text-[10px] uppercase tracking-[0.28em] text-[#94a3b8]">
            Every Discovery Begins with the Unknown.
          </p>
        </div>
      )}
    </header>
  );
}
