import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { monthlyReport, parseCsv } from "../scripts/report";

// Shaped like a real Search Console export: one CSV per dimension, the pages
// file with English headers and the queries file with pt-BR headers.
const pages = readFileSync("test/fixtures/search-console/pages.csv", "utf8");
const queries = readFileSync(
  "test/fixtures/search-console/consultas.csv",
  "utf8",
);

const section = (md: string, heading: RegExp) => {
  const start = md.search(heading);
  assert.ok(start >= 0, `missing section ${heading}`);
  const rest = md.slice(start + 1);
  const next = rest.search(/^## /m);
  return next < 0 ? rest : rest.slice(0, next);
};
const inOrder = (text: string, items: string[]) => {
  const at = items.map((i) => text.indexOf(i));
  for (const i of at) assert.ok(i >= 0);
  assert.deepEqual(
    at,
    [...at].sort((a, b) => a - b),
  );
};

test("parseCsv handles quoted fields with commas", () => {
  assert.deepEqual(parseCsv('a,b\n"x, y",2\n'), [
    ["a", "b"],
    ["x, y", "2"],
  ]);
});

test("monthlyReport lists pages in click order", () => {
  inOrder(section(monthlyReport({ pages, queries }), /^## Páginas com mais/m), [
    "como-juntar-milhas-sem-viajar",
    "ferramentas",
    "lisboa-60-mil-milhas",
    "letsgo/`",
    "nova-tabela-de-resgate",
  ]);
});

test("monthlyReport lists queries in click order (pt-BR headers)", () => {
  inOrder(
    section(monthlyReport({ pages, queries }), /^## Consultas com mais/m),
    [
      "juntar milhas, sem viajar",
      "calculadora milhas",
      "lisboa milhas",
      "letsgo viagens",
      "tabela resgate smiles",
    ],
  );
});

test("monthlyReport flags only the page with impressions > 100 and CTR < 1 %", () => {
  const low = section(monthlyReport({ pages, queries }), /^## CTR baixo/m);
  assert.match(low, /nova-tabela-de-resgate/);
  assert.doesNotMatch(low, /lisboa-60-mil-milhas|ferramentas|como-juntar/);
});

test("monthlyReport keeps at most 10 rows per table", () => {
  const rows = ["Top pages,Clicks,Impressions"];
  for (let i = 0; i < 15; i++)
    rows.push(`https://x.test/p${i}/,${i},${i * 10}`);
  const md = monthlyReport({ pages: rows.join("\n") });
  const top = section(md, /^## Páginas com mais/m);
  assert.equal((top.match(/x\.test\/p\d+/g) ?? []).length, 10);
  assert.match(top, /p14\//);
  assert.doesNotMatch(top, /p4\//);
});

test("monthlyReport reads thousands separators as whole numbers", () => {
  const md = monthlyReport({
    queries:
      'Consultas principais,Cliques,Impressões\nmilhas,"1.234","5.000"\n',
  });
  assert.match(md, /\| `milhas` \| 1234 \| 5000 \|/);
});

test("monthlyReport works with only one of the files", () => {
  assert.match(monthlyReport({ pages }), /Sem o arquivo de consultas/);
  assert.match(monthlyReport({ queries }), /Sem o arquivo de páginas/);
  assert.throws(() => monthlyReport({}));
});

test("monthlyReport neutralizes mentions, pipes and newlines from query text", () => {
  const md = monthlyReport({
    queries: 'Top queries,Clicks,Impressions\n"@someone | x\nnext",5,10\n',
  });
  assert.doesNotMatch(md, /(^|[^`])@someone/);
  assert.doesNotMatch(md, /someone \| x/);
});

test("monthlyReport throws on a CSV without the expected columns", () => {
  assert.throws(() => monthlyReport({ pages: "foo,bar\n1,2\n" }));
  assert.throws(() => monthlyReport({ queries: pages }));
});
