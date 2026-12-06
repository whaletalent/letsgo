import assert from "node:assert/strict";
import { test } from "node:test";
import { suggestionIssueUrl } from "../src/lib/issue-url";

const params = (url: string) => new URL(url).searchParams;

test("pauta url prefills the issue-form fields by id", () => {
  const url = suggestionIssueUrl("pauta", {
    a: "Dá para ir a Santiago?",
    b: "https://exemplo.dev/tabela",
  });
  assert.ok(
    url.startsWith(
      "https://github.com/whaletalent/letsgo/issues/new?template=sugestao.yml",
    ),
  );
  const p = params(url);
  assert.equal(p.get("labels"), "sugestao-leitor");
  assert.equal(p.get("tipo"), "pauta");
  assert.equal(p.get("pergunta"), "Dá para ir a Santiago?");
  assert.equal(p.get("fonte"), "https://exemplo.dev/tabela");
  assert.match(p.get("title") ?? "", /Pauta/);
  assert.equal(p.has("body"), false);
  assert.ok(!url.includes(" "));
});

test("correcao url sets the dropdown to the option text and keeps both fields", () => {
  const p = params(
    suggestionIssueUrl("correcao", { a: "/blog/x/", b: "preço errado" }),
  );
  assert.equal(p.get("tipo"), "correção");
  assert.match(p.get("title") ?? "", /Correção/);
  assert.match(p.get("pergunta") ?? "", /\/blog\/x\//);
  assert.match(p.get("pergunta") ?? "", /preço errado/);
});

test("special characters round-trip through the query string", () => {
  const a = "a&b #1 ? c\nlinha 2";
  const b = "x=1&y=2#z?";
  const p = params(suggestionIssueUrl("pauta", { a, b }));
  assert.equal(p.get("pergunta"), a);
  assert.equal(p.get("fonte"), b);
});
