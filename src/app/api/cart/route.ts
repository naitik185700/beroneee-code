import { randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ok, route, parseBody } from '@/lib/api';
import { getAuth } from '@/lib/auth';
import { priceCart } from '@/server/services/pricing';

const CART_COOKIE = 'bn_guest_cart';

async function getOrCreateCart(createIfMissing: boolean) {
  const auth = await getAuth('storefront');
  const jar = await cookies();
  let guestToken = jar.get(CART_COOKIE)?.value;

  if (auth) {
    let userCart = await prisma.cart.findFirst({ where: { userId: auth.userId }, include: { items: true } });
    if (!userCart && createIfMissing) {
      userCart = await prisma.cart.create({ data: { userId: auth.userId }, include: { items: true } });
    }
    // Merge guest cart into logged-in user cart if present
    if (guestToken && userCart) {
      const guestCart = await prisma.cart.findUnique({ where: { guestToken }, include: { items: true } });
      if (guestCart && guestCart.items.length > 0) {
        for (const gi of guestCart.items) {
          await prisma.cartItem.upsert({
            where: { cartId_variantId: { cartId: userCart.id, variantId: gi.variantId } },
            update: { quantity: { increment: gi.quantity } },
            create: { cartId: userCart.id, variantId: gi.variantId, quantity: gi.quantity },
          });
        }
        await prisma.cart.delete({ where: { id: guestCart.id } });
        jar.delete(CART_COOKIE);
      }
    }
    return userCart;
  }

  if (guestToken) {
    const existing = await prisma.cart.findUnique({ where: { guestToken }, include: { items: true } });
    if (existing) return existing;
  }
  if (!createIfMissing) return null;
  guestToken = randomBytes(24).toString('hex');
  const created = await prisma.cart.create({ data: { guestToken }, include: { items: true } });
  jar.set(CART_COOKIE, guestToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });
  return created;
}

async function serializeCart(cartId: string | null, userId?: string | null) {
  if (!cartId) {
    return { id: null, items: [], couponCode: null, subtotal: '0.00', discountTotal: '0.00', shippingTotal: '0.00', taxTotal: '0.00', grandTotal: '0.00', itemCount: 0 };
  }
  const cart = await prisma.cart.findUnique({
    where: { id: cartId },
    include: {
      items: {
        include: {
          variant: {
            include: {
              product: { include: { images: { orderBy: { sortOrder: 'asc' }, take: 1 } } },
              inventory: true,
            },
          },
        },
        orderBy: { createdAt: 'asc' },
      },
    },
  });
  if (!cart || cart.items.length === 0) {
    return { id: cart?.id ?? null, items: [], couponCode: cart?.couponCode ?? null, subtotal: '0.00', discountTotal: '0.00', shippingTotal: '0.00', taxTotal: '0.00', grandTotal: '0.00', itemCount: 0 };
  }

  let couponError: string | null = null;
  let priced;
  try {
    priced = await priceCart(
      cart.items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
      { couponCode: cart.couponCode, userId },
    );
  } catch {
    if (cart.couponCode) {
      couponError = 'Coupon no longer applies to this bag';
      priced = await priceCart(
        cart.items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
        { userId },
      );
    } else {
      throw new Error('Cart pricing unavailable');
    }
  }

  const byVariant = new Map(cart.items.map((i) => [i.variantId, i]));
  return {
    id: cart.id,
    couponCode: priced.couponCode,
    couponError,
    subtotal: priced.subtotal.toFixed(2),
    discountTotal: priced.discountTotal.toFixed(2),
    shippingTotal: priced.shippingTotal.toFixed(2),
    taxTotal: priced.taxTotal.toFixed(2),
    grandTotal: priced.grandTotal.toFixed(2),
    itemCount: priced.lines.reduce((s, l) => s + l.quantity, 0),
    items: priced.lines.map((l) => {
      const row = byVariant.get(l.variantId)!;
      return {
        itemId: row.id,
        variantId: l.variantId,
        productId: l.productId,
        slug: row.variant.product.slug,
        name: l.name,
        sku: l.sku,
        size: l.size,
        color: l.color,
        image: row.variant.product.images[0]?.url ?? null,
        unitPrice: l.unitPrice.toFixed(2),
        quantity: l.quantity,
        lineTotal: l.lineTotal.toFixed(2),
        available: l.available,
      };
    }),
  };
}

export const GET = route(async () => {
  const auth = await getAuth('storefront');
  const cart = await getOrCreateCart(false);
  return ok(await serializeCart(cart?.id ?? null, auth?.userId));
});

const patchSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('add'), variantId: z.string().uuid(), quantity: z.number().int().min(1).max(20).default(1) }),
  z.object({ action: z.literal('update'), variantId: z.string().uuid(), quantity: z.number().int().min(0).max(20) }),
  z.object({ action: z.literal('remove'), variantId: z.string().uuid() }),
  z.object({ action: z.literal('coupon'), code: z.string().trim().max(40).nullable() }),
  z.object({ action: z.literal('clear') }),
]);

export const POST = route(async (req: Request) => {
  const auth = await getAuth('storefront');
  const b = await parseBody(req, patchSchema);
  const cart = await getOrCreateCart(true);
  if (!cart) return ok(await serializeCart(null));

  if (b.action === 'add') {
    await prisma.cartItem.upsert({
      where: { cartId_variantId: { cartId: cart.id, variantId: b.variantId } },
      update: { quantity: { increment: b.quantity } },
      create: { cartId: cart.id, variantId: b.variantId, quantity: b.quantity },
    });
  } else if (b.action === 'update') {
    if (b.quantity === 0) {
      await prisma.cartItem.deleteMany({ where: { cartId: cart.id, variantId: b.variantId } });
    } else {
      await prisma.cartItem.updateMany({ where: { cartId: cart.id, variantId: b.variantId }, data: { quantity: b.quantity } });
    }
  } else if (b.action === 'remove') {
    await prisma.cartItem.deleteMany({ where: { cartId: cart.id, variantId: b.variantId } });
  } else if (b.action === 'coupon') {
    await prisma.cart.update({ where: { id: cart.id }, data: { couponCode: b.code ? b.code.toUpperCase() : null } });
  } else if (b.action === 'clear') {
    await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
    await prisma.cart.update({ where: { id: cart.id }, data: { couponCode: null } });
  }

  return ok(await serializeCart(cart.id, auth?.userId));
});
