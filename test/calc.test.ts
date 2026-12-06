import assert from "node:assert/strict";
import { test } from "node:test";
import { compensa } from "../src/lib/calc/compensa";
import { reachable } from "../src/lib/calc/budget";
import { cardSpendBRL } from "../src/lib/calc/fx";
import { transfer } from "../src/lib/calc/transfer";
import type { Destination } from "../src/lib/data";

function dest(slug: string, milesFrom: Record<string, number>): Destination {
  return {
    slug,
    name: slug,
    region: "Europa",
    style: [],
    days: 7,
    milesFrom,
    cashFrom: 1000,
    source: "test",
    checkedAt: "2026-12-01",
    verified: true,
  } as unknown as Destination;
}

test("compensa: computes value per milheiro and verdicts", () => {
  assert.deepEqual(compensa({ cashPrice: 1450, miles: 52000, taxes: 120 }), {
    valuePerThousand: 25.58,
    verdict: "Compensa muito",
  });
  assert.equal(
    compensa({ cashPrice: 1000, miles: 50000, taxes: 100 }).verdict,
    "Compensa",
  );
  assert.equal(
    compensa({ cashPrice: 500, miles: 40000, taxes: 100 }).verdict,
    "Pague em dinheiro",
  );
});

test("compensa: threshold boundaries are inclusive (24 and 17)", () => {
  // (1000 - 0) / 41666.666... * 1000 = 24 exactly on the rounded value
  assert.equal(
    compensa({ cashPrice: 1000, miles: (1000 / 24) * 1000, taxes: 0 }).verdict,
    "Compensa muito",
  );
  assert.equal(
    compensa({ cashPrice: 1000, miles: (1000 / 17) * 1000, taxes: 0 }).verdict,
    "Compensa",
  );
});

test("compensa: verdict uses the value rounded to 2 decimals (pinned ruling)", () => {
  // raw 23.996 shows as 24 and gets the top verdict
  assert.deepEqual(compensa({ cashPrice: 2399.6, miles: 100000, taxes: 0 }), {
    valuePerThousand: 24,
    verdict: "Compensa muito",
  });
  // raw 16.996 shows as 17 and gets the middle verdict
  assert.deepEqual(compensa({ cashPrice: 1699.6, miles: 100000, taxes: 0 }), {
    valuePerThousand: 17,
    verdict: "Compensa",
  });
});

test("compensa: zero or negative miles are invalid", () => {
  assert.deepEqual(compensa({ cashPrice: 300, miles: 0, taxes: 50 }), {
    valuePerThousand: null,
    verdict: "Confira os números",
  });
  assert.deepEqual(compensa({ cashPrice: 300, miles: -5000, taxes: 50 }), {
    valuePerThousand: null,
    verdict: "Confira os números",
  });
});

test("compensa: taxes greater than or equal to price are invalid", () => {
  assert.equal(
    compensa({ cashPrice: 100, miles: 10000, taxes: 150 }).valuePerThousand,
    null,
  );
  assert.equal(
    compensa({ cashPrice: 100, miles: 10000, taxes: 100 }).verdict,
    "Confira os números",
  );
  assert.equal(
    compensa({ cashPrice: 100, miles: 10000, taxes: 100 }).valuePerThousand,
    null,
  );
});

test("compensa: negative taxes and zero or negative price are invalid", () => {
  assert.equal(
    compensa({ cashPrice: 1000, miles: 10000, taxes: -10 }).valuePerThousand,
    null,
  );
  assert.equal(
    compensa({ cashPrice: 0, miles: 10000, taxes: 0 }).verdict,
    "Confira os números",
  );
  assert.equal(
    compensa({ cashPrice: -100, miles: 10000, taxes: 0 }).verdict,
    "Confira os números",
  );
});

test("compensa: NaN and Infinity inputs never produce NaN or Infinity", () => {
  const bad = [
    { cashPrice: Number.NaN, miles: 1000, taxes: 0 },
    { cashPrice: 1000, miles: Number.NaN, taxes: 0 },
    { cashPrice: 1000, miles: 1000, taxes: Number.NaN },
    { cashPrice: Number.POSITIVE_INFINITY, miles: 1000, taxes: 0 },
    { cashPrice: 1000, miles: Number.POSITIVE_INFINITY, taxes: 0 },
    // Number('') is 0, so an empty form field lands on the miles <= 0 path
    { cashPrice: 1000, miles: Number(""), taxes: 0 },
    // parseFloat('abc') is NaN
    { cashPrice: 1000, miles: Number.parseFloat("abc"), taxes: 0 },
  ];
  for (const input of bad) {
    const result = compensa(input);
    assert.equal(result.valuePerThousand, null, JSON.stringify(input));
    assert.equal(result.verdict, "Confira os números", JSON.stringify(input));
  }
});

test("transfer: applies ratio and bonus, then value per milheiro", () => {
  assert.deepEqual(
    transfer({ points: 20000, ratio: 1, bonusPct: 90, milheiroBRL: 20 }),
    { miles: 38000, valueBRL: 760 },
  );
});

test("transfer: bonus floor is exact (100 * 1.13 is 112.999... in floats)", () => {
  assert.equal(
    transfer({ points: 100, ratio: 1, bonusPct: 13, milheiroBRL: 10 }).miles,
    113,
  );
  assert.equal(
    transfer({ points: 10000, ratio: 1, bonusPct: 15, milheiroBRL: 10 }).miles,
    11500,
  );
  assert.equal(
    transfer({ points: 20000, ratio: 1, bonusPct: 90, milheiroBRL: 10 }).miles,
    38000,
  );
});

