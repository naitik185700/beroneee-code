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
      setMsg('Subscribed to the BERONEE private dispatch.');
      setEmail('');
    } else {
      setMsg('Please enter a valid email address.');
    }
  };

  return (
    <footer className="bg-[#171717] text-[#F1EBDD]">
      <div className="mx-auto grid max-w-[1440px] grid-cols-1 gap-14 px-4 py-20 sm:px-8 md:grid-cols-12">
        <div className="md:col-span-4">
          <Link href="/" aria-label="BERONEE Home" className="relative block h-14 w-20 transition-opacity hover:opacity-75">
            <Image
              src="/images/beronee-logo-light.png"
              alt="BERONEE official signature logo"
              fill
              sizes="80px"
              className="object-contain object-left"
            />
          </Link>
          <p className="font-editorial mt-5 text-2xl font-light italic text-[#F1EBDD]">
            “Every Discovery Begins with the Unknown.”
          </p>
          <p className="mt-4 max-w-xs text-xs leading-relaxed text-[#B6A58B]">
            An exclusive, handcrafted, limited-edition clothing house. When an edition is sold out, it is gone forever.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-8 md:col-span-4">
          <div>
            <h3 className="text-[9px] uppercase tracking-[0.32em] text-[#B6A58B]">The House</h3>
            <ul className="mt-5 space-y-3 text-xs text-[#F1EBDD]/85">
              <li><Link href="/story" className="transition-colors hover:text-[#B6A58B]">Our Story</Link></li>
              <li><Link href="/collections" className="transition-colors hover:text-[#B6A58B]">Collections</Link></li>
              <li><Link href="/journal" className="transition-colors hover:text-[#B6A58B]">The Journal</Link></li>
              <li><Link href="/craftsmanship" className="transition-colors hover:text-[#B6A58B]">Craftsmanship</Link></li>
              <li><Link href="/collections/archive" className="transition-colors hover:text-[#B6A58B]">Permanent Archive</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-[9px] uppercase tracking-[0.32em] text-[#B6A58B]">Client Care</h3>
            <ul className="mt-5 space-y-3 text-xs text-[#F1EBDD]/85">
              <li><Link href="/contact" className="transition-colors hover:text-[#B6A58B]">Contact</Link></li>
              <li><Link href="/shipping-and-returns" className="transition-colors hover:text-[#B6A58B]">Shipping &amp; Returns</Link></li>
              <li><Link href="/orders/track" className="transition-colors hover:text-[#B6A58B]">Track Order</Link></li>
              <li><Link href="/privacy" className="transition-colors hover:text-[#B6A58B]">Privacy Policy</Link></li>
              <li><Link href="/terms" className="transition-colors hover:text-[#B6A58B]">Terms &amp; Conditions</Link></li>
            </ul>
          </div>
        </div>

        <div className="md:col-span-4">
          <h3 className="text-[9px] uppercase tracking-[0.32em] text-[#B6A58B]">Private Dispatch</h3>
          <p className="mt-4 text-xs leading-relaxed text-[#F1EBDD]/75">
            Receive quiet dispatches on upcoming chapters, editions, and journal releases.
          </p>
          <form onSubmit={subscribe} className="mt-6 flex items-center border-b border-[#B6A58B]/40 pb-2">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              aria-label="Email address for newsletter"
              className="flex-1 bg-transparent text-xs text-[#F1EBDD] placeholder:text-[#88745F] focus:outline-none"
            />
            <button
              type="submit"
              className="text-[10px] uppercase tracking-[0.26em] text-[#F1EBDD] transition-colors hover:text-[#B6A58B]"
            >
              Join
            </button>
          </form>
          {msg && <p className="mt-2.5 text-[11px] text-[#B6A58B]">{msg}</p>}

          <div className="mt-8 flex items-center gap-6 text-[10px] uppercase tracking-[0.26em] text-[#B6A58B]">
            <a
              href="https://instagram.com"
              target="_blank"
              rel="noreferrer"
              className="transition-colors hover:text-[#F1EBDD]"
            >
              Instagram ↗
            </a>
            <Link href="/admin/login" className="transition-colors hover:text-[#F1EBDD]">
              Staff Portal
            </Link>
          </div>
        </div>
      </div>

      <div className="border-t border-[#F1EBDD]/10 px-4 py-6 sm:px-8">
        <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-2 text-[9px] uppercase tracking-[0.28em] text-[#88745F] sm:flex-row">
          <span>© {new Date().getFullYear()} BERONEE</span>
          <span>Made Once · Remembered Forever</span>
        </div>
      </div>
    </footer>
  );
}
