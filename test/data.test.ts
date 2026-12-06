import assert from "node:assert/strict";
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
  getCities,
  getCity,
  getDestinations,
  getGlossary,
  getMilheiro,
  getPrograms,
  getPtax,
  loadDataset,
} from "../src/lib/data";
import { slugify } from "../src/lib/format";

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const HTTPS = /^https:\/\/\S+$/;

test("getCities has unique slugs and 3-letter IATA codes", () => {
  const cities = getCities();
  assert.ok(cities.length >= 1);
  assert.ok(cities.some((c) => c.slug === "belem"));
  assert.equal(new Set(cities.map((c) => c.slug)).size, cities.length);
  assert.equal(new Set(cities.map((c) => c.iata)).size, cities.length);
  for (const c of cities) assert.match(c.iata, /^[A-Z]{3}$/);
});

test("every city slug equals slugify(name)", () => {
  for (const c of getCities()) assert.equal(c.slug, slugify(c.name));
  assert.equal(getCity("sao-luis")?.name, "São Luís");
});

test("getCity returns undefined for an unknown slug", () => {
  assert.equal(getCity("atlantida"), undefined);
});

test("every milesFrom key is an IATA present in cidades.yml", () => {
  const iatas = new Set(getCities().map((c) => c.iata));
  const dests = getDestinations();
  assert.equal(dests.length, 12);
  for (const d of dests) {
    const keys = Object.keys(d.milesFrom);
    assert.deepEqual(new Set(keys), iatas, d.slug);
    for (const miles of Object.values(d.milesFrom)) assert.ok(miles > 0);
  }
});

test("every item of every data file has an https source and an ISO checkedAt", () => {
  const all = [
    ...getCities(),
    ...getPrograms(),
    ...getDestinations(),
    ...getGlossary(),
    ...getPrograms().map((p) => getMilheiro(p.slug)),
  ];
  assert.ok(all.length > 0);
  for (const item of all) {
    assert.match(item.checkedAt, ISO);
    assert.match(item.source, HTTPS);
  }
});

test("getters return frozen arrays", () => {
  assert.throws(() => (getCities() as unknown[]).push({}), TypeError);
  assert.throws(() => {
    (getPrograms()[0] as { name: string }).name = "x";
  }, TypeError);
});

test("getPtax exposes source and verified", () => {
  const ptax = getPtax();
  assert.match(ptax.source, HTTPS);
  assert.equal(typeof ptax.verified, "boolean");
});

// Loader rules, exercised on a throwaway copy of data/ (never touching it).
function withData(check: (dir: string) => void) {
  const dir = mkdtempSync(join(tmpdir(), "letsgo-data-"));
  try {
    cpSync(join(process.cwd(), "data"), dir, { recursive: true });
    rmSync(join(dir, "generated"), { recursive: true, force: true });
    check(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function broken(file: string, fn: (text: string) => string, expected: RegExp) {
  withData((dir) => {
    const path = join(dir, file);
    const next = fn(readFileSync(path, "utf8"));
    assert.notEqual(next, readFileSync(path, "utf8"), "edit must change file");
    writeFileSync(path, next);
    assert.throws(() => loadDataset(dir), expected);
  });
}

test("loadDataset accepts the committed data", () => {
  withData((dir) =>
    assert.equal(loadDataset(dir).cities.length, getCities().length),
  );
});

test("loader rejects an unknown (typo) key", () => {
  broken(
    "milheiro.yml",
    (t) => t.replace("verified: false", "verifed: true"),
    /milheiro\.yml.*verifed/s,
  );
});

test("loader rejects a duplicate city slug", () => {
  broken(
    "cidades.yml",
    (t) => t.replace("slug: manaus", "slug: belem"),
    /Duplicate city slug: "belem"/,
  );
});

test("loader rejects a milheiro entry for an unknown program", () => {
  broken(
    "milheiro.yml",
    (t) => t.replace("program: smiles", "program: fantasma"),
    /unknown program "fantasma"/,
  );
});

test("loader rejects a duplicate milheiro program", () => {
  broken(
    "milheiro.yml",
    (t) => t.replace("program: smiles", "program: livelo"),
    /Duplicate milheiro program: "livelo"/,
  );
});

test("loader rejects a milesFrom key that is not a known city IATA", () => {
  broken(
    "destinos.yml",
    (t) => t.replace("    BEL: 11000", "    XXX: 11000"),
    /unknown IATA "XXX"/,
  );
});

test("loader rejects an impossible calendar date", () => {
  broken(
    "programas.yml",
    (t) => t.replace("checkedAt: 2026-12-06", "checkedAt: 2026-13-45"),
    /checkedAt/,
  );
});

test("a generated ptax.json wins over the fallback", () => {
  withData((dir) => {
    cpSync(join(dir, "fallback"), join(dir, "generated"), { recursive: true });
    writeFileSync(
      join(dir, "generated/ptax.json"),
      JSON.stringify({
        rate: 5.5,
        date: "2026-12-05",
        source: "https://www.bcb.gov.br/",
        verified: true,
      }),
    );
    const ptax = loadDataset(dir).ptax;
    assert.equal(ptax.fallback, false);
    assert.equal(ptax.rate, 5.5);
  });
});

test("getMilheiro covers every program and reports verified and source", () => {
  for (const p of getPrograms()) {
    const m = getMilheiro(p.slug);
    assert.ok(m.valueBRL > 0);
    assert.equal(typeof m.verified, "boolean");
    assert.match(m.checkedAt, ISO);
    assert.match(m.source, HTTPS);
  }
});

test("getMilheiro throws for an unknown program", () => {
  assert.throws(() => getMilheiro("nao-existe"), /nao-existe/);
});

test("there are 6 programs of the three kinds and a glossary", () => {
  const programs = getPrograms();
  assert.equal(programs.length, 6);
  for (const p of programs) {
    assert.ok(["aerea", "banco", "hotel"].includes(p.kind));
  }
  assert.ok(getGlossary().length >= 5);
});

test("getPtax falls back when data/generated/ptax.json is absent", () => {
  assert.equal(
    existsSync(join(process.cwd(), "data/generated/ptax.json")),
    false,
  );
  const ptax = getPtax();
  assert.equal(ptax.fallback, true);
  assert.ok(ptax.rate > 0);
  assert.match(ptax.date, ISO);
});
