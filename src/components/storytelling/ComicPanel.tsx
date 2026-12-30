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
      ? 'md:col-span-2 aspect-[16/9]'
      : panel.panelSize === 'tall'
        ? 'aspect-[3/4]'
        : 'aspect-[4/3]';

  return (
    <figure
      className={`group flex flex-col border ${
        dark ? 'border-[#B6A58B]/25 bg-[#171717]' : 'border-[#88745F]/30 bg-[#FAF7F0]'
      } ${panel.panelSize === 'wide' ? 'md:col-span-2' : ''}`}
    >
      <div className={`relative w-full overflow-hidden ${aspectClass}`}>
        <Image
          src={panel.imageUrl}
          alt={panel.alt ?? panel.title ?? `Story panel ${index + 1}`}
          fill
          sizes={panel.panelSize === 'wide' ? '(max-width: 768px) 100vw, 66vw' : '(max-width: 768px) 100vw, 33vw'}
          className="object-cover transition-transform duration-[1000ms] ease-out group-hover:scale-[1.03]"
        />
        <span
          className={`absolute left-3 top-3 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.22em] ${
            dark ? 'bg-[#171717]/85 text-[#B6A58B]' : 'bg-[#F1EBDD]/90 text-[#171717]'
          }`}
        >
          Panel {String(index + 1).padStart(2, '0')}
        </span>
      </div>

      {(panel.title || panel.caption || panel.dialogue) && (
        <figcaption className="flex flex-1 flex-col justify-between gap-2 p-4 sm:p-5">
          {panel.title && (
            <p className={`text-[10px] font-medium uppercase tracking-[0.26em] ${dark ? 'text-[#B6A58B]' : 'text-[#88745F]'}`}>
              {panel.title}
            </p>
          )}
          {panel.dialogue && (
            <blockquote
              className={`font-editorial text-lg font-light italic leading-snug sm:text-xl ${
                dark ? 'text-[#F1EBDD]' : 'text-[#171717]'
              }`}
            >
              “{panel.dialogue}”
            </blockquote>
          )}
          {panel.caption && (
            <p className={`text-xs leading-relaxed ${dark ? 'text-[#F1EBDD]/75' : 'text-[#524A42]'}`}>
              {panel.caption}
            </p>
          )}
        </figcaption>
      )}
    </figure>
  );
}
