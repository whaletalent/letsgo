// Daily PTAX (USD sell rate) from the official Banco Central Olinda API.
// Usage: tsx scripts/fetch-ptax.ts [outDir]   (default: data/generated)
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { getJson, type Get } from "./lib/http";

const ENDPOINT =
  "https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoDolarDia(dataCotacao=@dataCotacao)";
const MAX_DAYS_BACK = 7;

const responseSchema = z.object({
  value: z.array(z.object({ cotacaoVenda: z.number().positive() })),
});

/** The exact URL queried for a date; also stored as the file's `source`. */
export function ptaxUrl(date: string): string {
  const [y, m, d] = date.split("-");
  return `${ENDPOINT}?@dataCotacao='${m}-${d}-${y}'&$format=json`;
}

function previousDay(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/** Latest PTAX sell rate on or before `today`, walking back over weekends and holidays. */
export async function fetchPtax(
  today: string,
  get: Get,
): Promise<{ rate: number; date: string }> {
  let date = today;
  for (let i = 0; i < MAX_DAYS_BACK; i++) {
    const parsed = responseSchema.safeParse(await get(ptaxUrl(date)));
    if (!parsed.success) throw new Error("Unexpected PTAX response shape");
    const first = parsed.data.value[0];
    if (first) return { rate: first.cotacaoVenda, date };
    date = previousDay(date);
  }
  throw new Error(`No PTAX in ${MAX_DAYS_BACK} days`);
}

/** The data/generated/ptax.json document (matches ptaxSchema in src/lib/data.ts). */
export function buildPtaxFile(q: { rate: number; date: string }) {
  return {
    rate: q.rate,
    date: q.date,
    source: ptaxUrl(q.date),
    verified: true,
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const outDir = process.argv[2] ?? join("data", "generated");
  const today = new Date().toISOString().slice(0, 10);
  const quote = await fetchPtax(today, getJson);
  // Written only after a successful fetch: a failure leaves the old file alone.
  mkdirSync(outDir, { recursive: true });
  writeFileSync(
    join(outDir, "ptax.json"),
    `${JSON.stringify(buildPtaxFile(quote), null, 2)}\n`,
  );
  console.log(`PTAX ${quote.date}: ${quote.rate}`);
}
