import assert from "node:assert/strict";
import { test } from "node:test";
import { estimateLabel, verifiedLabel } from "../src/lib/honesty";

const fmt = (iso: string) => `<${iso}>`;

test("verifiedLabel: claims a check date only when verified", () => {
  assert.equal(
    verifiedLabel({ verified: true, checkedAt: "2026-12-01" }, fmt),
    "conferido em <2026-12-01>",
  );
  assert.equal(
    verifiedLabel({ verified: false, checkedAt: "2026-12-01" }, fmt),
    "estimativa · ainda não conferida",
  );
});

test("estimateLabel: always says estimativa", () => {
  assert.equal(
    estimateLabel({ verified: true, checkedAt: "2026-12-01" }, fmt),
    "estimativa · conferido em <2026-12-01>",
  );
  assert.equal(
    estimateLabel({ verified: false, checkedAt: "2026-12-01" }, fmt),
    "estimativa · ainda não conferida",
  );
});
