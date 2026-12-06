// Monthly Search Console report, as a Markdown issue body. Input: a CSV
// export with a page and/or query column plus clicks and impressions
// (`page,query,clicks,impressions,…`, or a Search Console "Top pages" /
// "Top queries" export). No AI involved.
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
    "page",
    "pages",
    "top pages",
    "página",
    "páginas",
    "páginas principais",
  ],
  query: [
    "query",
    "queries",
    "top queries",
    "consulta",
    "consultas",
    "consultas principais",
  ],
  clicks: ["clicks", "cliques"],
  impressions: ["impressions", "impressões"],
};

type Totals = { key: string; clicks: number; impressions: number };

function aggregate(
  rows: string[][],
  col: number,
  clicks: number,
  impressions: number,
): Totals[] {
  const map = new Map<string, Totals>();
  for (const r of rows) {
    const key = (r[col] ?? "").trim();
    if (!key) continue;
    const t = map.get(key) ?? { key, clicks: 0, impressions: 0 };
    t.clicks += Number(r[clicks]) || 0;
    t.impressions += Number(r[impressions]) || 0;
    map.set(key, t);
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

export function monthlyReport(csv: string): string {
  const [header, ...rows] = parseCsv(csv);
  const names = (header ?? []).map((h) => h.trim().toLowerCase());
  const find = (aliases: string[]) =>
    names.findIndex((n) => aliases.includes(n));
  const page = find(ALIASES.page);
  const query = find(ALIASES.query);
  const clicks = find(ALIASES.clicks);
  const impressions = find(ALIASES.impressions);
  if (clicks < 0 || impressions < 0 || (page < 0 && query < 0))
    throw new Error(
      "CSV needs a page or query column plus clicks and impressions",
    );

  const out = ["# Relatório mensal do Search Console", ""];
  if (page >= 0) {
    const pages = aggregate(rows, page, clicks, impressions);
    out.push(
      ...table("Páginas com mais cliques", "Página", pages.slice(0, 10)),
    );
    const low = pages
      .filter((t) => t.impressions > 100 && t.clicks / t.impressions < 0.01)
      .sort((a, b) => b.impressions - a.impressions);
    out.push(
      ...table("CTR baixo (impressões > 100, CTR < 1 %)", "Página", low),
    );
  }
  if (query >= 0)
    out.push(
      ...table(
        "Consultas com mais cliques",
        "Consulta",
        aggregate(rows, query, clicks, impressions).slice(0, 10),
      ),
    );
  return out.join("\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const path = process.argv[2] ?? "reports/search-console.csv";
  if (!existsSync(path)) {
    console.error(`report: ${path} not found`);
    process.exit(2);
  }
  console.log(monthlyReport(readFileSync(path, "utf8")));
}
