import assert from "node:assert/strict";
import { test } from "node:test";
import { summarizeRoutes } from "../src/lib/route-summary";

const q = (to: string, fetchedAt: string, priceBRL: number) => ({
  to,
  priceBRL,
  departDate: "2027-03-01",
  fetchedAt,
});

test("summarizeRoutes gives average, lowest and a 12-month series with nulls", () => {
  const quotes = [
    q("LIS", "2026-12-06", 3000),
    q("LIS", "2026-12-01", 2800),
    q("LIS", "2026-10-15", 4000),
    q("LIS", "2026-01-10", 3500),
    q("MAD", "2026-12-06", 2500),
  ];
  const [mad, lis] = summarizeRoutes(quotes, "2026-12-06");
  assert.equal(mad.to, "MAD", "cheapest lowest first");
  assert.equal(lis.to, "LIS");
  assert.equal(lis.lowest, 2800);
  assert.equal(lis.average, (3000 + 2800 + 4000 + 3500) / 4);
  assert.equal(lis.updatedAt, "2026-12-06");
  assert.equal(lis.series.length, 12);
  assert.deepEqual(
    lis.series.map((m) => m.month),
    [
      "2026-01",
      "2026-02",
      "2026-03",
      "2026-04",
      "2026-05",
      "2026-06",
      "2026-07",
      "2026-08",
      "2026-09",
      "2026-10",
      "2026-11",
      "2026-12",
    ],
  );
  assert.deepEqual(
    lis.series.map((m) => m.min),
    [3500, null, null, null, null, null, null, null, null, 4000, null, 2800],
  );
});

test("summarizeRoutes ignores quotes older than 12 months and never makes 0s", () => {
  const out = summarizeRoutes(
    [q("LIS", "2025-12-31", 1), q("MAD", "2026-01-01", 900)],
    "2026-12-06",
  );
  assert.deepEqual(
    out.map((r) => r.to),
    ["MAD"],
  );
  assert.equal(out[0].series[0].min, 900);
  assert.ok(out[0].series.slice(1).every((m) => m.min === null));
});

test("summarizeRoutes of nothing is empty", () => {
  assert.deepEqual(summarizeRoutes([], "2026-12-06"), []);
});
