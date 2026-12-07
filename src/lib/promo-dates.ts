// Pure date helpers for the promo rail, shared by the server (promos.ts) and
// the client (PromoRail). No node imports, so it is safe in the client bundle.

export const MAX_AGE_DAYS = 7;

const DAY_MS = 86_400_000;
const dayNumber = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / DAY_MS;

/**
 * True when `updatedAt` is more than 7 days before `today` (both
 * `YYYY-MM-DD`). Fails closed: an unparseable date counts as stale.
 */
export function isStale(updatedAt: string, today: string): boolean {
  return !(dayNumber(today) - dayNumber(updatedAt) <= MAX_AGE_DAYS);
}
