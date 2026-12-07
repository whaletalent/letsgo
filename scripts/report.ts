// Monthly Search Console report, as a Markdown issue body. Input: the two
// CSVs of a Search Console performance export (the zip holds one file per
// dimension): pages ("Top pages" / "Páginas principais") and queries ("Top
// queries" / "Consultas principais"), each with clicks and impressions, in
// English or pt-BR. Either file may be missing. No AI involved.
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(field);
      if (row.some((f) => f !== "")) rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  row.push(field);
  if (row.some((f) => f !== "")) rows.push(row);
  return rows;
}

const ALIASES = {
  page: [
    "top pages",
    "páginas principais",
    "page",
    "pages",
    "página",
    "páginas",
  ],
  query: [
    "top queries",
    "consultas principais",
    "query",
    "queries",
    "consulta",
    "consultas",
  ],
  clicks: ["clicks", "cliques"],
  impressions: ["impressions", "impressões"],
};

type Totals = { key: string; clicks: number; impressions: number };

// Counts are whole numbers; drop any thousands separator ("1.234", "1,234").
const int = (s: string | undefined) =>
  Number((s ?? "").replace(/\D/g, "")) || 0;

function totals(csv: string, keyAliases: string[], what: string): Totals[] {
  const [header, ...rows] = parseCsv(csv);
  const names = (header ?? []).map((h) => h.trim().toLowerCase());
  const find = (aliases: string[]) =>
    names.findIndex((n) => aliases.includes(n));
  const key = find(keyAliases);
  const clicks = find(ALIASES.clicks);
  const impressions = find(ALIASES.impressions);
  if (key < 0 || clicks < 0 || impressions < 0)
    throw new Error(
      `${what} CSV needs a ${what} column plus clicks and impressions`,
    );
  const map = new Map<string, Totals>();
  for (const r of rows) {
    const k = (r[key] ?? "").trim();
    if (!k) continue;
    const t = map.get(k) ?? { key: k, clicks: 0, impressions: 0 };
    t.clicks += int(r[clicks]);
    t.impressions += int(r[impressions]);
    map.set(k, t);
  }
  return [...map.values()].sort(
    (a, b) => b.clicks - a.clicks || b.impressions - a.impressions,
  );
}

// Text from search queries is untrusted: a code span stops mentions, links and
// Markdown; pipes and line breaks would break the table.
const code = (s: string) =>
  "`" +
  s
    .replace(/[`\r\n]/g, " ")
    .replace(/\|/g, "\\|")
    .trim() +
  "`";
const pct = (t: Totals) =>
  t.impressions ? `${((t.clicks / t.impressions) * 100).toFixed(1)} %` : "-";

function table(title: string, label: string, items: Totals[]): string[] {
  const lines = [`## ${title}`, ""];
  if (!items.length) return [...lines, "Nada neste período.", ""];
  lines.push(
    `| ${label} | Cliques | Impressões | CTR |`,
    "| --- | ---: | ---: | ---: |",
  );
  for (const t of items)
    lines.push(
      `| ${code(t.key)} | ${t.clicks} | ${t.impressions} | ${pct(t)} |`,
    );
  return [...lines, ""];
}

export function monthlyReport(input: {
  pages?: string | null;
  queries?: string | null;
}): string {
  if (!input.pages && !input.queries)
    throw new Error("need the pages CSV, the queries CSV or both");
  const out = ["# Relatório mensal do Search Console", ""];
  if (input.pages) {
    const pages = totals(input.pages, ALIASES.page, "page");
    out.push(
      ...table("Páginas com mais cliques", "Página", pages.slice(0, 10)),
    );
    const low = pages
      .filter((t) => t.impressions > 100 && t.clicks / t.impressions < 0.01)
      .sort((a, b) => b.impressions - a.impressions);
    out.push(
      ...table("CTR baixo (impressões > 100, CTR < 1 %)", "Página", low),
    );
  } else out.push("## Páginas", "", "Sem o arquivo de páginas.", "");
  if (input.queries)
    out.push(
      ...table(
        "Consultas com mais cliques",
        "Consulta",
        totals(input.queries, ALIASES.query, "query").slice(0, 10),
      ),
    );
  else out.push("## Consultas", "", "Sem o arquivo de consultas.", "");
  return out.join("\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  // Usage: report.ts <pages.csv> <queries.csv>; a missing file is skipped.
  const [pagesPath, queriesPath] = process.argv.slice(2);
  const read = (p?: string) =>
    p && existsSync(p) ? readFileSync(p, "utf8") : null;
  const pages = read(pagesPath);
  const queries = read(queriesPath);
  if (!pages && !queries) {
    console.error("report: no Search Console CSV found");
    process.exit(2);
  }
  console.log(monthlyReport({ pages, queries }));
}
