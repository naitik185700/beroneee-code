import { ok, route } from '@/lib/api';
import { destroySession, getAuth, assertCsrf } from '@/lib/auth';

export const POST = route(async (req: Request) => {
  const url = new URL(req.url);
  const scope = url.searchParams.get('scope') === 'admin' ? 'admin' : 'storefront';
  const ctx = await getAuth(scope);
  if (ctx) assertCsrf(ctx, req);
  await destroySession(scope);
  return ok({ loggedOut: true });
});
