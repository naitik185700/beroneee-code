'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';

export function SiteFooter() {
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const subscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const res = await fetch('/api/newsletter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    if (res.ok) {
      setMsg('Thank you for joining the BERONEE private dispatch.');
      setEmail('');
    } else {
      setMsg('Please enter a valid email address.');
    }
  };

  return (
    <footer id="footer" className="border-t border-white/10 bg-[#080808] text-[#e5e7eb]">
      {/* Centered Dior-style Newsletter Band */}
      <div className="border-b border-white/10 px-6 py-16 text-center">
        <p className="text-[11px] uppercase tracking-[0.28em] text-[#cbd5e1]">
          Inspire me with all the latest BERONEE news
        </p>
        <form onSubmit={subscribe} className="mx-auto mt-6 flex max-w-md items-center border-b border-white/35 pb-2 focus-within:border-white">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="E-mail"
            aria-label="Email address for newsletter"
            className="flex-1 bg-transparent text-xs text-white placeholder:text-[#94a3b8] focus:outline-none"
          />
          <button
            type="submit"
            className="pl-4 text-[10px] font-medium uppercase tracking-[0.28em] text-white transition-opacity hover:opacity-70"
          >
            OK
          </button>
        </form>
        {msg && <p className="mt-3 text-[11px] text-[#cbd5e1]">{msg}</p>}
      </div>

      {/* Clean 4-Column Dior-style Directory */}
      <div className="mx-auto grid max-w-[1440px] grid-cols-2 gap-10 px-6 py-16 sm:px-8 md:grid-cols-4">
        <div>
          <h3 className="text-[10px] font-medium uppercase tracking-[0.28em] text-[#94a3b8]">
            BERONEE Collections
          </h3>
          <ul className="mt-5 space-y-3 text-xs text-[#e5e7eb]/85">
            <li><Link href="/collections/the-meaning-of-unknown" className="hover:text-white">The Meaning of Unknown</Link></li>
            <li><Link href="/collections/all" className="hover:text-white">Shop All Pieces</Link></li>
            <li><Link href="/collections/limited-edition" className="hover:text-white">Limited Editions</Link></li>
            <li><Link href="/archive" className="hover:text-white">Permanent Archive</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-[10px] font-medium uppercase tracking-[0.28em] text-[#94a3b8]">
            Client Services
          </h3>
          <ul className="mt-5 space-y-3 text-xs text-[#e5e7eb]/85">
            <li><Link href="/contact" className="hover:text-white">Contact</Link></li>
            <li><Link href="/shipping-and-returns" className="hover:text-white">Shipping &amp; Returns</Link></li>
            <li><Link href="/orders/track" className="hover:text-white">Track Order</Link></li>
            <li><Link href="/account" className="hover:text-white">My Account</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-[10px] font-medium uppercase tracking-[0.28em] text-[#94a3b8]">
            The House of BERONEE
          </h3>
          <ul className="mt-5 space-y-3 text-xs text-[#e5e7eb]/85">
            <li><Link href="/story" className="hover:text-white">Our Story</Link></li>
            <li><Link href="/craftsmanship" className="hover:text-white">The Atelier</Link></li>
            <li><Link href="/journal" className="hover:text-white">The Journal</Link></li>
            <li><Link href="/admin/login" className="hover:text-white">Staff Portal</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-[10px] font-medium uppercase tracking-[0.28em] text-[#94a3b8]">
            Legal Terms
          </h3>
          <ul className="mt-5 space-y-3 text-xs text-[#e5e7eb]/85">
            <li><Link href="/terms" className="hover:text-white">Terms &amp; Conditions</Link></li>
            <li><Link href="/privacy" className="hover:text-white">Privacy Policy</Link></li>
            <li><Link href="/privacy" className="hover:text-white">Cookies</Link></li>
            <li><Link href="/archive" className="hover:text-white">Edition Policy</Link></li>
          </ul>
        </div>
      </div>

      {/* Bottom Bar: Logo + Country/Region + Follow Us */}
      <div className="border-t border-white/10 px-6 py-8 sm:px-8">
        <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-6 text-[10px] uppercase tracking-[0.24em] text-[#94a3b8] md:flex-row">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              aria-label="BERONEE Home"
              className="relative block h-7 w-11 transition-opacity hover:opacity-80"
              style={{ filter: 'brightness(1.18) drop-shadow(0 0 8px rgba(226,232,240,0.3))' }}
            >
              <Image
                src="/images/beronee-logo-light.png"
                alt="BERONEE logo"
                fill
                sizes="44px"
                className="object-contain object-left"
              />
            </Link>
            <span>India (English)</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-6">
            <span className="text-[#64748b]">Follow Us</span>
            <a href="https://instagram.com" target="_blank" rel="noreferrer" className="hover:text-white">Instagram</a>
            <a href="https://twitter.com" target="_blank" rel="noreferrer" className="hover:text-white">X</a>
            <a href="https://pinterest.com" target="_blank" rel="noreferrer" className="hover:text-white">Pinterest</a>
            <a href="https://linkedin.com" target="_blank" rel="noreferrer" className="hover:text-white">LinkedIn</a>
          </div>
        </div>
      </div>
    </footer>
  );
}
