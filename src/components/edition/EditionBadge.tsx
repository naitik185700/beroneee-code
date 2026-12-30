export interface EditionBadgeProps {
  editionIdentifier?: string | null;
  originalEditionQuantity?: number | null;
  available?: number;
  soldQuantity?: number;
  isSoldOut?: boolean;
  isLimited?: boolean;
  dark?: boolean;
  compact?: boolean;
}

/**
 * Displays server-verified edition status only. Never invents quantities or artificial scarcity.
 */
export function EditionBadge({
  editionIdentifier,
  originalEditionQuantity,
  available,
  isSoldOut = false,
  isLimited = false,
  dark = false,
  compact = false,
}: EditionBadgeProps) {
  const soldOut = isSoldOut || (available !== undefined && available <= 0);

  if (soldOut) {
    return (
      <span
        className={`inline-flex items-center gap-2 border px-2.5 py-1 text-[9px] font-medium uppercase tracking-[0.24em] ${
          dark
            ? 'border-[#B6A58B]/50 bg-[#171717] text-[#B6A58B]'
            : 'border-[#171717] bg-[#171717] text-[#F1EBDD]'
        }`}
      >
        {compact ? 'Sold Out — Archived' : 'Sold Out — This Edition Will Not Return'}
      </span>
    );
  }

  if (originalEditionQuantity && originalEditionQuantity > 0) {
    const label = editionIdentifier
      ? `${editionIdentifier} · Limited to ${originalEditionQuantity}`
      : `Limited to ${originalEditionQuantity} Pieces`;

    return (
      <div className={`flex flex-wrap items-center gap-2 ${compact ? 'text-[9px]' : 'text-[10px]'}`}>
        <span
          className={`inline-flex items-center border px-2.5 py-1 uppercase tracking-[0.22em] ${
            dark
              ? 'border-[#B6A58B]/50 text-[#F1EBDD]'
              : 'border-[#88745F]/50 text-[#171717]'
          }`}
        >
          {label}
        </span>
        {available !== undefined && available > 0 && available <= 5 && !compact && (
          <span className={dark ? 'uppercase tracking-[0.2em] text-[#B6A58B]' : 'uppercase tracking-[0.2em] text-[#88745F]'}>
            Only {available} {available === 1 ? 'Piece' : 'Pieces'} Remaining
          </span>
        )}
      </div>
    );
  }

  if (isLimited) {
    return (
      <span
        className={`inline-flex items-center border px-2.5 py-1 text-[9px] uppercase tracking-[0.22em] ${
          dark
            ? 'border-[#B6A58B]/50 text-[#F1EBDD]'
            : 'border-[#88745F]/50 text-[#171717]'
        }`}
      >
        Limited Edition
      </span>
    );
  }

  return null;
}
