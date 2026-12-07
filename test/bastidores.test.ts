import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { parseAgent, readAgents, splitCannot } from "../src/lib/agents";
import { parseUsage, readUsage } from "../src/lib/usage";

test("splitCannot separates the trailing enforcement tag", () => {
  assert.deepEqual(
    splitCannot("approve pull requests (enforced by the publish job; a human)"),
    {
      text: "approve pull requests",
      tag: "enforced by the publish job; a human",
    },
  );
  assert.deepEqual(splitCannot("delete content (instruction)"), {
    text: "delete content",
    tag: "instruction",
  });
  assert.deepEqual(splitCannot("no tag here"), {
    text: "no tag here",
    tag: "",
  });
});

test("parseAgent keeps model and cannot, and never exposes tools", () => {
  const a = parseAgent(
    "checador",
    "---\nname: checador\ndescription: x\nmodel: sonnet\ntools: Read, Write\ncannot:\n  - approve (instruction)\ncannot_pt:\n  - approve (instruction)\n---\nbody",
  );
  assert.equal(a.model, "sonnet");
  assert.deepEqual(a.cannot, [{ text: "approve", tag: "instruction" }]);
  assert.equal("tools" in a, false);
});

test("readAgents reads the real definitions, four agents with cannot items", () => {
  const agents = readAgents();
  assert.deepEqual(
    agents.map((a) => a.slug),
    ["pauteiro", "redator", "checador", "manutencao"],
  );
  for (const a of agents) {
    assert.ok(a.model.length > 0, a.slug);
    assert.ok(a.cannot.length > 0, a.slug);
  }
});

const TABLE = `# Uso

| Agente | Execuções | Tokens de entrada | Tokens de saída | Por artigo |
| --- | --- | --- | --- | --- |
| redator | 12 | 1.200.000 | 80.000 | 100.000 |
| checador | 12 | 300.000 | 20.000 | 26.667 |
`;

test("parseUsage reads the markdown table", () => {
  const rows = parseUsage(TABLE);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[0], {
    agent: "redator",
    runs: 12,
    inputTokens: 1_200_000,
    outputTokens: 80_000,
    perArticle: 100_000,
  });
});

test("parseUsage gives [] for missing numbers or other tables", () => {
  assert.deepEqual(parseUsage(""), []);
  assert.deepEqual(parseUsage("| a | b |\n| - | - |\n| 1 | 2 |"), []);
  assert.deepEqual(
    parseUsage(
      "| Agente | Execuções | Tokens de entrada | Tokens de saída | Por artigo |\n| - | - | - | - | - |\n| redator | – | – | – | – |",
    ),
    [],
  );
});

test("readUsage returns [] when the file is absent", () => {
  assert.deepEqual(readUsage(join(tmpdir(), "does-not-exist-usage.md")), []);
  const dir = mkdtempSync(join(tmpdir(), "usage-"));
  const file = join(dir, "usage.md");
  writeFileSync(file, TABLE);
  assert.equal(readUsage(file).length, 2);
});
