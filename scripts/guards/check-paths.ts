// Prints the changed files an agent PR may not touch and exits 1 if any.
// Files come from `git diff --raw <base>...HEAD` or, with `-`, stdin.
// HEAD_REF (the PR's head branch) enables the one exception, the post's own
// cover; the stdin list gets no exception.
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

// status is git's letter (A, M, D, T…); sha is the new blob.
export type Change = {
  path: string;
  mode: string;
  status?: string;
  sha?: string;
};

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
    ["diff", "--raw", "--no-abbrev", "--no-renames", "-z", `${base}...${head}`],
    { encoding: "utf8", cwd, maxBuffer: 64 * 1024 * 1024 },
  );
  const parts = out.split("\0");
  const entries: Change[] = [];
  for (let i = 0; i + 1 < parts.length; i += 2) {
    const meta = (parts[i] as string).split(" ");
    entries.push({
      path: parts[i + 1] as string,
      mode: meta[1] ?? "",
      sha: meta[3] ?? "",
      status: meta[4] ?? "",
    });
  }
  return entries;
}

// Same rule as publish.ts: lowercase words joined by single hyphens, at most
// 60 characters.
const SLUG = "(?=[a-z0-9-]{1,60}$)[a-z0-9]+(?:-[a-z0-9]+)*";
const AGENT_HEAD = new RegExp(`^agent/[1-9][0-9]*-(${SLUG})$`);
const COVER_MAX = 400 * 1024;

// The post's cover, public/ilustracoes/posts/<slug>.jpg, with <slug> from an
// agent/<n>-<slug> head; undefined for any other head.
export function coverPath(headRef?: string): string | undefined {
  const slug = headRef ? AGENT_HEAD.exec(headRef)?.[1] : undefined;
  return slug ? `public/ilustracoes/posts/${slug}.jpg` : undefined;
}

// The cover may only be added (not changed), as a regular file, a JPEG of
// at most 400 KB, read from the object store.
function okCover(e: Change, cwd?: string): boolean {
  if (e.status !== "A" || e.mode !== "100644") return false;
  if (!e.sha || !/^[0-9a-f]{40}([0-9a-f]{24})?$/.test(e.sha)) return false;
  try {
    const size = Number(
      execFileSync("git", ["cat-file", "-s", e.sha], {
        cwd,
        encoding: "utf8",
      }).trim(),
    );
    if (!(size > 3 && size <= COVER_MAX)) return false;
    const blob = execFileSync("git", ["cat-file", "blob", e.sha], {
      cwd,
      maxBuffer: COVER_MAX + 1024,
    });
    return blob[0] === 0xff && blob[1] === 0xd8 && blob[2] === 0xff;
  } catch {
    return false;
  }
}

// Symlinks (120000) and submodules (160000) are refused anywhere. With the
// head ref of an agent/<n>-<slug> PR, its own cover is allowed (okCover).
export function badChanges(
  entries: Change[],
  cover?: { headRef?: string; cwd?: string },
): string[] {
  const allowed = coverPath(cover?.headRef);
  const covers = entries.filter((e) => e.path === allowed);
  const coverOk =
    covers.length === 1 && okCover(covers[0] as Change, cover?.cwd);
  const badMode = new Set(
    entries
      .filter((e) => e.mode === "120000" || e.mode === "160000")
      .map((e) => e.path),
  );
  return entries
    .map((e) => e.path)
    .filter((p, i, all) => all.indexOf(p) === i)
    .filter((p) => !(coverOk && p === allowed))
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
      : badChanges(changedEntries(base), { headRef: process.env.HEAD_REF });
  for (const f of bad) console.log(f);
  if (bad.length > 0) {
    console.error(`check-paths: ${bad.length} path(s) not allowed`);
    process.exit(1);
  }
}
