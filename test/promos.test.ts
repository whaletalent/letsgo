import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
  buildDate,
  promoFileSchema,
  promoSchema,
  readPromos,
} from "../src/lib/promos";

const TODAY = "2026-12-07";

const promo = (over: Record<string, unknown> = {}) => ({
  title: "Transferência bonificada na Azul",
  highlight: "até 100% de bônus",
  url: "https://www.voeazul.com.br/promo",
  source: "voeazul.com.br",
  checkedAt: "2026-12-07",
  ...over,
});

function withDir(file: unknown | undefined, run: (dir: string) => void) {
  const dir = mkdtempSync(join(tmpdir(), "promos-"));
  try {
    if (file !== undefined) {
      writeFileSync(
        join(dir, "promocoes.json"),
        typeof file === "string" ? file : JSON.stringify(file),
      );
    }
    run(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("an absent file gives null", () => {
  withDir(undefined, (dir) => assert.equal(readPromos(dir, TODAY), null));
});

test("a valid file returns its items in order and its updatedAt", () => {
  const items = [promo(), promo({ title: "Miami por 17 mil milhas" })];
  withDir({ updatedAt: "2026-12-06", items }, (dir) => {
    assert.deepEqual(readPromos(dir, TODAY), {
      promos: items,
      updatedAt: "2026-12-06",
    });
  });
});

test("an expired item is dropped, one valid today is kept", () => {
  const items = [
    promo({ title: "Expirada", validUntil: "2026-12-06" }),
    promo({ title: "Hoje", validUntil: TODAY }),
    promo({ title: "Sem prazo" }),
  ];
  withDir({ updatedAt: TODAY, items }, (dir) => {
    const got = readPromos(dir, TODAY);
    assert.deepEqual(
      got?.promos.map((p) => p.title),
      ["Hoje", "Sem prazo"],
    );
  });
});

test("all items expired gives null", () => {
  const items = [promo({ validUntil: "2026-12-01" })];
  withDir({ updatedAt: TODAY, items }, (dir) =>
    assert.equal(readPromos(dir, TODAY), null),
  );
});

test("an empty file gives null", () => {
  withDir({ updatedAt: TODAY, items: [] }, (dir) =>
    assert.equal(readPromos(dir, TODAY), null),
  );
});

test("a file 8 days old gives null, 7 days old is still fresh", () => {
  withDir({ updatedAt: "2026-11-29", items: [promo()] }, (dir) =>
    assert.equal(readPromos(dir, TODAY), null),
  );
  withDir({ updatedAt: "2026-11-30", items: [promo()] }, (dir) =>
    assert.equal(readPromos(dir, TODAY)?.updatedAt, "2026-11-30"),
  );
});

test("a corrupt file throws naming the file", () => {
  withDir("{not json", (dir) =>
    assert.throws(() => readPromos(dir, TODAY), /promocoes\.json/),
  );
  withDir({ updatedAt: TODAY, items: [promo({ url: "x" })] }, (dir) =>
    assert.throws(() => readPromos(dir, TODAY), /promocoes\.json/),
  );
});

test("the schema refuses bad cards", () => {
  assert.ok(promoSchema.safeParse(promo()).success);
  assert.ok(!promoSchema.safeParse(promo({ url: "http://a.com" })).success);
  assert.ok(!promoSchema.safeParse(promo({ title: "x".repeat(41) })).success);
  assert.ok(!promoSchema.safeParse(promo({ highlight: "ab" })).success);
  const nine = {
    updatedAt: TODAY,
    items: Array.from({ length: 9 }, () => promo()),
  };
  assert.ok(!promoFileSchema.safeParse(nine).success);
  assert.ok(
    promoFileSchema.safeParse({ ...nine, items: nine.items.slice(0, 8) })
      .success,
  );
});

test("the schema refuses impossible dates", () => {
  for (const bad of ["2026-13-01", "2026-00-10", "2026-02-30"]) {
    assert.ok(
      !promoFileSchema.safeParse({ updatedAt: bad, items: [] }).success,
    );
    assert.ok(!promoSchema.safeParse(promo({ checkedAt: bad })).success);
    assert.ok(!promoSchema.safeParse(promo({ validUntil: bad })).success);
  }
});

test("an invalid today hides the rail", () => {
  withDir({ updatedAt: TODAY, items: [promo()] }, (dir) => {
    assert.equal(readPromos(dir, "nope"), null);
    assert.equal(readPromos(dir, "2026-13-01"), null);
  });
});

test("buildDate uses LETSGO_TODAY when set, else the UTC date", () => {
  assert.equal(buildDate({ LETSGO_TODAY: "2026-12-07" }), "2026-12-07");
  assert.equal(buildDate({}, new Date("2027-01-02T23:59:59Z")), "2027-01-02");
  assert.equal(
    buildDate({ LETSGO_TODAY: "" }, new Date("2027-01-02T01:00:00Z")),
    "2027-01-02",
  );
});

test("buildDate throws on an invalid LETSGO_TODAY", () => {
  for (const bad of ["tomorrow", "2026-02-30", "2026-1-5"]) {
    assert.throws(() => buildDate({ LETSGO_TODAY: bad }), /LETSGO_TODAY/);
  }
});
