import assert from "node:assert/strict";
import { test } from "node:test";
import { matchPromos } from "../src/lib/promo-search";
import type { Promo } from "../src/lib/promos";

const promo = (title: string, extra: Partial<Promo> = {}): Promo => ({
  title,
  highlight: "até 80% de bônus",
  url: `https://example.com/${encodeURIComponent(title)}`,
  source: "Passageiro de Primeira",
  checkedAt: "2026-12-17",
  ...extra,
});

test("matchPromos ignores case and accents, and needs every word", () => {
  const promos = [
    promo("Passagens para Cancún e Punta Cana"),
    promo("Transferência bonificada na Smiles"),
  ];
  assert.deepEqual(
    matchPromos(promos, "cancun", "2026-12-17").map((p) => p.title),
    ["Passagens para Cancún e Punta Cana"],
  );
  assert.deepEqual(
    matchPromos(promos, "SMILES bônus", "2026-12-17").map((p) => p.title),
    ["Transferência bonificada na Smiles"],
  );
  assert.deepEqual(matchPromos(promos, "smiles cancun", "2026-12-17"), []);
  assert.deepEqual(matchPromos(promos, "  ", "2026-12-17"), []);
});

test("matchPromos drops a promo past its validUntil", () => {
  const promos = [promo("Smiles", { validUntil: "2026-12-16" })];
  assert.deepEqual(matchPromos(promos, "smiles", "2026-12-17"), []);
  assert.equal(matchPromos(promos, "smiles", "2026-12-16").length, 1);
});
