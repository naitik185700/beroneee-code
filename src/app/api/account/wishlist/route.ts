import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ok, route, parseBody } from '@/lib/api';
import { requireCustomer, assertCsrf } from '@/lib/auth';

export const GET = route(async () => {
  const ctx = await requireCustomer();
  const wl = await prisma.wishlist.upsert({
    where: { userId: ctx.userId },
    update: {},
    create: { userId: ctx.userId },
    include: {
      items: {
        include: {
          product: { include: { images: { orderBy: { sortOrder: 'asc' }, take: 1 } } },
        },
        orderBy: { createdAt: 'desc' },
      },
    },
  });
  return ok(
    wl.items.map((i) => ({
      id: i.id,
      productId: i.productId,
      slug: i.product.slug,
      name: i.product.name,
      basePrice: i.product.basePrice.toString(),
      salePrice: i.product.salePrice?.toString() ?? null,
      image: i.product.images[0]?.url ?? null,
    })),
  );
});

const toggleSchema = z.object({ productId: z.string().uuid() });

export const POST = route(async (req: Request) => {
  const ctx = await requireCustomer();
  assertCsrf(ctx, req);
  const { productId } = await parseBody(req, toggleSchema);
  const wl = await prisma.wishlist.upsert({
    where: { userId: ctx.userId },
    update: {},
    create: { userId: ctx.userId },
  });
  const existing = await prisma.wishlistItem.findUnique({
    where: { wishlistId_productId: { wishlistId: wl.id, productId } },
  });
  if (existing) {
    await prisma.wishlistItem.delete({ where: { id: existing.id } });
    return ok({ saved: false });
  }
  await prisma.wishlistItem.create({ data: { wishlistId: wl.id, productId } });
  return ok({ saved: true }, { status: 201 });
});
