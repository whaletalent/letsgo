// Token usage of one agent run, for the job summary. Reads the execution log
// that anthropics/claude-code-action writes (output `execution_file`): a JSON
// array of Claude Agent SDK messages. Assistant messages carry
// `message.usage`; the SDK can emit one message per content block with the
// same `message.id`, so usage is counted once per id (last copy wins).
// Never throws: a missing or invalid log gives zeros.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export type Usage = {
  turns: number;
  inputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  outputTokens: number;
  model: string;
};

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const count = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;

export function usageSummary(execution: unknown): Usage {
  const total: Usage = {
    turns: 0,
    inputTokens: 0,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
    outputTokens: 0,
    model: "",
  };
  if (!Array.isArray(execution)) return total;

  const byId = new Map<string, Obj>();
  const models: string[] = [];
  let initModel = "";
  let anonymous = 0;
  for (const m of execution) {
    if (!isObj(m)) continue;
    if (m.type === "system" && m.subtype === "init") {
      if (typeof m.model === "string") initModel = m.model;
      continue;
    }
    if (m.type !== "assistant" || !isObj(m.message)) continue;
    const msg = m.message;
    if (!isObj(msg.usage)) continue;
    if (typeof msg.model === "string") models.push(msg.model);
    const id = typeof msg.id === "string" ? msg.id : `#${anonymous++}`;
    byId.set(id, msg.usage);
  }

  for (const u of byId.values()) {
    total.turns += 1;
    total.inputTokens += count(u.input_tokens);
    total.cacheReadTokens += count(u.cache_read_input_tokens);
    total.cacheWriteTokens += count(u.cache_creation_input_tokens);
    total.outputTokens += count(u.output_tokens);
  }
  if (total.turns > 0) total.model = initModel || models[0] || "";
  return total;
}

export function readExecutionFile(path: string): unknown {
  if (!path) return undefined;
  try {
    return JSON.parse(readFileSync(path, "utf8")) as unknown;
  } catch {
    return undefined;
  }
}

// Model names come from the log; keep them to plain characters in the table.
const cell = (s: string) => s.replace(/[^\w.:@/-]/g, "_") || "-";

export function renderSummary(u: Usage): string {
  return [
    "## Agent usage",
    "",
    "| | |",
    "| --- | --- |",
    `| Turns | ${u.turns} |`,
    `| Input tokens | ${u.inputTokens} |`,
    `| Cache read tokens | ${u.cacheReadTokens} |`,
    `| Cache write tokens | ${u.cacheWriteTokens} |`,
    `| Output tokens | ${u.outputTokens} |`,
    `| Model | ${cell(u.model)} |`,
    "",
  ].join("\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const path = process.argv[2] ?? process.env.EXECUTION_FILE ?? "";
  console.log(renderSummary(usageSummary(readExecutionFile(path))));
}
