// Validates the promos the pauteiro agent wrote and link-checks them, so only
// reachable https cards reach the site. Runs in the publish job on agent
// output, so every value is untrusted: the agent never sets `source` or
// `checkedAt` (both are refused), URLs go through the SSRF guard in
// fetch-sources (every redirect hop re-checked). Only the top-level shape
// (`{ items: [...] }`, at most 12) fails the run; an item that breaks the
// strict item schema is dropped on its own, as is any that fails a link check.
//
// usage: publish-promos.ts <agent json> <out json>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import {
  isBlockedUrl,
  realGet,
  type GetPage,
} from "../context/fetch-sources.ts";
import {
  buildDate,
  promoFileSchema,
  promoSchema,
  type Promo,
} from "../../src/lib/promos.ts";

const MAX_IN = 12;
const MAX_OUT = 8;

export const agentItemSchema = promoSchema
  .pick({ title: true, highlight: true, url: true, validUntil: true })
  .strict();

/** The top-level shape only; items are validated one by one afterwards. */
export const agentPromosSchema = z
  .object({ items: z.array(z.unknown()).max(MAX_IN) })
  .strict();

type AgentItem = z.infer<typeof agentItemSchema>;

function httpsHost(raw: string): string | undefined {
  try {
    const u = new URL(raw);
    return u.protocol === "https:" ? u.hostname : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Link-checks the items one by one (sequentially, so the first survivors in
 * the agent's order win). Never throws: a blocked URL, bad status, redirect to
 * http, thrown fetch or duplicate final URL just drops that item.
 */
export async function checkPromos(
  items: AgentItem[],
  get: GetPage,
  today: string,
): Promise<Promo[]> {
  const out: Promo[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    if (out.length >= MAX_OUT) break;
    if (item.validUntil && item.validUntil < today) continue;
    if (isBlockedUrl(item.url)) continue;
    let page;
    try {
      page = await get(item.url);
    } catch {
      continue;
    }
    if (page.status < 200 || page.status > 299) continue;
    const finalUrl = page.url ?? item.url;
    if (isBlockedUrl(finalUrl)) continue;
    const host = httpsHost(finalUrl);
    if (!host) continue;
    if (seen.has(finalUrl)) continue;
    seen.add(finalUrl);
    const source = host.toLowerCase().replace(/^www\./, "");
    out.push({
      title: item.title,
      highlight: item.highlight,
      url: finalUrl,
      source,
      checkedAt: today,
      ...(item.validUntil ? { validUntil: item.validUntil } : {}),
    });
  }
  return out;
}

/** The CLI body, with its dependencies injected. Returns the exit code. */
export async function runPublishPromos(
  inPath: string,
  outPath: string,
  deps: { get: GetPage; today: string },
): Promise<number> {
  let agent;
  try {
    agent = agentPromosSchema.parse(JSON.parse(readFileSync(inPath, "utf8")));
  } catch (error) {
    console.error(
      `publish-promos: invalid agent file ${inPath}: ${(error as Error).message}`,
    );
    return 1;
  }
  const valid: AgentItem[] = [];
  for (const raw of agent.items) {
    const r = agentItemSchema.safeParse(raw);
    if (r.success) valid.push(r.data);
  }
  const dropped = agent.items.length - valid.length;
  if (dropped > 0) {
    console.log(`publish-promos: ${dropped} invalid item(s) dropped.`);
  }
  const items = await checkPromos(valid, deps.get, deps.today);
  if (items.length === 0) {
    console.log("publish-promos: no promo survived; nothing written.");
    return 0;
  }
  const file = promoFileSchema.parse({ updatedAt: deps.today, items });
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, `${JSON.stringify(file, null, 2)}\n`);
  console.log(`publish-promos: wrote ${items.length} promo(s) to ${outPath}.`);
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [inPath, outPath] = process.argv.slice(2);
  if (!inPath || !outPath) {
    console.error("usage: publish-promos.ts <agent json> <out json>");
    process.exit(2);
  }
  process.exit(
    await runPublishPromos(inPath, outPath, {
      get: realGet,
      today: buildDate(),
    }),
  );
}
