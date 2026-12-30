import Image from 'next/image';

export interface SceneBackgroundProps {
  imageUrl?: string | null;
  alt?: string;
  overlayClassName?: string;
  children: React.ReactNode;
  className?: string;
  dark?: boolean;
}

export function SceneBackground({
  imageUrl,
  alt = 'BERONEE story environment',
  overlayClassName,
  children,
  className = '',
  dark = true,
}: SceneBackgroundProps) {
  return (
    <div
      className={`relative overflow-hidden ${
        dark ? 'bg-[#171717] text-[#F1EBDD]' : 'bg-[#F1EBDD] text-[#171717]'
      } ${className}`}
    >
      {imageUrl && (
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <Image
            src={imageUrl}
            alt={alt}
            fill
            sizes="100vw"
            className="object-cover opacity-35 transition-transform duration-[1600ms] ease-out"
          />
          <div
            className={
              overlayClassName ??
              (dark
                ? 'absolute inset-0 bg-gradient-to-b from-[#171717]/80 via-[#171717]/55 to-[#171717]/90'
                : 'absolute inset-0 bg-gradient-to-b from-[#F1EBDD]/88 via-[#F1EBDD]/78 to-[#F1EBDD]/94')
            }
          />
        </div>
      )}
      <div className="relative z-10">{children}</div>
    </div>
  );
}
