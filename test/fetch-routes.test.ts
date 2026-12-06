import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
  buildRoutesUrl,
  fetchRoutes,
  mergeQuotes,
} from "../scripts/fetch-routes";
import { readRoutes } from "../src/lib/routes";

const ok = (price: number, depart = "2027-02-10T05:00:00-03:00") => ({
  success: true,
  currency: "brl",
  data: [{ price, departure_at: depart }],
});

test("fetchRoutes without a token returns null and never calls get", async () => {
  let called = 0;
  const got = await fetchRoutes(
    "BEL",
    ["LIS"],
    undefined,
    async () => {
      called++;
      return ok(1);
    },
    "2026-12-06",
  );
  assert.equal(got, null);
  assert.equal(called, 0);
});

test("fetchRoutes returns null when the request fails (HTTP 500)", async () => {
  const got = await fetchRoutes(
    "BEL",
    ["LIS", "MAD"],
    "tok",
    async () => {
      throw new Error("HTTP 500");
    },
    "2026-12-06",
  );
  assert.equal(got, null);
});

test("fetchRoutes parses quotes and keeps the token out of the URL", async () => {
  const seen: { url: string; headers?: Record<string, string> }[] = [];
  const got = await fetchRoutes(
    "BEL",
    ["LIS", "BEL"],
    "secret-token",
    async (url, headers) => {
      seen.push({ url, headers });
      return ok(3210.5);
    },
    "2026-12-06",
  );
  assert.deepEqual(got, [
    {
      to: "LIS",
      priceBRL: 3210.5,
      departDate: "2027-02-10",
      fetchedAt: "2026-12-06",
    },
  ]);
  assert.equal(seen.length, 1, "origin == destination is skipped");
  assert.ok(!seen[0].url.includes("secret-token"));
  assert.equal(seen[0].headers?.["X-Access-Token"], "secret-token");
  assert.equal(seen[0].url, buildRoutesUrl("BEL", "LIS"));
  assert.match(seen[0].url, /origin=BEL/);
  assert.match(seen[0].url, /destination=LIS/);
  assert.match(seen[0].url, /currency=brl/);
});

test("fetchRoutes skips unexpected shapes, never inventing a price", async () => {
  const bad = [
    null,
    "oops",
    { success: false, data: [] },
    { success: true, data: [] },
    { success: true, data: [{ price: -5, departure_at: "2027-01-01" }] },
    { success: true, data: [{ price: "12", departure_at: "2027-01-01" }] },
    { success: true, data: [{ price: 100, departure_at: "garbage" }] },
    {
      success: true,
      currency: "usd",
      data: [{ price: 100, departure_at: "2027-01-01" }],
    },
  ];
  for (const body of bad) {
    const got = await fetchRoutes(
      "BEL",
      ["LIS"],
      "t",
      async () => body,
      "2026-12-06",
    );
    assert.equal(got, null, JSON.stringify(body));
  }
});

test("fetchRoutes keeps good destinations when another one fails", async () => {
  const got = await fetchRoutes(
    "BEL",
    ["LIS", "MAD"],
    "t",
    async (url) => {
      if (url.includes("destination=MAD")) throw new Error("HTTP 429");
      return ok(100);
    },
    "2026-12-06",
  );
  assert.equal(got?.length, 1);
  assert.equal(got?.[0].to, "LIS");
});

test("mergeQuotes appends, replaces same-day duplicates and keeps 400 days", () => {
  const q = (to: string, fetchedAt: string, priceBRL = 1) => ({
    to,
    priceBRL,
    departDate: "2027-03-01",
    fetchedAt,
  });
  const existing = [
    q("LIS", "2025-10-01"), // 431 days old: dropped
    q("LIS", "2025-11-01"), // 400 days old: kept
    q("LIS", "2026-12-05", 9),
    q("LIS", "2026-12-06", 9), // re-run the same day: replaced
    q("MAD", "2026-12-06", 7), // other destination: kept
  ];
  const got = mergeQuotes(existing, [q("LIS", "2026-12-06", 5)], "2026-12-06");
  assert.deepEqual(
    got.map((x) => `${x.to}@${x.fetchedAt}=${x.priceBRL}`),
    [
      "LIS@2025-11-01=1",
      "LIS@2026-12-05=9",
      "LIS@2026-12-06=5",
      "MAD@2026-12-06=7",
    ],
  );
});

test("readRoutes: absent file gives [], valid gives quotes, corrupt throws", () => {
  const dir = mkdtempSync(join(tmpdir(), "rotas-"));
  try {
    assert.deepEqual(readRoutes(dir, "BEL"), []);
    mkdirSync(join(dir, "rotas"), { recursive: true });
    const file = join(dir, "rotas", "BEL.json");
    const quotes = [
      {
        to: "LIS",
        priceBRL: 10,
        departDate: "2027-01-01",
        fetchedAt: "2026-12-06",
      },
    ];
    writeFileSync(file, JSON.stringify(quotes));
    assert.deepEqual(readRoutes(dir, "BEL"), quotes);
    writeFileSync(file, "{not json");
    assert.throws(() => readRoutes(dir, "BEL"), /BEL\.json/);
    writeFileSync(file, JSON.stringify([{ to: "LIS", priceBRL: -1 }]));
    assert.throws(() => readRoutes(dir, "BEL"), /BEL\.json/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("fetchRoutes reports counts and status codes, never the token", async () => {
  const stats = { requests: 0, failures: {} as Record<string, number> };
  const got = await fetchRoutes(
    "BEL",
    ["LIS", "MAD", "SCL"],
    "secret-token",
    async (url) => {
      if (url.includes("destination=SCL")) return { success: false, data: [] };
      throw new Error("HTTP 401");
    },
    "2026-12-06",
    stats,
  );
  assert.equal(got, null);
  assert.equal(stats.requests, 3);
  assert.deepEqual(stats.failures, { "HTTP 401": 2, "unexpected response": 1 });
  assert.ok(!JSON.stringify(stats).includes("secret-token"));
});
