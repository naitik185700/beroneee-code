import { SceneBackground } from '@/components/storytelling/SceneBackground';
import { ComicPanel, type ComicPanelData } from '@/components/storytelling/ComicPanel';
import { IllustratedCharacter, type IllustratedCharacterData } from '@/components/storytelling/IllustratedCharacter';
import { ProductReveal, type ProductRevealItem } from '@/components/storytelling/ProductReveal';

export interface StoryChapterData {
  id: string;
  chapterNumber: number;
  title: string;
  slug: string;
  subtitle?: string | null;
  narrative: string;
  environmentUrl?: string | null;
  layoutVariant: string;
  isFictional: boolean;
  panels: ComicPanelData[];
  characters: IllustratedCharacterData[];
  products: ProductRevealItem[];
}

export function StoryChapter({
  chapter,
  dark = false,
}: {
  chapter: StoryChapterData;
  dark?: boolean;
}) {
  return (
    <section
      id={`chapter-${chapter.id}`}
      className={`scroll-mt-28 border-b ${
        dark ? 'border-[#B6A58B]/20' : 'border-[#88745F]/20'
      }`}
    >
      <SceneBackground imageUrl={chapter.environmentUrl} dark={dark} className="px-4 py-20 sm:px-8 sm:py-28">
        <div className="mx-auto max-w-[1440px]">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
            <div className="lg:col-span-4">
              <p className={`text-[10px] font-medium uppercase tracking-[0.34em] ${dark ? 'text-[#B6A58B]' : 'text-[#88745F]'}`}>
                Chapter {String(chapter.chapterNumber).padStart(2, '0')}
              </p>
              <h2 className="font-editorial mt-3 text-4xl font-light leading-[1.06] sm:text-5xl">
                {chapter.title}
              </h2>
              {chapter.subtitle && (
                <p className={`font-editorial mt-3 text-xl font-light italic ${dark ? 'text-[#B6A58B]' : 'text-[#88745F]'}`}>
                  {chapter.subtitle}
                </p>
              )}
              {chapter.isFictional && (
                <span
                  className={`mt-5 inline-block border px-2.5 py-1 text-[9px] uppercase tracking-[0.24em] ${
                    dark ? 'border-[#B6A58B]/40 text-[#B6A58B]' : 'border-[#88745F]/40 text-[#88745F]'
                  }`}
                >
                  Original Fictional Narrative
                </span>
              )}
            </div>

            <div className="lg:col-span-8">
              <div
                className={`max-w-2xl whitespace-pre-line text-sm leading-[1.9] sm:text-[15px] ${
                  dark ? 'text-[#F1EBDD]/88' : 'text-[#262421]'
                }`}
              >
                {chapter.narrative}
              </div>
            </div>
          </div>

          {/* Comic Panels */}
          {chapter.panels.length > 0 && (
            <div className="mt-14 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {chapter.panels.map((panel, idx) => (
                <ComicPanel key={panel.id} panel={panel} index={idx} dark={dark} />
              ))}
            </div>
          )}

          {/* Characters introduced in this chapter */}
          {chapter.characters.length > 0 && (
            <div className="mt-16">
              <p className={`mb-6 text-[10px] uppercase tracking-[0.3em] ${dark ? 'text-[#B6A58B]' : 'text-[#88745F]'}`}>
                Characters in This Chapter
              </p>
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {chapter.characters.map((ch) => (
                  <IllustratedCharacter key={ch.id} character={ch} dark={dark} />
                ))}
              </div>
            </div>
          )}

          {/* Garments tied to this chapter */}
          {chapter.products.length > 0 && (
            <ProductReveal
              products={chapter.products}
              heading={`Pieces from Chapter ${String(chapter.chapterNumber).padStart(2, '0')}`}
              dark={dark}
            />
          )}
        </div>
      </SceneBackground>
    </section>
  );
}
