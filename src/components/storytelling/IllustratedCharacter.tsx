import Image from 'next/image';

export interface IllustratedCharacterData {
  id: string;
  name: string;
  role?: string | null;
  bio?: string | null;
  imageUrl: string;
  alt?: string | null;
}

/**
 * Graphic-novel character dossier card with crisp ink framing and high-contrast portrait styling.
 */
export function IllustratedCharacter({
  character,
  dark = false,
}: {
  character: IllustratedCharacterData;
  dark?: boolean;
}) {
  return (
    <article
      className={`group flex flex-col overflow-hidden border-2 ${
        dark
          ? 'border-[#e5e7eb]/75 bg-[#0c0c0c] shadow-[5px_5px_0_rgba(229,231,235,0.12)]'
          : 'border-[#111111] bg-[#FAF7F0] shadow-[5px_5px_0_rgba(17,17,17,0.88)]'
      }`}
    >
      <div className={`relative aspect-[3/4] w-full overflow-hidden border-b-2 ${dark ? 'border-[#e5e7eb]/30' : 'border-[#111111]'}`}>
        <Image
          src={character.imageUrl}
          alt={character.alt ?? character.name}
          fill
          sizes="(max-width: 768px) 100vw, 25vw"
          className="object-cover contrast-[1.1] saturate-[0.88] transition-transform duration-[900ms] ease-out group-hover:scale-[1.04]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#070707]/90 via-transparent to-transparent"
        />
        <div className="absolute inset-x-0 bottom-0 p-5 text-[#F1EBDD]">
          {character.role && (
            <span className="inline-block border border-[#cbd5e1]/50 bg-[#0b0b0b]/80 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.24em] text-[#cbd5e1]">
              {character.role}
            </span>
          )}
          <h4 className="font-editorial mt-2 text-2xl font-light sm:text-3xl">
            {character.name}
          </h4>
        </div>
      </div>
      {character.bio && (
        <p className={`p-4 text-xs leading-relaxed ${dark ? 'text-[#cbd5e1]/85' : 'text-[#524A42]'}`}>
          {character.bio}
        </p>
      )}
    </article>
  );
}
