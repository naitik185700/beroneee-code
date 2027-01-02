import Image from 'next/image';

export interface ComicPanelData {
  id: string;
  title?: string | null;
  caption?: string | null;
  dialogue?: string | null;
  imageUrl: string;
  alt?: string | null;
  panelSize?: string;
}

/**
 * Organized Japanese-manga / graphic-novel inspired story panel.
 * Sharp ink frame, crisp panel numbering, distinct dialogue callout, and editorial caption bar.
 */
export function ComicPanel({
  panel,
  index,
  dark = false,
}: {
  panel: ComicPanelData;
  index: number;
  dark?: boolean;
}) {
  const aspectClass =
    panel.panelSize === 'wide'
      ? 'aspect-[16/9]'
      : panel.panelSize === 'tall'
        ? 'aspect-[3/4]'
        : 'aspect-[4/3]';

  return (
    <figure
      className={`group flex flex-col overflow-hidden border-2 transition-transform duration-500 ${
        dark
          ? 'border-[#e5e7eb]/80 bg-[#0d0d0d] shadow-[6px_6px_0_rgba(229,231,235,0.14)]'
          : 'border-[#111111] bg-[#FAF7F0] shadow-[6px_6px_0_rgba(17,17,17,0.88)]'
      } ${panel.panelSize === 'wide' ? 'md:col-span-2' : ''}`}
    >
      <div className={`relative w-full overflow-hidden border-b-2 ${dark ? 'border-[#e5e7eb]/30' : 'border-[#111111]'} ${aspectClass}`}>
        <Image
          src={panel.imageUrl}
          alt={panel.alt ?? panel.title ?? `Story panel ${index + 1}`}
          fill
          sizes={panel.panelSize === 'wide' ? '(max-width: 768px) 100vw, 66vw' : '(max-width: 768px) 100vw, 33vw'}
          className="object-cover contrast-[1.08] saturate-[0.9] transition-transform duration-[900ms] ease-out group-hover:scale-[1.04]"
        />
        <span
          className={`absolute left-0 top-0 border-b-2 border-r-2 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.22em] ${
            dark
              ? 'border-[#e5e7eb]/80 bg-[#0b0b0b] text-[#e5e7eb]'
              : 'border-[#111111] bg-[#F1EBDD] text-[#111111]'
          }`}
        >
          PANEL {String(index + 1).padStart(2, '0')}
        </span>
      </div>

      {(panel.title || panel.caption || panel.dialogue) && (
        <figcaption className="flex flex-1 flex-col gap-3 p-5">
          {panel.title && (
            <p className={`font-mono text-[10px] font-semibold uppercase tracking-[0.24em] ${dark ? 'text-[#94a3b8]' : 'text-[#88745F]'}`}>
              {panel.title}
            </p>
          )}
          {panel.dialogue && (
            <blockquote
              className={`border-l-2 pl-4 font-editorial text-lg font-normal italic leading-snug sm:text-xl ${
                dark
                  ? 'border-[#cbd5e1] text-[#f8fafc]'
                  : 'border-[#111111] text-[#111111]'
              }`}
            >
              “{panel.dialogue}”
            </blockquote>
          )}
          {panel.caption && (
            <p className={`mt-auto border-t pt-2.5 text-xs leading-relaxed ${dark ? 'border-white/10 text-[#94a3b8]' : 'border-[#111111]/15 text-[#524A42]'}`}>
              {panel.caption}
            </p>
          )}
        </figcaption>
      )}
    </figure>
  );
}
