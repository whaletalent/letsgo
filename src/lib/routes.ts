// Price quotes per route, written daily by scripts/fetch-routes.ts into
// data/generated/rotas/<origin iata>.json (kept on the `dados` branch).
// Server-only: uses node:fs, so never import it from a client component.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const routeQuoteSchema = z
  .object({
    to: z.string().regex(/^[A-Z]{3}$/),
    priceBRL: z.number().positive(),
    departDate: isoDate,
    fetchedAt: isoDate,
  })
  .strict();

export const routeQuotesSchema = z.array(routeQuoteSchema);

export type RouteQuote = z.infer<typeof routeQuoteSchema>;

/**
 * Reads the quotes for an origin. Absent file: `[]` (no data yet).
 * A corrupt file throws, so the build fails loudly instead of hiding it.
 */
export function readRoutes(generatedDir: string, iata: string): RouteQuote[] {
  const file = `rotas/${iata}.json`;
  let text: string;
  try {
    text = readFileSync(join(generatedDir, file), "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
  try {
    return routeQuotesSchema.parse(JSON.parse(text));
  } catch (error) {
    throw new Error(`${file}: ${(error as Error).message}`, { cause: error });
  }
}

export function getRoutes(iata: string): RouteQuote[] {
  return readRoutes(join(process.cwd(), "data", "generated"), iata);
}
