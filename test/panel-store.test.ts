import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DEFAULT_PANEL,
  MAX_BALANCE,
  PANEL_KEY,
  clearPanel,
  effectiveFeeds,
  isSaved,
  loadPanel,
  savePanel,
  toggleSaved,
  type PanelState,
} from "../src/lib/panel-store";

const memory = () => {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
    data,
  };
};

const valid: PanelState = {
  v: 1,
  balances: { smiles: 32000, "latam-pass": 0 },
  feeds: [
    { to: "belem", on: true },
    { to: "manaus", on: false },
  ],
  saved: [
    { kind: "post", slug: "lisboa-60-mil-milhas" },
    { kind: "destino", slug: "lisboa" },
  ],
};

test("the key is letsgo-painel", () => {
  assert.equal(PANEL_KEY, "letsgo-painel");
});

test("loadPanel(null) gives the defaults", () => {
  assert.deepEqual(loadPanel(null), DEFAULT_PANEL);
});

test("corrupt JSON falls back to the defaults", () => {
  assert.deepEqual(loadPanel({ getItem: () => "{oops" }), DEFAULT_PANEL);
});

test("the wrong version falls back to the defaults", () => {
  assert.deepEqual(loadPanel({ getItem: () => '{"v":0}' }), DEFAULT_PANEL);
});

test("a state whose fields all have the wrong types gives the defaults", () => {
  const bad = JSON.stringify({
    v: 1,
    balances: "lots",
    feeds: 3,
    saved: { kind: "post" },
  });
  assert.deepEqual(loadPanel({ getItem: () => bad }), DEFAULT_PANEL);
});

test("a storage whose getItem throws falls back to the defaults", () => {
  const blocked = {
    getItem: () => {
      throw new Error("blocked");
    },
  };
  assert.deepEqual(loadPanel(blocked), DEFAULT_PANEL);
});

test("a valid state round-trips through savePanel and loadPanel", () => {
  const storage = memory();
  savePanel(storage, valid);
  assert.ok(storage.data.has(PANEL_KEY));
  assert.deepEqual(loadPanel(storage), valid);
});

test("savePanel does not throw when setItem throws or storage is null", () => {
  const blocked = {
    setItem: () => {
      throw new Error("quota");
    },
  };
  assert.doesNotThrow(() => savePanel(blocked, valid));
  assert.doesNotThrow(() => savePanel(null, valid));
});

test("clearPanel removes the stored state and never throws", () => {
  const storage = memory();
  savePanel(storage, valid);
  clearPanel(storage);
  assert.deepEqual(loadPanel(storage), DEFAULT_PANEL);
  assert.doesNotThrow(() => clearPanel(null));
  assert.doesNotThrow(() =>
    clearPanel({
      removeItem: () => {
        throw new Error("blocked");
      },
    }),
  );
});

test("toggleSaved adds, then removes, without mutating the input", () => {
  const item = { kind: "post", slug: "a" } as const;
  const once = toggleSaved(DEFAULT_PANEL, item);
  assert.equal(isSaved(once, item), true);
  assert.equal(isSaved(DEFAULT_PANEL, item), false);
  assert.equal(isSaved(toggleSaved(once, item), item), false);
  // Same slug under another kind is a different item.
  assert.equal(isSaved(once, { kind: "destino", slug: "a" }), false);
});

test("effectiveFeeds defaults to the chosen city only", () => {
  const cities = ["belem", "manaus", "recife"];
  assert.deepEqual(effectiveFeeds(DEFAULT_PANEL.feeds, cities, "manaus"), [
    { to: "belem", on: false },
    { to: "manaus", on: true },
    { to: "recife", on: false },
  ]);
});

test("effectiveFeeds honours stored choices, ignores unknown cities, and treats missing ones as off", () => {
  const stored = [
    { to: "belem", on: false },
    { to: "gone", on: true },
    { to: "manaus", on: true },
  ];
  assert.deepEqual(
    effectiveFeeds(stored, ["belem", "manaus", "recife"], "belem"),
    [
      { to: "belem", on: false },
      { to: "manaus", on: true },
      { to: "recife", on: false },
    ],
  );
});

test("a bad saved entry is dropped and the good ones survive", () => {
  const stored = JSON.stringify({
    ...valid,
    saved: [
      { kind: "post", slug: "ok" },
      { kind: "video", slug: "unknown-kind" },
      { kind: "post" },
      "junk",
      { kind: "destino", slug: "lisboa" },
    ],
    feeds: [{ to: "belem", on: true }, { to: "manaus" }],
  });
  const got = loadPanel({ getItem: () => stored });
  assert.deepEqual(got.saved, [
    { kind: "post", slug: "ok" },
    { kind: "destino", slug: "lisboa" },
  ]);
  assert.deepEqual(got.feeds, [{ to: "belem", on: true }]);
  assert.deepEqual(got.balances, valid.balances);
});

test("an out-of-range balance is dropped and the other fields survive", () => {
  const stored = JSON.stringify({
    ...valid,
    balances: {
      smiles: 32000,
      huge: 1e20,
      over: MAX_BALANCE + 1,
      negative: -1,
      fraction: 1.5,
      edge: MAX_BALANCE,
    },
  });
  const got = loadPanel({ getItem: () => stored });
  assert.deepEqual(got.balances, { smiles: 32000, edge: MAX_BALANCE });
  assert.deepEqual(got.feeds, valid.feeds);
  assert.deepEqual(got.saved, valid.saved);
});

test("the wrong version still gives the defaults even with good data", () => {
  const stored = JSON.stringify({ ...valid, v: 2 });
  assert.deepEqual(loadPanel({ getItem: () => stored }), DEFAULT_PANEL);
});
