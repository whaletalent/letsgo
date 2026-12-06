// Pure aggregation of route quotes; no I/O, safe anywhere.
import type { RouteQuote } from "./routes";

export type MonthMin = { month: string; min: number | null };

export type RouteSummary = {
  to: string;
  average: number;
  lowest: number;
  /** Last 12 months, oldest first; `min` is null for months with no quote. */
  series: MonthMin[];
  /** Date of the newest quote for this destination. */
  updatedAt: string;
};

const MONTHS = 12;

function monthKeys(today: string): string[] {
  const y = Number(today.slice(0, 4));
  const m = Number(today.slice(5, 7)) - 1;
  return Array.from({ length: MONTHS }, (_, i) => {
    const d = new Date(Date.UTC(y, m - (MONTHS - 1 - i), 1));
    return d.toISOString().slice(0, 7);
  });
}

/** Per destination: mean and lowest price plus monthly minimums over the last 12 months. Cheapest first. */
export function summarizeRoutes(
  quotes: readonly RouteQuote[],
  today: string,
): RouteSummary[] {
  const months = monthKeys(today);
  const first = months[0];
  const current = months[MONTHS - 1];
  const byDest = new Map<string, RouteQuote[]>();
  for (const q of quotes) {
    const month = q.fetchedAt.slice(0, 7);
    if (month < first || month > current) continue;
    byDest.set(q.to, [...(byDest.get(q.to) ?? []), q]);
  }
  return [...byDest.entries()]
    .map(([to, list]): RouteSummary => {
      const prices = list.map((q) => q.priceBRL);
      return {
        to,
        average: prices.reduce((a, b) => a + b, 0) / prices.length,
        lowest: Math.min(...prices),
        series: months.map((month) => {
          const inMonth = list.filter((q) => q.fetchedAt.startsWith(month));
          return {
            month,
            min: inMonth.length
              ? Math.min(...inMonth.map((q) => q.priceBRL))
              : null,
          };
        }),
        updatedAt: list
          .map((q) => q.fetchedAt)
          .reduce((a, b) => (a > b ? a : b)),
      };
    })
    .sort((a, b) => a.lowest - b.lowest || a.to.localeCompare(b.to));
}
