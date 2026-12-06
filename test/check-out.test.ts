import assert from "node:assert/strict";
import { test } from "node:test";
import { checkOut } from "../scripts/check-out";

test("flags root-relative links outside the base path", () => {
  const bad = checkOut("test/fixtures/out-bad", "/letsgo");
  assert.equal(bad.length, 1);
  assert.match(bad[0], /index\.html:\/blog\//);
});

test("accepts links under the base path and ignores absolute/anchor links", () => {
  assert.deepEqual(checkOut("test/fixtures/out-good", "/letsgo"), []);
});
