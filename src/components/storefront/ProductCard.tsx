import Link from 'next/link';
import Image from 'next/image';
import { formatINR } from '@/lib/format';
import { EditionBadge } from '@/components/edition/EditionBadge';

export interface ProductCardData {
  id: string;
  name: string;
  slug: string;
  basePrice: string;
  salePrice: string | null;
  image: string | null;
  isNewArrival?: boolean;
  isBestSeller?: boolean;
  isLimited?: boolean;
  isSoldOut?: boolean;
  editionIdentifier?: string | null;
  originalEditionQuantity?: number | null;
  available?: number;
}

export function ProductCard({ product, dark = false }: { product: ProductCardData; dark?: boolean }) {
  const displayPrice = product.salePrice ?? product.basePrice;
  const hasDiscount = Boolean(product.salePrice && Number(product.salePrice) < Number(product.basePrice));

  return (
    <Link href={`/products/${product.slug}`} className="group flex flex-col">
      <div
        className={`relative aspect-[3/4] w-full overflow-hidden border ${
          dark ? 'border-[#B6A58B]/20 bg-[#171717]' : 'border-[#88745F]/20 bg-[#E6DDD0]'
        }`}
      >
        {product.image ? (
          <Image
            src={product.image}
            alt={product.name}
            fill
            sizes="(max-width: 768px) 50vw, 25vw"
            className={`object-cover transition-transform duration-[900ms] ease-out group-hover:scale-[1.04] ${
              product.isSoldOut ? 'opacity-70 grayscale-[35%]' : ''
            }`}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-[10px] uppercase tracking-[0.26em] text-[#88745F]">
            BERONEE
          </div>
        )}
      </div>

      <div className="mt-4 space-y-2">
        <EditionBadge
          editionIdentifier={product.editionIdentifier}
          originalEditionQuantity={product.originalEditionQuantity}
          available={product.available}
          isSoldOut={product.isSoldOut}
          isLimited={product.isLimited}
          dark={dark}
          compact
        />
        <div className="flex items-start justify-between gap-2 pt-0.5">
          <h3 className={`font-editorial text-lg font-light ${dark ? 'text-[#F1EBDD]' : 'text-[#171717]'}`}>
            {product.name}
          </h3>
          <div className="shrink-0 text-right text-xs tabular-nums">
            <span className={dark ? 'text-[#F1EBDD]' : 'text-[#171717]'}>
              {product.isSoldOut ? 'Archived' : formatINR(displayPrice)}
            </span>
            {hasDiscount && !product.isSoldOut && (
              <span className="ml-1.5 text-[11px] text-[#88745F] line-through">{formatINR(product.basePrice)}</span>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}
