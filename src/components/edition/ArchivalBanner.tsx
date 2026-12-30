export function ArchivalBanner({
  title = 'Permanent Archive',
  message = 'This edition is permanently closed. No automatic restocking or repeat production.',
  originalQuantity,
  dark = false,
}: {
  title?: string;
  message?: string;
  originalQuantity?: number | null;
  dark?: boolean;
}) {
  return (
    <div
      className={`border px-5 py-4 ${
        dark
          ? 'border-[#B6A58B]/35 bg-[#171717] text-[#F1EBDD]'
          : 'border-[#88745F]/40 bg-[#E6DDD0]/60 text-[#171717]'
      }`}
    >
      <p className={`text-[10px] font-medium uppercase tracking-[0.28em] ${dark ? 'text-[#B6A58B]' : 'text-[#88745F]'}`}>
        {title}
        {originalQuantity ? ` · Edition of ${originalQuantity}` : ''}
      </p>
      <p className={`mt-1.5 text-xs leading-relaxed ${dark ? 'text-[#F1EBDD]/85' : 'text-[#262421]'}`}>
        {message}
      </p>
    </div>
  );
}
