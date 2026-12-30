import { Prisma } from '@prisma/client';

export type Money = Prisma.Decimal;
export const D = (v: Prisma.Decimal.Value): Money => new Prisma.Decimal(v);
export const ZERO = D(0);

/** Round to 2 decimals (paise) using banker-free half-up. */
export const round2 = (v: Money): Money => v.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

/** Convert INR decimal to integer paise for gateway APIs, with no float math. */
export const toPaise = (v: Money): number => round2(v).mul(100).toNumber();
