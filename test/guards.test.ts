import assert from "node:assert/strict";
import { test } from "node:test";
import { isAdmin } from "../scripts/guards/is-admin";
import { underCap } from "../scripts/guards/pr-cap";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  badChanges,
  badPaths,
  changedEntries,
} from "../scripts/guards/check-paths";

const BOT = "letsgo-bot[bot]";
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
