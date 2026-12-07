// Prints the changed files an agent PR may not touch and exits 1 if any.
// Files come from `git diff --raw <base>...HEAD` or, with `-`, stdin.
// Self-contained on purpose: CI runs this single file from the base revision
// with plain Node, so it may import node built-ins only.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export function badPaths(
  files: string[],
  allow: string[] = ["content/", "data/"],
): string[] {
  return files.filter(
    (f) =>
      f.startsWith("data/generated/") || !allow.some((a) => f.startsWith(a)),
  );
}

export type Change = { path: string; mode: string };

// `git diff --raw --no-renames -z`: ":old new oldsha newsha status\0path\0".
// With renames off a move shows as a delete of the old path plus an add of
// the new one, so neither side can hide.
export function changedEntries(
  base: string,
  cwd?: string,
  head = "HEAD",
): Change[] {
  const out = execFileSync(
    "git",
    ["diff", "--raw", "--no-renames", "-z", `${base}...${head}`],
    { encoding: "utf8", cwd, maxBuffer: 64 * 1024 * 1024 },
  );
  const parts = out.split("\0");
  const entries: Change[] = [];
  for (let i = 0; i + 1 < parts.length; i += 2) {
    const meta = (parts[i] as string).split(" ");
    const mode = meta[1] ?? "";
    entries.push({ path: parts[i + 1] as string, mode });
  }
  return entries;
}

// Symlinks (120000) and submodules (160000) are refused anywhere.
export function badChanges(entries: Change[]): string[] {
  const badMode = new Set(
    entries
      .filter((e) => e.mode === "120000" || e.mode === "160000")
      .map((e) => e.path),
  );
  return entries
    .map((e) => e.path)
    .filter((p, i, all) => all.indexOf(p) === i)
    .filter((p) => badMode.has(p) || badPaths([p]).length > 0);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const base = process.argv[2];
  if (!base) {
    console.error("usage: check-paths.ts <base-ref> | -  (list on stdin)");
    process.exit(2);
  }
  const bad =
    base === "-"
      ? badPaths(
          readFileSync(0, "utf8")
            .split("\n")
            .map((l) => l.trim())
            .filter(Boolean),
        )
      : badChanges(changedEntries(base));
  for (const f of bad) console.log(f);
  if (bad.length > 0) {
    console.error(`check-paths: ${bad.length} path(s) not allowed`);
    process.exit(1);
  }
}
