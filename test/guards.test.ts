import assert from "node:assert/strict";
import { test } from "node:test";
import { isAdmin } from "../scripts/guards/is-admin";
import { underCap } from "../scripts/guards/pr-cap";
import { badPaths } from "../scripts/guards/check-paths";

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