test("transfer: non-integer ratio floors exactly", () => {
  // 125 * 0.8 = 100 points-equivalent; 100 * 1.13 = 113 miles
  assert.equal(
    transfer({ points: 125, ratio: 0.8, bonusPct: 13, milheiroBRL: 10 }).miles,
    113,
  );
});

test("transfer: miles are floored and value rounds half-up to 2 decimals", () => {
  // 1500 miles * 17.33 / 1000 = 25.995 -> 26.00 (half-up)
  assert.deepEqual(
    transfer({ points: 1000, ratio: 1.5, bonusPct: 0, milheiroBRL: 17.33 }),
    { miles: 1500, valueBRL: 26 },
  );
  // 333.9 points -> 333 miles (floor); 333 / 1000 * 10 = 3.33
  assert.deepEqual(
    transfer({ points: 333.9, ratio: 1, bonusPct: 0, milheiroBRL: 10 }),
    { miles: 333, valueBRL: 3.33 },
  );
});

test("transfer: negative or NaN inputs return zeros, never NaN", () => {
  const zero = { miles: 0, valueBRL: 0 };
  assert.deepEqual(
    transfer({ points: -1000, ratio: 1, bonusPct: 0, milheiroBRL: 20 }),
    zero,
  );
  assert.deepEqual(
    transfer({ points: 1000, ratio: -1, bonusPct: 0, milheiroBRL: 20 }),
    zero,
  );
  assert.deepEqual(
    transfer({ points: 1000, ratio: 1, bonusPct: 0, milheiroBRL: -20 }),
    zero,
  );
  assert.deepEqual(
    transfer({ points: Number.NaN, ratio: 1, bonusPct: 0, milheiroBRL: 20 }),
    zero,
  );
  assert.deepEqual(
    transfer({ points: 1000, ratio: 1, bonusPct: Number.NaN, milheiroBRL: 20 }),
    zero,
  );
  assert.deepEqual(
    transfer({ points: 1000, ratio: 1, bonusPct: 0, milheiroBRL: Number.NaN }),
    zero,
  );
  assert.deepEqual(
    transfer({
      points: Number.POSITIVE_INFINITY,
      ratio: 1,
      bonusPct: 0,
      milheiroBRL: 20,
    }),
    zero,
  );
});

test("cardSpendBRL: amount * ptax plus 3.5% IOF", () => {
  assert.equal(cardSpendBRL(100, 5.2), 538.2);
});

test("cardSpendBRL: negative or NaN inputs return 0", () => {
  assert.equal(cardSpendBRL(-100, 5.2), 0);
  assert.equal(cardSpendBRL(100, -5.2), 0);
  assert.equal(cardSpendBRL(Number.NaN, 5.2), 0);
  assert.equal(cardSpendBRL(100, Number.NaN), 0);
  assert.equal(cardSpendBRL(Number(""), 5.2), 0);
});

test("reachable: keeps destinations within budget, sorted ascending, best is first", () => {
  const dests = [
    dest("paris", { GRU: 60000 }),
    dest("lisboa", { GRU: 40000 }),
    dest("roma", { GRU: 90000 }),
    dest("madrid", { GRU: 45000 }),
  ];
  const { list, best } = reachable(dests, "GRU", 50000);
  assert.deepEqual(
    list.map((d) => [d.slug, d.miles]),
    [
      ["lisboa", 40000],
      ["madrid", 45000],
    ],
  );
  assert.equal(best?.slug, "lisboa");
  assert.equal(best?.miles, 40000);
});

test("reachable: destination without milesFrom for origin is excluded, not treated as 0", () => {
  const dests = [
    dest("belem-trip", { GRU: 30000 }),
    dest("no-bel", { GRU: 50000 }),
  ];
  const { list, best } = reachable(dests, "BEL", 100000);
  assert.deepEqual(list, []);
  assert.equal(best, null);
});

test("reachable: destination with origin but missing from budget is excluded", () => {
  const dests = [dest("a", { GRU: 1000 }), dest("b", { BEL: 500 })];
  const { list, best } = reachable(dests, "GRU", 100000);
  assert.deepEqual(
    list.map((d) => d.slug),
    ["a"],
  );
  assert.equal(best?.slug, "a");
});

test("reachable: budget below all destinations gives empty list and null best", () => {
  const dests = [dest("a", { GRU: 40000 }), dest("b", { GRU: 50000 })];
  assert.deepEqual(reachable(dests, "GRU", 10000), { list: [], best: null });
});

test("reachable: budget 0 or negative gives empty list and null best", () => {
  const dests = [dest("a", { GRU: 1 })];
  assert.deepEqual(reachable(dests, "GRU", 0), { list: [], best: null });
  assert.deepEqual(reachable(dests, "GRU", -100), { list: [], best: null });
});

test("reachable: no destinations gives empty list and null best", () => {
  assert.deepEqual(reachable([], "GRU", 50000), { list: [], best: null });
});

test("compensa: values above the caps are invalid, never Infinity", () => {
  assert.equal(
    compensa({ cashPrice: 10_000_001, miles: 50000, taxes: 0 }).verdict,
    "Confira os números",
  );
  assert.equal(
    compensa({ cashPrice: 1000, miles: 100_000_001, taxes: 0 }).verdict,
    "Confira os números",
  );
  assert.equal(
    compensa({ cashPrice: 1000, miles: 50000, taxes: 1e308 }).verdict,
    "Confira os números",
  );
  assert.equal(
    compensa({ cashPrice: 10_000_000, miles: 100_000_000, taxes: 0 }).verdict,
    "Compensa muito",
  );
});

test("withinMoney: caps at 10.000.000", async () => {
  const { withinMoney } = await import("../src/lib/calc/limits");
  assert.equal(withinMoney(10_000_000), true);
  assert.equal(withinMoney(10_000_001), false);
  assert.equal(withinMoney(NaN), false);
});
