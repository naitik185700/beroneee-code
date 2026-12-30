'use client';

import { useEffect, useState } from 'react';

export interface StoryNavItem {
  id: string;
  chapterNumber: number;
  title: string;
}

export function StoryNavigation({ chapters }: { chapters: StoryNavItem[] }) {
  const [activeId, setActiveId] = useState(chapters[0]?.id ?? '');

  useEffect(() => {
    if (chapters.length === 0) return;
    const observers: IntersectionObserver[] = [];

    for (const ch of chapters) {
      const el = document.getElementById(`chapter-${ch.id}`);
      if (!el) continue;
      const obs = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) setActiveId(ch.id);
          }
        },
        { rootMargin: '-35% 0px -50% 0px' },
      );
      obs.observe(el);
      observers.push(obs);
    }

    return () => observers.forEach((o) => o.disconnect());
  }, [chapters]);

  if (chapters.length === 0) return null;

  return (
    <nav
      aria-label="Collection story chapters"
      className="sticky top-16 z-20 border-b border-[#88745F]/25 bg-[#F1EBDD]/95 backdrop-blur-md"
    >
      <div className="mx-auto flex max-w-[1440px] items-center gap-6 overflow-x-auto px-4 py-3 sm:px-8">
        <span className="shrink-0 text-[9px] font-medium uppercase tracking-[0.3em] text-[#88745F]">
          Chapters
        </span>
        {chapters.map((ch) => {
          const active = activeId === ch.id;
          return (
            <a
              key={ch.id}
              href={`#chapter-${ch.id}`}
              className={`shrink-0 border-b pb-1 text-[10px] uppercase tracking-[0.22em] transition-colors ${
                active
                  ? 'border-[#171717] font-medium text-[#171717]'
                  : 'border-transparent text-[#88745F] hover:text-[#171717]'
              }`}
            >
              {String(ch.chapterNumber).padStart(2, '0')} · {ch.title}
            </a>
          );
        })}
        <a
          href="#collection-editions"
          className="ml-auto shrink-0 border-b border-[#88745F]/50 pb-1 text-[10px] uppercase tracking-[0.22em] text-[#171717] hover:border-[#171717]"
        >
          View Editions ↓
        </a>
      </div>
    </nav>
  );
}
