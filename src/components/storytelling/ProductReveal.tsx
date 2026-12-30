import Link from 'next/link';
import Image from 'next/image';
import { formatINR } from '@/lib/format';
import { EditionBadge } from '@/components/edition/EditionBadge';

export interface ProductRevealItem {
  id: string;
  name: string;
  slug: string;
  basePrice: string;
  salePrice: string | null;
  image: string | null;
  isLimited?: boolean;
  isSoldOut?: boolean;
  editionIdentifier?: string | null;
  originalEditionQuantity?: number | null;
  available?: number;
}

export function ProductReveal({
  products,
  heading = 'The Editions',
  subheading = 'Limited silhouettes emerging from this story.',
  dark = false,
}: {
  products: ProductRevealItem[];
  heading?: string;
  subheading?: string;
  dark?: boolean;
}) {
  if (products.length === 0) return null;

  return (
    <div className="mt-12">
      <div className={`mb-8 border-b pb-4 ${dark ? 'border-[#B6A58B]/25' : 'border-[#88745F]/25'}`}>
        <p className={`text-[10px] uppercase tracking-[0.3em] ${dark ? 'text-[#B6A58B]' : 'text-[#88745F]'}`}>
          Garment Reveal
        </p>
        <h3 className="font-editorial mt-2 text-3xl font-light sm:text-4xl">{heading}</h3>
        <p className={`mt-1 text-xs ${dark ? 'text-[#F1EBDD]/70' : 'text-[#524A42]'}`}>{subheading}</p>
      </div>

      <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
        {products.map((p) => {
          const displayPrice = p.salePrice ?? p.basePrice;
          return (
            <Link key={p.id} href={`/products/${p.slug}`} className="group flex flex-col">
              <div
                className={`relative aspect-[3/4] w-full overflow-hidden border ${
                  dark ? 'border-[#B6A58B]/25 bg-[#171717]' : 'border-[#88745F]/25 bg-[#E6DDD0]'
                }`}
              >
                {p.image ? (
                  <Image
                    src={p.image}
                    alt={p.name}
                    fill
                    sizes="(max-width: 768px) 100vw, 33vw"
                    className={`object-cover transition-transform duration-[1000ms] ease-out group-hover:scale-[1.04] ${
                      p.isSoldOut ? 'opacity-75 grayscale-[35%]' : ''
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
                  editionIdentifier={p.editionIdentifier}
                  originalEditionQuantity={p.originalEditionQuantity}
                  available={p.available}
                  isSoldOut={p.isSoldOut}
                  isLimited={p.isLimited}
                  dark={dark}
                  compact
                />
                <div className="flex items-start justify-between gap-3 pt-1">
                  <h4 className={`font-editorial text-xl font-light ${dark ? 'text-[#F1EBDD]' : 'text-[#171717]'}`}>
                    {p.name}
                  </h4>
                  <span className={`shrink-0 text-xs tabular-nums ${dark ? 'text-[#B6A58B]' : 'text-[#524A42]'}`}>
                    {p.isSoldOut ? 'Archived' : formatINR(displayPrice)}
                  </span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
