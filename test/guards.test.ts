import assert from "node:assert/strict";
import { test } from "node:test";
import { isAdmin } from "../scripts/guards/is-admin";
import { underCap } from "../scripts/guards/pr-cap";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import {
  badChanges,
  badPaths,
  changedEntries,
} from "../scripts/guards/check-paths";

const BOT = "letsgo-blog-bot[bot]";
const today = "2027-01-05";

test("isAdmin is true only for admin", () => {
  assert.equal(isAdmin("admin"), true);
  assert.equal(isAdmin("write"), false);
  assert.equal(isAdmin("maintain"), false);
  assert.equal(isAdmin(""), false);
});

test("underCap blocks at the cap", () => {
  const two = [
    { createdAt: `${today}T01:00:00Z`, author: BOT },
    { createdAt: `${today}T02:00:00Z`, author: BOT },
  ];
  assert.equal(underCap(two, BOT, today), false);
  assert.equal(underCap(two.slice(0, 1), BOT, today), true);
  assert.equal(underCap(two, BOT, today, 3), true);
});

test("underCap ignores other authors and other days", () => {
  const prs = [
    { createdAt: `${today}T01:00:00Z`, author: "someone" },
    { createdAt: `${today}T02:00:00Z`, author: "someone" },
    { createdAt: "2027-01-04T23:59:59Z", author: BOT },
    { createdAt: "2027-01-06T00:00:00Z", author: BOT },
  ];
  assert.equal(underCap(prs, BOT, today), true);
});

test("badPaths flags files outside content/ and data/", () => {
  assert.deepEqual(
    badPaths([
      "content/guias/a.mdx",
      ".github/workflows/x.yml",
      "data/generated/ptax.json",
    ]),
    [".github/workflows/x.yml", "data/generated/ptax.json"],
  );
});

test("badPaths allows data/destinos.yml", () => {
  assert.deepEqual(badPaths(["data/destinos.yml"]), []);
});

test("changedEntries and badChanges catch renames, deletions, symlinks and submodules", () => {
  const dir = mkdtempSync(join(tmpdir(), "guards-"));
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd: dir, encoding: "utf8" });
  git("init", "-q", "-b", "main");
  git("config", "user.email", "t@example.com");
  git("config", "user.name", "t");
  git("config", "commit.gpgsign", "false");
  mkdirSync(join(dir, ".github/workflows"), { recursive: true });
  mkdirSync(join(dir, "content"));
  writeFileSync(join(dir, ".github/workflows/ci.yml"), "name: ci\n".repeat(20));
  writeFileSync(
    join(dir, ".github/workflows/old.yml"),
    "name: old\n".repeat(20),
  );
  git("add", "-A");
  git("commit", "-qm", "base");
  git("checkout", "-q", "-b", "attack");
  git("mv", ".github/workflows/ci.yml", "content/ci.yml");
  git("rm", "-q", ".github/workflows/old.yml");
  symlinkSync("../../etc/passwd", join(dir, "content/link.mdx"));
  git("add", "-A");
  git("commit", "-qm", "attack");
  const entries = changedEntries("main", dir);
  const bad = badChanges(entries);
  assert.deepEqual(bad, [
    ".github/workflows/ci.yml",
    ".github/workflows/old.yml",
    "content/link.mdx",
  ]);
  // The new path alone looks clean: the rename bypass needs the old path too.
  assert.equal(
    entries.some((e) => e.path === "content/ci.yml"),
    true,
  );
});

test("badChanges rejects symlink and submodule modes anywhere", () => {
  assert.deepEqual(
    badChanges([
      { path: "content/a.mdx", mode: "100644" },
      { path: "content/l.mdx", mode: "120000" },
      { path: "data/sub", mode: "160000" },
    ]),
    ["content/l.mdx", "data/sub"],
  );
});

// The one exception: an agent PR from agent/<n>-<slug> may add its own cover,
// public/ilustracoes/posts/<slug>.jpg, a small JPEG added as a regular file.
const COVER = "public/ilustracoes/posts/como-juntar.jpg";
const HEAD = "agent/12-como-juntar";
const JPEG = Buffer.concat([
  Buffer.from([0xff, 0xd8, 0xff]),
  Buffer.alloc(1000),
]);

