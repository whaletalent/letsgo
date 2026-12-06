// Prints the changed files an agent PR may not touch and exits 1 if any.
// Files come from `git diff --name-only <base>...HEAD` or, with `-`, stdin.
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

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const base = process.argv[2];
  if (!base) {
    console.error("usage: check-paths.ts <base-ref> | -  (list on stdin)");
    process.exit(2);
  }
  const text =
    base === "-"
      ? readFileSync(0, "utf8")
      : execFileSync("git", ["diff", "--name-only", `${base}...HEAD`], {
          encoding: "utf8",
        });
  const files = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const bad = badPaths(files);
  for (const f of bad) console.log(f);
  if (bad.length > 0) {
    console.error(`check-paths: ${bad.length} path(s) outside the allowed set`);
    process.exit(1);
  }
}
