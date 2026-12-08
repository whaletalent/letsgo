// Workflows run these scripts with plain `node` (type stripping), not tsx or
// the Next bundler. Plain node resolves only exact paths, so every relative
// import they reach must name its file, extension included; an import such as
// "./promo-dates" passes the tests (tsx) and fails in Actions.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { test } from "node:test";

const ROOT = resolve(import.meta.dirname, "..");

// Every script a workflow starts with `node`, and the child process
// publish.ts starts the same way.
const ENTRY_POINTS = [
  "scripts/publish.ts",
  "scripts/promos/publish-promos.ts",
  "scripts/images/cover.ts",
  "scripts/images/encode-cover.ts",
  "scripts/guards/check-paths.ts",
];

// Value imports and re-exports (`import type` and `export type` are erased).
const IMPORT =
  /^\s*(?:import|export)\s+(?!type\s)(?:[^'"]*?\sfrom\s+)?["'](\.{1,2}\/[^"']+)["']/gm;

// Dynamic imports resolve the same way.
const DYNAMIC = /\bimport\(\s*["'](\.{1,2}\/[^"']+)["']\s*\)/g;
// The `@/` path alias exists only for tsc and the Next bundler.
const ALIAS = /(?:\bfrom\s+|\bimport\(\s*|^\s*import\s+)["'](@\/[^"']+)["']/gm;

function relativeImports(file: string): string[] {
  const text = readFileSync(file, "utf8");
  return [...text.matchAll(IMPORT), ...text.matchAll(DYNAMIC)].map((m) => m[1]);
}

function aliasImports(file: string): string[] {
  return [...readFileSync(file, "utf8").matchAll(ALIAS)].map((m) => m[1]);
}

function unresolved(entry: string): string[] {
  const bad: string[] = [];
  const seen = new Set<string>();
  const walk = (file: string) => {
    if (seen.has(file)) return;
    seen.add(file);
    for (const spec of aliasImports(file)) {
      bad.push(`${relative(ROOT, file)} imports "${spec}" (path alias)`);
    }
    for (const spec of relativeImports(file)) {
      const target = join(dirname(file), spec);
      if (!existsSync(target)) {
        bad.push(`${relative(ROOT, file)} imports "${spec}"`);
        continue;
      }
      if (/\.ts$/.test(target)) walk(target);
    }
  };
  walk(join(ROOT, entry));
  return bad;
}

test("the plain-node list matches the workflows", () => {
  const workflows = [
    "checador",
    "manutencao",
    "pauteiro",
    "promocoes",
    "redator",
  ].map((w) => readFileSync(join(ROOT, `.github/workflows/${w}.yml`), "utf8"));
  const started = new Set(
    workflows.flatMap((w) =>
      [...w.matchAll(/\bnode (scripts\/[\w/.-]+\.ts)/g)].map((m) => m[1]),
    ),
  );
  for (const s of started) assert.ok(ENTRY_POINTS.includes(s), s);
});

for (const entry of ENTRY_POINTS) {
  test(`${entry}: every relative import names an existing file`, () => {
    assert.deepEqual(unresolved(entry), []);
  });
}

test("the check catches an import without its extension", () => {
  const spec = "./promo-dates";
  assert.ok(!existsSync(join(ROOT, "src/lib", spec)));
  assert.match(`import { isStale } from "${spec}";`, IMPORT);
});

test("the check catches a path alias and a dynamic import", () => {
  assert.match('import { x } from "@/lib/site";', ALIAS);
  ALIAS.lastIndex = 0;
  assert.match('const m = await import("./promo-dates");', DYNAMIC);
  DYNAMIC.lastIndex = 0;
});