// A repo whose main has `base` files and whose HEAD branch adds `files`
// (a string value starting with "->" is a symlink target).
function coverRepo(
  files: Record<string, Buffer | string>,
  base: Record<string, Buffer | string> = {},
): string {
  const dir = mkdtempSync(join(tmpdir(), "guards-cover-"));
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd: dir, encoding: "utf8" });
  const write = (all: Record<string, Buffer | string>) => {
    for (const [path, data] of Object.entries(all)) {
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      if (typeof data === "string" && data.startsWith("->"))
        symlinkSync(data.slice(2), join(dir, path));
      else writeFileSync(join(dir, path), data);
    }
  };
  git("init", "-q", "-b", "main");
  git("config", "user.email", "t@example.com");
  git("config", "user.name", "t");
  git("config", "commit.gpgsign", "false");
  write({ "content/a.mdx": "a\n", ...base });
  git("add", "-A");
  git("commit", "-qm", "base");
  git("checkout", "-q", "-b", HEAD);
  write({ "content/b.mdx": "b\n", ...files });
  git("add", "-A");
  git("commit", "-qm", "post");
  return dir;
}

const bad = (dir: string) =>
  badChanges(changedEntries("main", dir), { headRef: HEAD, cwd: dir });

test("check-paths: an agent PR may add its own cover", () => {
  assert.deepEqual(bad(coverRepo({ [COVER]: JPEG })), []);
  // Without the head ref (or from publish) there is no exception.
  const dir = coverRepo({ [COVER]: JPEG });
  assert.deepEqual(badChanges(changedEntries("main", dir)), [COVER]);
});

test("check-paths: anything but exactly that new small JPEG is refused", () => {
  const png = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");
  const big = Buffer.concat([JPEG, Buffer.alloc(400 * 1024)]);
  const other = "public/ilustracoes/posts/outro.jpg";
  const nested = "public/ilustracoes/posts/como-juntar/como-juntar.jpg";
  assert.deepEqual(bad(coverRepo({ [other]: JPEG })), [other]);
  assert.deepEqual(bad(coverRepo({ [COVER]: JPEG, [other]: JPEG })), [other]);
  assert.deepEqual(bad(coverRepo({ [COVER]: JPEG }, { [COVER]: "old" })), [
    COVER,
  ]);
  assert.deepEqual(bad(coverRepo({ [COVER]: png })), [COVER]);
  assert.deepEqual(bad(coverRepo({ [COVER]: big })), [COVER]);
  assert.deepEqual(bad(coverRepo({ [COVER]: "->../../../etc/passwd" })), [
    COVER,
  ]);
  assert.deepEqual(bad(coverRepo({ [nested]: JPEG })), [nested]);
  assert.deepEqual(bad(coverRepo({ "public/x.jpg": JPEG })), ["public/x.jpg"]);
});

test("check-paths: only agent/<n>-<slug> heads get the exception", () => {
  const dir = coverRepo({ [COVER]: JPEG });
  for (const ref of [
    "feat/como-juntar",
    "agent/manutencao-2027-01",
    "agent/como-juntar",
    "agent/12-como-juntar/x",
    "agent/12-outro",
    "",
    undefined,
  ])
    assert.deepEqual(
      badChanges(changedEntries("main", dir), { headRef: ref, cwd: dir }),
      [COVER],
      String(ref),
    );
});

// CI runs the file alone with plain node and the head ref in HEAD_REF.
test("check-paths CLI reads the head ref from HEAD_REF", () => {
  const dir = coverRepo({ [COVER]: JPEG });
  const script = resolve("scripts/guards/check-paths.ts");
  const run = (env: Record<string, string>) =>
    spawnSync(process.execPath, [script, "main"], {
      cwd: dir,
      encoding: "utf8",
      env: { NODE_ENV: "test", PATH: process.env.PATH, ...env },
    });
  assert.equal(run({ HEAD_REF: HEAD }).status, 0);
  const without = run({});
  assert.equal(without.status, 1);
  assert.equal(without.stdout.trim(), COVER);
  // The stdin list has no exception.
  const stdin = spawnSync(process.execPath, [script, "-"], {
    cwd: dir,
    encoding: "utf8",
    input: `${COVER}\n`,
    env: { NODE_ENV: "test", PATH: process.env.PATH, HEAD_REF: HEAD },
  });
  assert.equal(stdin.status, 1);
});
