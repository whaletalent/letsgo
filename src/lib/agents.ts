// Reads the agent definitions in .claude/agents/*.md at build time, so the
// Bastidores page cannot drift from the real configuration. Server-only.
// Only `model` and `cannot_pt` (as `cannot`) are exposed: `tools` is deliberately dropped.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";

export const AGENT_SLUGS = ["pauteiro", "redator", "checador", "manutencao"];

export type Cannot = { text: string; tag: string };
export type AgentDef = {
  slug: string;
  name: string;
  model: string;
  cannot: Cannot[];
};

/** "do X (enforced by Y)" -> { text: "do X", tag: "enforced by Y" }. */
export function splitCannot(item: string): Cannot {
  const m = /^(.*?)\s*\(([^()]*)\)\s*$/s.exec(item.trim());
  return m ? { text: m[1], tag: m[2] } : { text: item.trim(), tag: "" };
}

export function parseAgent(slug: string, source: string): AgentDef {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(source);
  if (!m) throw new Error(`${slug}: no frontmatter`);
  const fm = parse(m[1]) as Record<string, unknown>;
  // The public page shows the pt-BR list; `cannot` (English) stays the
  // reference for the agent itself.
  const cannot = Array.isArray(fm.cannot_pt) ? fm.cannot_pt.map(String) : [];
  return {
    slug,
    name: typeof fm.name === "string" ? fm.name : slug,
    model: typeof fm.model === "string" ? fm.model : "",
    cannot: cannot.map(splitCannot),
  };
}

export function readAgents(dir = join(process.cwd(), ".claude/agents")) {
  return AGENT_SLUGS.map((slug) =>
    parseAgent(slug, readFileSync(join(dir, `${slug}.md`), "utf8")),
  );
}
