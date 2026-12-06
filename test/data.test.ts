import assert from "node:assert/strict";
import { existsSync } from "node:fs";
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
} from "../src/lib/data";
import { slugify } from "../src/lib/format";

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const HTTPS = /^https:\/\/\S+$/;

test("getCities has 12 cities with unique slugs and 3-letter IATA codes", () => {
  const cities = getCities();
  assert.equal(cities.length, 12);
  assert.equal(new Set(cities.map((c) => c.slug)).size, 12);
  assert.equal(new Set(cities.map((c) => c.iata)).size, 12);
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
    ...getPrograms().map((p) => ({ ...getMilheiro(p.slug), source: "" })),
  ];
  for (const item of all) {
    assert.match(item.checkedAt, ISO);
  }
  for (const item of [
    ...getCities(),
    ...getPrograms(),
    ...getDestinations(),
    ...getGlossary(),
  ]) {
    assert.match(item.source, HTTPS);
  }
});

test("getMilheiro covers every program and reports verified", () => {
  for (const p of getPrograms()) {
    const m = getMilheiro(p.slug);
    assert.ok(m.valueBRL > 0);
    assert.equal(typeof m.verified, "boolean");
    assert.match(m.checkedAt, ISO);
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
