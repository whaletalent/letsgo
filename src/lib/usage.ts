// Measured token use per agent, from docs/usage.md (written by the usage
// report). Server-only; absent or number-less file gives [].
//
// Format that docs/usage.md must follow: a markdown table with exactly these
// columns, one row per agent, whole numbers (thousand separators `.`, `,` or
// spaces are accepted). A row with any non-numeric cell is skipped.
//
//   | Agente | Execuções | Tokens de entrada | Tokens de saída | Por artigo |
//   | --- | --- | --- | --- | --- |
//   | redator | 12 | 1.200.000 | 80.000 | 100.000 |
//
// "Por artigo" is the average tokens (input + output) per published article.
import { readFileSync } from "node:fs";
import { join } from "node:path";

export type UsageRow = {
  agent: string;
  runs: number;
  inputTokens: number;
  outputTokens: number;
  perArticle: number;
};

const HEADER = [
  "agente",
  "execuções",
  "tokens de entrada",
  "tokens de saída",
  "por artigo",
];

const cells = (line: string) =>
  line
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((c) => c.trim());

function whole(cell: string): number | null {
  const digits = cell.replace(/[.,\s_]/g, "");
  return /^\d+$/.test(digits) ? Number(digits) : null;
}

export function parseUsage(markdown: string): UsageRow[] {
  const lines = markdown.split(/\r?\n/);
  const start = lines.findIndex(
    (l) =>
      cells(l)
        .map((c) => c.toLowerCase())
        .join("|") === HEADER.join("|"),
  );
  if (start < 0) return [];
  const rows: UsageRow[] = [];
  for (const line of lines.slice(start + 2)) {
    if (!line.trim().startsWith("|")) break;
    const c = cells(line);
    const n = c.slice(1).map(whole);
    if (c.length !== 5 || !c[0] || n.some((v) => v === null)) continue;
    const [runs, inputTokens, outputTokens, perArticle] = n as number[];
    rows.push({ agent: c[0], runs, inputTokens, outputTokens, perArticle });
  }
  return rows;
}

export function readUsage(file = join(process.cwd(), "docs/usage.md")) {
  try {
    return parseUsage(readFileSync(file, "utf8"));
  } catch {
    return [];
  }
}
