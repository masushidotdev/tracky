import { resolveTimeZone } from './localDate';
import type { MutationCtx, QueryCtx } from '../_generated/server';

/** The user's stored IANA zone, or UTC when there is none (decision 0027). One indexed read of `userSettings`. */
export async function getUserTimeZone(ctx: QueryCtx | MutationCtx, userId: string) {
  const settings = await ctx.db
    .query('userSettings')
    .withIndex('by_userId', (q) => q.eq('userId', userId))
    .unique();
  return resolveTimeZone(settings);
}
