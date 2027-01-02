import { PrismaClient } from '@prisma/client';
import { hash } from '@node-rs/argon2';
import { ALL_PERMISSIONS, ROLE_PERMISSIONS } from '../src/server/policies/permissions';

const prisma = new PrismaClient();
const pw = (p: string) => hash(p, { memoryCost: 19456, timeCost: 2, parallelism: 1 });

async function seedRbac() {
  for (const key of ALL_PERMISSIONS) await prisma.permission.upsert({ where: { key }, update: {}, create: { key } });
  for (const [name, perms] of Object.entries(ROLE_PERMISSIONS)) {
    const role = await prisma.role.upsert({ where: { name }, update: {}, create: { name } });
    await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
    const rows = await prisma.permission.findMany({ where: { key: { in: [...perms] } } });
    await prisma.rolePermission.createMany({ data: rows.map((p) => ({ roleId: role.id, permissionId: p.id })) });
  }
}

async function seedDev() {
  if (process.env.NODE_ENV === 'production') throw new Error('Refusing to seed dev data in production');
  if (process.env.SEED_DEV_DATA !== 'true') return console.log('SEED_DEV_DATA!=true: skipping dev data');

  const staff: [string, string, string][] = [
    ['superadmin@beronee.test', 'Super Admin', 'SUPER_ADMIN'],
    ['admin@beronee.test', 'Store Admin', 'ADMIN'],
    ['products@beronee.test', 'Product Manager', 'PRODUCT_MANAGER'],
    ['orders@beronee.test', 'Order Manager', 'ORDER_MANAGER'],
    ['inventory@beronee.test', 'Inventory Manager', 'INVENTORY_MANAGER'],
    ['marketing@beronee.test', 'Marketing Manager', 'MARKETING_MANAGER'],
    ['support@beronee.test', 'Customer Support', 'CUSTOMER_SUPPORT'],
  ];
  for (const [email, name, roleName] of staff) {
    const role = await prisma.role.findUniqueOrThrow({ where: { name: roleName } });
    const u = await prisma.user.upsert({
      where: { email }, update: {},
      create: { email, name, type: 'STAFF', passwordHash: await pw('DevPassword!2026') },
    });
    await prisma.userRole.upsert({ where: { userId_roleId: { userId: u.id, roleId: role.id } }, update: {}, create: { userId: u.id, roleId: role.id } });
  }
  await prisma.user.upsert({
    where: { email: 'customer@beronee.test' }, update: {},
    create: { email: 'customer@beronee.test', name: 'Test Customer', passwordHash: await pw('DevPassword!2026'), profile: { create: {} } },
  });

  const cats = [
    { name: 'Outerwear', slug: 'outerwear' },
    { name: 'Shirts', slug: 'shirts' },
    { name: 'Trousers', slug: 'trousers' },
  ];
  const catRows = [];
  for (const [i, c] of cats.entries()) catRows.push(await prisma.category.upsert({ where: { slug: c.slug }, update: {}, create: { ...c, sortOrder: i } }));

  const cols = [
    { name: 'Signature Collection', slug: 'signature', isFeatured: true },
    { name: 'Handcrafted Essentials', slug: 'handcrafted-essentials', isFeatured: true },
    { name: 'Limited Edition', slug: 'limited-edition', isFeatured: false },
  ];
  const colRows = [];
  for (const [i, c] of cols.entries())
    colRows.push(await prisma.collection.upsert({ where: { slug: c.slug }, update: {}, create: { ...c, sortOrder: i, status: 'PUBLISHED', description: `${c.name} by BERONEE.` } }));

  const products = [
    { name: 'Unknown Linen Overshirt', slug: 'unknown-linen-overshirt', sku: 'BN-OVR-001', price: '8900', sale: null, cat: 1, col: 0, flags: { isFeatured: true, isNewArrival: true } },
    { name: 'Atlas Wool Coat', slug: 'atlas-wool-coat', sku: 'BN-CT-002', price: '24500', sale: '21900', cat: 0, col: 0, flags: { isBestSeller: true, isFeatured: true } },
    { name: 'Archive Pleated Trouser', slug: 'archive-pleated-trouser', sku: 'BN-TR-003', price: '7200', sale: null, cat: 2, col: 1, flags: { isNewArrival: true } },
    { name: 'Historian Cotton Shirt', slug: 'historian-cotton-shirt', sku: 'BN-SH-004', price: '6400', sale: null, cat: 1, col: 1, flags: { isBestSeller: true } },
    { name: 'Wanderer Field Jacket', slug: 'wanderer-field-jacket', sku: 'BN-JK-005', price: '18900', sale: null, cat: 0, col: 2, flags: { isLimited: true } },
  ];
  const images = [
    '/images/products/unknown-linen-overshirt.jpg',
    '/images/products/atlas-wool-coat.jpg',
    '/images/products/archive-pleated-trouser.jpg',
    '/images/products/historian-cotton-shirt.jpg',
    '/images/products/wanderer-field-jacket.jpg',
  ];
  for (const [pi, p] of products.entries()) {
    const existing = await prisma.product.findUnique({ where: { slug: p.slug } });
    if (existing) continue;
    const created = await prisma.product.create({
      data: {
        name: p.name, slug: p.slug, sku: p.sku, basePrice: p.price, salePrice: p.sale,
        description: 'Handcrafted in small batches from heavyweight natural fibres.',
        shortDescription: 'Handcrafted heavyweight essential.',
        fabricComposition: '100% natural linen/cotton blend', careInstructions: 'Dry clean or cold hand wash. Line dry.',
        sizeGuide: 'XS 36 · S 38 · M 40 · L 42 · XL 44 · XXL 46 (chest, inches)', craftsmanship: 'Cut and stitched by hand.',
        status: 'PUBLISHED', ...p.flags,
        images: { create: [{ url: images[pi % images.length]!, alt: p.name, sortOrder: 0 }] },
        categories: { create: [{ categoryId: catRows[p.cat]!.id }] },
        collections: { create: [{ collectionId: colRows[p.col]!.id }] },
      },
    });
    for (const size of ['S', 'M', 'L', 'XL']) {
      const v = await prisma.productVariant.create({ data: { productId: created.id, sku: `${p.sku}-${size}`, size } });
      await prisma.inventory.create({ data: { variantId: v.id, quantity: 20 } });
    }
  }

  if ((await prisma.shippingZone.count()) === 0) {
    await prisma.shippingZone.create({
      data: { name: 'India — All', states: [], rates: { create: [{ name: 'Standard', flatRate: '99', freeAbove: '5000' }] } },
    });
  }
  const settings: Record<string, unknown> = {
    'store.name': 'BERONEE', 'store.currency': 'INR', 'store.codEnabled': true,
    'store.minOrderAmount': 0, 'store.lowStockThreshold': 5, 'store.timezone': 'Asia/Kolkata',
    'returns.windowDays': 7, 'store.status': 'live',
  };
  for (const [key, value] of Object.entries(settings))
    await prisma.storeSetting.upsert({ where: { key }, update: {}, create: { key, value: value as never } });

  await prisma.contentBlock.upsert({
    where: { key: 'home.hero' }, update: {},
    create: { key: 'home.hero', status: 'PUBLISHED', data: { heading: 'Every Discovery Begins with the Unknown.', description: 'Handcrafted clothing for the quietly curious.', ctaLabel: 'Discover the Collection', ctaHref: '/collections/all' } },
  });
}

async function main() {
  await seedRbac();
  await seedDev();
}
main().finally(() => prisma.$disconnect());
