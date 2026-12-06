import assert from "node:assert/strict";
import { test } from "node:test";
import { suggestionIssueUrl } from "../src/lib/issue-url";

test("pauta url carries the label, template and encoded question", () => {
  const url = suggestionIssueUrl("pauta", {
    a: "Dá para ir a Santiago?",
    b: "",
  });
  assert.ok(
    url.startsWith(
      "https://github.com/whaletalent/letsgo/issues/new?template=sugestao.yml",
    ),
  );
  assert.ok(url.includes("labels=sugestao-leitor"));
  assert.ok(url.includes("Santiago"));
  assert.ok(url.includes(encodeURIComponent("Dá para ir a Santiago?")));
  assert.ok(!url.includes(" "));
});

test("correcao url names the kind and includes both fields", () => {
  const url = suggestionIssueUrl("correcao", {
    a: "/blog/x/",
    b: "preço errado",
  });
  const params = new URL(url).searchParams;
  assert.match(params.get("title") ?? "", /Correção/);
  assert.match(params.get("body") ?? "", /preço errado/);
  assert.match(params.get("body") ?? "", /\/blog\/x\//);
});
