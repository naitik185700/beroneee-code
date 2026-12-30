import Image from 'next/image';

export interface IllustratedCharacterData {
  id: string;
  name: string;
  role?: string | null;
  bio?: string | null;
  imageUrl: string;
  alt?: string | null;
}

export function IllustratedCharacter({
  character,
  dark = false,
}: {
  character: IllustratedCharacterData;
  dark?: boolean;
}) {
  return (
    <article
      className={`group flex flex-col border ${
        dark ? 'border-[#B6A58B]/25 bg-[#171717]' : 'border-[#88745F]/25 bg-[#FAF7F0]'
      }`}
    >
      <div className="relative aspect-[3/4] w-full overflow-hidden">
        <Image
          src={character.imageUrl}
          alt={character.alt ?? character.name}
          fill
          sizes="(max-width: 768px) 100vw, 33vw"
          className="object-cover transition-transform duration-[1100ms] ease-out group-hover:scale-[1.04]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#171717]/75 via-transparent to-transparent"
        />
        <div className="absolute inset-x-0 bottom-0 p-5 text-[#F1EBDD]">
          {character.role && (
            <p className="text-[9px] uppercase tracking-[0.28em] text-[#B6A58B]">
              {character.role}
            </p>
          )}
          <h4 className="font-editorial mt-1 text-2xl font-light sm:text-3xl">
            {character.name}
          </h4>
        </div>
      </div>
      {character.bio && (
        <p className={`p-5 text-xs leading-relaxed ${dark ? 'text-[#F1EBDD]/80' : 'text-[#524A42]'}`}>
          {character.bio}
        </p>
      )}
    </article>
  );
}
