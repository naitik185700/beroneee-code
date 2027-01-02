import { prisma } from '@/lib/prisma';
import { D, ZERO, round2, type Money } from '@/lib/money';
import { HttpError } from '@/lib/auth';

export interface PricedLine {
  variantId: string; productId: string; name: string; sku: string; size: string; color: string | null;
  unitPrice: Money; quantity: number; taxAmount: Money; lineTotal: Money; available: number; weightGrams: number;
}
export interface PricedCart {
  lines: PricedLine[]; subtotal: Money; discountTotal: Money; shippingTotal: Money; taxTotal: Money; grandTotal: Money;
  couponCode: string | null; couponId: string | null;
}

/** Prices are ALWAYS read from the DB. Tax is inclusive of price (GST-style): tax = line * r/(100+r). */
export async function priceCart(
  items: { variantId: string; quantity: number }[],
  opts: { couponCode?: string | null; userId?: string | null; pincode?: string | null; state?: string | null },
): Promise<PricedCart> {
  if (items.length === 0) throw new HttpError(400, 'Cart is empty', 'empty_cart');
  const ids = items.map((i) => i.variantId);
  const variants = await prisma.productVariant.findMany({
    where: {
      id: { in: ids },
      deletedAt: null,
      isAvailable: true,
      product: { status: 'PUBLISHED', isSoldOut: false, deletedAt: null },
    },
    include: {
      product: { include: { categories: true, collections: true, edition: true } },
      inventory: true,
    },
  });
  const byId = new Map(variants.map((v) => [v.id, v]));
  const lines: PricedLine[] = [];
  for (const it of items) {
    if (!Number.isInteger(it.quantity) || it.quantity < 1 || it.quantity > 20) throw new HttpError(400, 'Invalid quantity', 'validation');
    const v = byId.get(it.variantId);
    if (!v) throw new HttpError(404, 'Item unavailable', 'unavailable');
    if (v.product.edition && v.product.edition.lifecycleStatus !== 'PUBLISHED') {
      throw new HttpError(409, `${v.product.name} edition is ${v.product.edition.lifecycleStatus.toLowerCase()}`, 'edition_unavailable');
    }
    const avail = (v.inventory?.quantity ?? 0) - (v.inventory?.reserved ?? 0);
    if (avail < it.quantity) throw new HttpError(409, `Insufficient stock for ${v.product.name} (${v.size})`, 'out_of_stock');
    const unit = D(v.priceOverride ?? v.product.salePrice ?? v.product.basePrice);
    const line = round2(unit.mul(it.quantity));
    const r = D(v.product.taxRatePercent);
    lines.push({
      variantId: v.id, productId: v.productId, name: v.product.name, sku: v.sku, size: v.size, color: v.color,
      unitPrice: unit, quantity: it.quantity, taxAmount: round2(line.mul(r).div(D(100).add(r))), lineTotal: line,
      available: avail, weightGrams: v.weightGrams,
    });
  }
  const subtotal = lines.reduce((s, l) => s.add(l.lineTotal), ZERO);

  let discount = ZERO;
  let freeShipping = false;
  let couponId: string | null = null;
  let couponCode: string | null = null;
  if (opts.couponCode) {
    const c = await prisma.coupon.findUnique({ where: { code: opts.couponCode.trim().toUpperCase() } });
    const now = new Date();
    if (!c || !c.isActive) throw new HttpError(400, 'Invalid coupon', 'coupon_invalid');
    if ((c.startsAt && c.startsAt > now) || (c.expiresAt && c.expiresAt < now)) throw new HttpError(400, 'Coupon not valid at this time', 'coupon_expired');
    if (c.usageLimit !== null && c.usedCount >= c.usageLimit) throw new HttpError(400, 'Coupon usage limit reached', 'coupon_exhausted');
    if (c.minSubtotal && subtotal.lt(c.minSubtotal)) throw new HttpError(400, 'Minimum purchase not met', 'coupon_min');
    if (c.firstOrderOnly || c.perCustomerLimit !== null) {
      if (!opts.userId) throw new HttpError(400, 'Sign in to use this coupon', 'coupon_login');
      if (c.firstOrderOnly && (await prisma.order.count({ where: { userId: opts.userId, status: { not: 'CANCELLED' } } })) > 0)
        throw new HttpError(400, 'Coupon is for first orders only', 'coupon_first');
      if (c.perCustomerLimit !== null && (await prisma.couponUsage.count({ where: { couponId: c.id, userId: opts.userId } })) >= c.perCustomerLimit)
        throw new HttpError(400, 'Per-customer limit reached', 'coupon_customer_limit');
    }
    const scoped = c.productIds.length + c.categoryIds.length + c.collectionIds.length > 0;
    const eligible = lines.filter((l) => {
      if (!scoped) return true;
      const p = byId.get(l.variantId)!.product;
      return c.productIds.includes(p.id) || p.categories.some((x) => c.categoryIds.includes(x.categoryId)) || p.collections.some((x) => c.collectionIds.includes(x.collectionId));
    });
    if (scoped && eligible.length === 0) throw new HttpError(400, 'Coupon does not apply to these items', 'coupon_scope');
    const base = eligible.reduce((s, l) => s.add(l.lineTotal), ZERO);
    if (c.type === 'PERCENTAGE') discount = round2(base.mul(c.value).div(100));
    else if (c.type === 'FIXED') discount = D(c.value);
    else freeShipping = true;
    if (c.maxDiscount && discount.gt(c.maxDiscount)) discount = D(c.maxDiscount);
    if (discount.gt(base)) discount = base;
    couponId = c.id; couponCode = c.code;
  }

  // Shipping from DB rates
  let shipping = ZERO;
  const zones = await prisma.shippingZone.findMany({ where: { isActive: true }, include: { rates: { where: { isActive: true } } } });
  const zone =
    zones.find((z) => opts.pincode && z.pincodes.includes(opts.pincode)) ??
    zones.find((z) => opts.state && z.states.includes(opts.state)) ??
    zones.find((z) => z.states.length === 0 && z.pincodes.length === 0);
  if (!zone || zone.rates.length === 0) throw new HttpError(400, 'We do not ship to this location yet', 'no_shipping');
  const rate = zone.rates[0]!;
  const weightKg = D(lines.reduce((w, l) => w + l.weightGrams * l.quantity, 0)).div(1000);
  shipping = round2(D(rate.flatRate).add(D(rate.perKgRate).mul(weightKg)));
  if (freeShipping || (rate.freeAbove && subtotal.sub(discount).gte(rate.freeAbove))) shipping = ZERO;

  // Discount reduces tax proportionally (inclusive tax)
  const taxGross = lines.reduce((s, l) => s.add(l.taxAmount), ZERO);
  const taxTotal = subtotal.isZero() ? ZERO : round2(taxGross.mul(subtotal.sub(discount)).div(subtotal));
  const grandTotal = round2(subtotal.sub(discount).add(shipping));
  return { lines, subtotal, discountTotal: discount, shippingTotal: shipping, taxTotal, grandTotal, couponCode, couponId };
}
