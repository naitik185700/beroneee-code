import { randomBytes } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { ok, route } from '@/lib/api';
import { assertCsrf, HttpError, requirePermission } from '@/lib/auth';

const ALLOWED_TYPES: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

export const POST = route(async (req: Request) => {
  const ctx = await requirePermission('products.create');
  assertCsrf(ctx, req);

  const formData = await req.formData();
  const file = formData.get('file');
  if (!(file instanceof File)) {
    throw new HttpError(400, 'Please select an image file', 'missing_file');
  }

  const ext = ALLOWED_TYPES[file.type];
  if (!ext) {
    throw new HttpError(400, 'Only JPG, PNG, and WEBP images are allowed', 'invalid_type');
  }

  if (file.size > MAX_BYTES) {
    throw new HttpError(400, 'Image must be 5 MB or smaller', 'file_too_large');
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const folder = formData.get('folder') === 'collections' ? 'collections' : 'products';
  const dir = path.join(process.cwd(), 'public', 'images', folder);
  await fs.mkdir(dir, { recursive: true });

  const safeName = `${Date.now()}-${randomBytes(4).toString('hex')}${ext}`;
  await fs.writeFile(path.join(dir, safeName), buffer);

  return ok({ url: `/images/${folder}/${safeName}` }, { status: 201 });
});
