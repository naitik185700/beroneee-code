import { NextResponse } from 'next/server';
import { ZodError, type ZodType } from 'zod';
import { HttpError } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { Prisma } from '@prisma/client';

export const ok = <T>(data: T, init?: { status?: number; meta?: unknown }) =>
  NextResponse.json({ success: true, data, meta: init?.meta ?? null }, { status: init?.status ?? 200 });

export const fail = (status: number, message: string, code = 'error', details?: unknown) =>
  NextResponse.json({ success: false, error: { code, message, details: details ?? null } }, { status });

/** Wraps a route handler with consistent error handling and request logging. */
export function route<A extends unknown[]>(handler: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    const started = Date.now();
    try {
      return await handler(...args);
    } catch (e) {
      if (e instanceof HttpError) return fail(e.status, e.message, e.code);
      if (e instanceof ZodError) return fail(400, 'Validation failed', 'validation', e.flatten());
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')
        return fail(409, 'Duplicate value', 'conflict');
      console.error('[api] unhandled', e);
      return fail(500, 'Internal server error', 'internal');
    } finally {
      if (process.env.NODE_ENV !== 'test') console.log(`[api] ${Date.now() - started}ms`);
    }
  };
}

export async function parseBody<T>(req: Request, schema: ZodType<T>): Promise<T> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    throw new HttpError(400, 'Invalid JSON body', 'bad_json');
  }
  return schema.parse(json);
}

export function paging(url: URL, max = 100) {
  const page = Math.max(1, Number(url.searchParams.get('page') ?? 1) || 1);
  const pageSize = Math.min(max, Math.max(1, Number(url.searchParams.get('pageSize') ?? 20) || 20));
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
}

export async function audit(
  actorId: string | null,
  action: string,
  entity: string,
  entityId?: string | null,
  metadata?: Prisma.InputJsonValue,
  ip?: string | null,
) {
  await prisma.auditLog.create({ data: { actorId, action, entity, entityId: entityId ?? null, metadata, ip: ip ?? null } });
}

export const clientIp = (req: Request) => req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null;
