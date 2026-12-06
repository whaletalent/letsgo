import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import {
  formatBRL,
  formatDate,
  formatMiles,
  parseBRNumber,
  slugify,
  withBase,
} from "../src/lib/format";

const originalBasePath = process.env.NEXT_PUBLIC_BASE_PATH;

afterEach(() => {
  if (originalBasePath === undefined) {
    delete process.env.NEXT_PUBLIC_BASE_PATH;
  } else {
    process.env.NEXT_PUBLIC_BASE_PATH = originalBasePath;
  }
});

test("slugify removes diacritics and non-alphanumerics", () => {
  assert.equal(slugify("São Luís"), "sao-luis");
  assert.equal(slugify("  Belém  do Pará!"), "belem-do-para");
});

test("formatBRL uses pt-BR grouping and currency with a no-break space", () => {
  assert.equal(formatBRL(4082), "R$ 4.082,00");
});

test("formatMiles abbreviates thousands in pt-BR", () => {
  assert.equal(formatMiles(60000), "60 mil");
  assert.equal(formatMiles(15500), "15,5 mil");
});

test("formatDate renders a long pt-BR date in UTC", () => {
  assert.equal(formatDate("2026-12-06"), "6 de dezembro de 2026");
});

test("withBase prefixes internal paths with NEXT_PUBLIC_BASE_PATH", () => {
  process.env.NEXT_PUBLIC_BASE_PATH = "/letsgo";
  assert.equal(withBase("/blog/"), "/letsgo/blog/");
});

test("withBase leaves paths unchanged when the base path is unset or empty", () => {
  delete process.env.NEXT_PUBLIC_BASE_PATH;
  assert.equal(withBase("/blog/"), "/blog/");
  process.env.NEXT_PUBLIC_BASE_PATH = "";
  assert.equal(withBase("/blog/"), "/blog/");
});

test("withBase passes absolute URLs, mailto links and anchors through untouched", () => {
  process.env.NEXT_PUBLIC_BASE_PATH = "/letsgo";
  assert.equal(withBase("https://x.com"), "https://x.com");
  assert.equal(withBase("http://x.com/a"), "http://x.com/a");
  assert.equal(withBase("mailto:oi@x.com"), "mailto:oi@x.com");
  assert.equal(withBase("#faq"), "#faq");
});

test("parseBRNumber reads pt-BR numbers", () => {
  const ok: [string, number][] = [
    ["1450", 1450],
    ["1.450", 1450],
    ["1.450,50", 1450.5],
    ["1450,50", 1450.5],
    ["99,90", 99.9],
    [" 52.000 ", 52000],
    ["1.234.567", 1234567],
    ["0,5", 0.5],
  ];
  for (const [text, n] of ok) assert.equal(parseBRNumber(text), n, text);
});

test("parseBRNumber returns NaN for ambiguous or invalid input", () => {
  for (const t of [
    "",
    "  ",
    "abc",
    "1,2,3",
    "1.45",
    "1.4500",
    "12a",
    "-5",
    "1,",
    ",5",
    "1.450,5,0",
  ]) {
    assert.ok(Number.isNaN(parseBRNumber(t)), t);
  }
});

test("countWord spells 1-10 in pt-BR and falls back to digits", async () => {
  const { countWord } = await import("../src/lib/format");
  assert.equal(countWord(4), "Quatro");
  assert.equal(countWord(1), "Um");
  assert.equal(countWord(10), "Dez");
  assert.equal(countWord(11), "11");
  assert.equal(countWord(0), "0");
});

test("INT formats integers with pt-BR grouping", async () => {
  const { INT } = await import("../src/lib/format");
  assert.equal(INT.format(38000), "38.000");
});
