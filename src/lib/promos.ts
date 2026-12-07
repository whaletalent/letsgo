// Promo cards for the home rail, collected by the pauteiro agent and written
// to data/generated/promocoes.json (kept on the `dados` branch).
// Server-only: uses node:fs, so client components may only `import type`.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";

// A real calendar date: parsed as UTC and formatted back, it must match.
const isRealDate = (d: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const t = Date.parse(`${d}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === d;
};
const isoDate = z.string().refine(isRealDate, "not a real calendar date");

export const promoSchema = z
  .object({
    title: z.string().min(3).max(40),
    highlight: z.string().min(3).max(40),
    url: z.string().url().startsWith("https://"),
    source: z.string().min(1),
    checkedAt: isoDate,
    validUntil: isoDate.optional(),
  })
  .strict();

export const promoFileSchema = z
  .object({
    updatedAt: isoDate,
    items: z.array(promoSchema).max(8),
  })
  .strict();

export type Promo = z.infer<typeof promoSchema>;
export type PromoFile = z.infer<typeof promoFileSchema>;

const FILE = "promocoes.json";
const MAX_AGE_DAYS = 7;

const DAY_MS = 86_400_000;
const dayNumber = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / DAY_MS;

/**
 * Reads the promo cards. Absent file: `null`. A corrupt file throws, so the
 * build fails loudly. Items past `validUntil` are dropped; `null` when the
 * file is more than 7 days old or no item is left. Dates are `YYYY-MM-DD`.
 */
export function readPromos(
  generatedDir: string,
  today: string,
): { promos: Promo[]; updatedAt: string } | null {
  let text: string;
  try {
    text = readFileSync(join(generatedDir, FILE), "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
  let file: PromoFile;
  try {
    file = promoFileSchema.parse(JSON.parse(text));
  } catch (error) {
    throw new Error(`${FILE}: ${(error as Error).message}`, { cause: error });
  }
  // Fail closed: a NaN age (invalid `today`) counts as stale.
  const age = dayNumber(today) - dayNumber(file.updatedAt);
  if (!(age <= MAX_AGE_DAYS)) return null;
  const promos = file.items.filter(
    (p) => !p.validUntil || p.validUntil >= today,
  );
  if (promos.length === 0) return null;
  return { promos, updatedAt: file.updatedAt };
}

export function generatedDir(): string {
  return (
    process.env.LETSGO_GENERATED_DIR || join(process.cwd(), "data", "generated")
  );
}

/**
 * The date the site is built on, `YYYY-MM-DD` UTC. `LETSGO_TODAY` overrides
 * it (test-only, so the e2e fixture never goes stale); an invalid value
 * throws instead of falling back.
 */
export function buildDate(
  env: Record<string, string | undefined> = process.env,
  now: Date = new Date(),
): string {
  const forced = env.LETSGO_TODAY;
  if (forced) {
    if (!isRealDate(forced)) {
      throw new Error(
        `LETSGO_TODAY must be a YYYY-MM-DD date, got "${forced}"`,
      );
    }
    return forced;
  }
  return now.toISOString().slice(0, 10);
}
