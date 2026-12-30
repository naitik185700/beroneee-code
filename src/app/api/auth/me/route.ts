import { ok, route } from '@/lib/api';
import { getAuth } from '@/lib/auth';

export const GET = route(async (req: Request) => {
  const scope = new URL(req.url).searchParams.get('scope') === 'admin' ? 'admin' : 'storefront';
  const ctx = await getAuth(scope);
  if (!ctx) return ok(null);
  return ok({ id: ctx.userId, name: ctx.name, email: ctx.email, roles: ctx.roles, permissions: [...ctx.permissions], csrfToken: ctx.csrfToken });
});
