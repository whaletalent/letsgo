// Daily route prices from Travelpayouts (Aviasales Data API), for every origin
// in data/cidades.yml x every destination with an `iata` in data/destinos.yml.
// Needs TRAVELPAYOUTS_TOKEN; without it the script skips cleanly.
// Usage: tsx scripts/fetch-routes.ts [outDir]   (default: data/generated)
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { loadDataset } from "../src/lib/data";
import { readRoutes, type RouteQuote } from "../src/lib/routes";
import { getJson, type Get } from "./lib/http";

/**
 * Aviasales Data API "prices for dates": cheapest round trip for a pair, in BRL.
 * The token is sent in the X-Access-Token header, never in the URL.
 */
export const PRICES_API = {
  endpoint: "https://api.travelpayouts.com/aviasales/v3/prices_for_dates",
  query: {
    currency: "brl",
    sorting: "price",
    one_way: "false",
    limit: "1",
  },
} as const;

const KEEP_DAYS = 400;

/** Counts only (no URLs, no token): lets the CLI explain an all-failed run. */
export type RouteStats = { requests: number; failures: Record<string, number> };

const responseSchema = z.object({
  success: z.boolean(),
  currency: z.string().optional(),
  data: z.array(
    z.object({
      price: z.number().positive(),
      departure_at: z.string().regex(/^\d{4}-\d{2}-\d{2}/),
    }),
  ),
});

export function buildRoutesUrl(origin: string, destination: string): string {
  const params = new URLSearchParams({
    origin,
    destination,
    ...PRICES_API.query,
  });
  return `${PRICES_API.endpoint}?${params}`;
}

async function fetchOne(
  origin: string,
  to: string,
  token: string,
  get: Get,
  today: string,
  stats?: RouteStats,
): Promise<RouteQuote | null> {
  const fail = (reason: string) => {
    if (stats) stats.failures[reason] = (stats.failures[reason] ?? 0) + 1;
    return null;
  };
  if (stats) stats.requests++;
  try {
    const body = await get(buildRoutesUrl(origin, to), {
      "X-Access-Token": token,
    });
    const parsed = responseSchema.safeParse(body);
    if (!parsed.success || !parsed.data.success) {
      return fail("unexpected response");
    }
    if (parsed.data.currency && parsed.data.currency.toLowerCase() !== "brl") {
      return fail("unexpected response");
    }
    const best = parsed.data.data[0];
    if (!best) return fail("no fare");
    return {
      to,
      priceBRL: best.price,
      departDate: best.departure_at.slice(0, 10),
      fetchedAt: today,
    };
  } catch (error) {
    // Network or HTTP failure: nothing is written for this destination.
    // Only the status ("HTTP 401") is kept; other messages are not recorded.
    const message = (error as Error).message;
    return fail(/^HTTP \d{3}$/.test(message) ? message : "request failed");
  }
}

/** Today's cheapest round trip per destination, or null (no token, or nothing usable). */
export async function fetchRoutes(
  origin: string,
  destinations: readonly string[],
  token: string | undefined,
  get: Get,
  today: string,
  stats?: RouteStats,
): Promise<RouteQuote[] | null> {
  if (!token) return null;
  const quotes: RouteQuote[] = [];
  for (const to of destinations) {
    if (to === origin) continue;
    const quote = await fetchOne(origin, to, token, get, today, stats);
    if (quote) quotes.push(quote);
  }
  return quotes.length > 0 ? quotes : null;
}

function daysBefore(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

/** Appends today's quotes, replacing same-day duplicates, and drops anything older than 400 days. */
export function mergeQuotes(
  existing: readonly RouteQuote[],
  fresh: readonly RouteQuote[],
  today: string,
): RouteQuote[] {
  const cutoff = daysBefore(today, KEEP_DAYS);
  const key = (q: RouteQuote) => `${q.to}|${q.fetchedAt}`;
  const replaced = new Set(fresh.map(key));
  return [...existing.filter((q) => !replaced.has(key(q))), ...fresh]
    .filter((q) => q.fetchedAt >= cutoff)
    .sort(
      (a, b) =>
        a.fetchedAt.localeCompare(b.fetchedAt) || a.to.localeCompare(b.to),
    );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const token = process.env.TRAVELPAYOUTS_TOKEN || undefined;
  if (!token) {
    console.log("TRAVELPAYOUTS_TOKEN not set: skipping route prices.");
  } else {
    const outDir = process.argv[2] ?? join("data", "generated");
    const today = new Date().toISOString().slice(0, 10);
    const data = loadDataset(join(process.cwd(), "data"));
    const destinations = data.destinations.flatMap((d) =>
      d.iata ? [d.iata] : [],
    );
    mkdirSync(join(outDir, "rotas"), { recursive: true });
    const stats: RouteStats = { requests: 0, failures: {} };
    let total = 0;
    for (const city of data.cities) {
      const fresh = await fetchRoutes(
        city.iata,
        destinations,
        token,
        getJson,
        today,
        stats,
      );
      if (!fresh) {
        console.log(`${city.iata}: no quotes, file left untouched.`);
        continue;
      }
      const existing = readRoutes(outDir, city.iata);
      writeFileSync(
        join(outDir, "rotas", `${city.iata}.json`),
        `${JSON.stringify(mergeQuotes(existing, fresh, today), null, 2)}\n`,
      );
      total += fresh.length;
      console.log(`${city.iata}: ${fresh.length} quotes.`);
    }
    if (total === 0) {
      // Likely a bad or expired token. Counts only, never the token.
      const detail = Object.entries(stats.failures)
        .map(([reason, n]) => `${reason} x${n}`)
        .join(", ");
      console.log(
        `::warning::Travelpayouts returned no quotes (${stats.requests} requests: ${detail || "none"}). Check TRAVELPAYOUTS_TOKEN.`,
      );
    }
  }
}
