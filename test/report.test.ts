import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { monthlyReport, parseCsv } from "../scripts/report";

const csv = readFileSync("test/fixtures/search-console.csv", "utf8");

const section = (md: string, heading: RegExp) => {
  const start = md.search(heading);
  assert.ok(start >= 0, `missing section ${heading}`);
  const rest = md.slice(start + 1);
  const next = rest.search(/^## /m);
  return next < 0 ? rest : rest.slice(0, next);
};

test("parseCsv handles quoted fields with commas", () => {
  const rows = parseCsv('a,b\n"x, y",2\n');
  assert.deepEqual(rows, [
    ["a", "b"],
    ["x, y", "2"],
  ]);
});

test("monthlyReport lists pages in click order", () => {
  const pages = section(monthlyReport(csv), /^## Páginas com mais cliques/m);
  const order = [
    "como-juntar-milhas-sem-viajar",
    "ferramentas",
    "lisboa-60-mil-milhas",
    "letsgo/`",
    "nova-tabela-de-resgate",
  ].map((p) => pages.indexOf(p));
  for (const i of order) assert.ok(i >= 0);
  assert.deepEqual(
    order,
    [...order].sort((a, b) => a - b),
  );
});

test("monthlyReport lists queries in click order", () => {
  const queries = section(
    monthlyReport(csv),
    /^## Consultas com mais cliques/m,
  );
  const order = [
    "juntar milhas, sem viajar",
    "calculadora milhas",
    "lisboa milhas",
    "letsgo viagens",
    "tabela resgate smiles",
  ].map((q) => queries.indexOf(q));
  for (const i of order) assert.ok(i >= 0);
  assert.deepEqual(
    order,
    [...order].sort((a, b) => a - b),
  );
});

test("monthlyReport flags only the page with impressions > 100 and CTR < 1 %", () => {
  const low = section(monthlyReport(csv), /^## CTR baixo/m);
  assert.match(low, /nova-tabela-de-resgate/);
  assert.doesNotMatch(low, /lisboa-60-mil-milhas/);
  assert.doesNotMatch(low, /ferramentas/);
  assert.doesNotMatch(low, /como-juntar/);
});

test("monthlyReport keeps at most 10 rows per table", () => {
  const rows = ["page,query,clicks,impressions"];
  for (let i = 0; i < 15; i++)
    rows.push(`https://x.test/p${i}/,q${i},${i},${i * 10}`);
  const md = monthlyReport(rows.join("\n"));
  const pages = section(md, /^## Páginas com mais cliques/m);
  assert.equal((pages.match(/x\.test\/p\d+/g) ?? []).length, 10);
  assert.match(pages, /p14\//);
  assert.doesNotMatch(pages, /p4\//);
});

test("monthlyReport neutralizes mentions, pipes and newlines from query text", () => {
  const md = monthlyReport(
    'page,query,clicks,impressions\nhttps://x.test/,"@someone | x\nnext",5,10\n',
  );
  assert.doesNotMatch(md, /(^|[^`])@someone/);
  assert.doesNotMatch(md, /someone \| x/);
});

test("monthlyReport accepts a Search Console single-dimension export", () => {
  const md = monthlyReport(
    "Top queries,Clicks,Impressions,CTR,Position\nmilhas,9,100,9%,4\n",
  );
  assert.match(md, /milhas/);
});

test("monthlyReport throws on a CSV without clicks or impressions", () => {
  assert.throws(() => monthlyReport("foo,bar\n1,2\n"));
});
