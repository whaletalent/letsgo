import assert from "node:assert/strict";
import { test } from "node:test";
import { seoCheck, stripFrontmatter } from "../scripts/seo-check";

const routes = new Set([
  "/blog/como-juntar-milhas-sem-viajar/",
  "/ferramentas/",
  "/saindo-de/belem/",
  "/temas/milhas/",
]);

const goodPost = {
  slug: "como-juntar-milhas",
  title: "Como juntar milhas sem viajar: o básico agora",
  description:
    "Cartão, compras, bônus de transferência e programas de fidelidade: o caminho simples para acumular milhas sem depender de voar de avião.",
  body: [
    "Juntar milhas é mais simples do que parece quando você conhece o caminho.",
    "",
    "Veja o [guia](/blog/como-juntar-milhas-sem-viajar/) e a [ferramenta](/ferramentas/).",
  ].join("\n"),
};

test("a good post passes", () => {
  assert.equal(
    goodPost.title.length >= 30 && goodPost.title.length <= 60,
    true,
  );
  assert.equal(
    goodPost.description.length >= 120 && goodPost.description.length <= 160,
    true,
  );
  assert.deepEqual(seoCheck(goodPost, routes), []);
});

test("flags a long title", () => {
  assert.match(
    seoCheck({ ...goodPost, title: "x".repeat(70) }, routes)[0],
    /title/,
  );
});

test("flags a broken internal link", () => {
  assert.match(
    seoCheck(
      { ...goodPost, body: goodPost.body + " [x](/blog/nao-existe/)" },
      routes,
    )[0],
    /\/blog\/nao-existe\//,
  );
});

test("flags an h1 in the body", () => {
  assert.match(
    seoCheck({ ...goodPost, body: "# Outro H1\n" + goodPost.body }, routes)[0],
    /h1/i,
  );
});

test("accepts /temas/milhas/ and fragment links", () => {
  const body = [
    "Juntar milhas é mais simples do que parece.",
    "",
    "[a](/temas/milhas/) e [b](/blog/como-juntar-milhas-sem-viajar#cuidados)",
    '<Link href="/ferramentas">x</Link>',
  ].join("\n");
  assert.deepEqual(seoCheck({ ...goodPost, body }, routes), []);
});

test("flags a description of 100 characters", () => {
  const problems = seoCheck(
    { ...goodPost, description: "d".repeat(100) },
    routes,
  );
  assert.match(problems[0], /description/);
});

test("flags a bad slug, too few links and a first paragraph without a title word", () => {
  const problems = seoCheck(
    {
      ...goodPost,
      slug: "Slug_Ruim",
      body: "Nada a ver com nada.\n\n[a](/ferramentas/)",
    },
    routes,
  );
  assert.equal(
    problems.some((p) => /slug/.test(p)),
    true,
  );
  assert.equal(
    problems.some((p) => /link/.test(p)),
    true,
  );
  assert.equal(
    problems.some((p) => /paragraph/.test(p)),
    true,
  );
});

test("ignores external and mailto links", () => {
  const body = goodPost.body + " [e](https://x.com/a) [m](mailto:a@b.c)";
  assert.deepEqual(seoCheck({ ...goodPost, body }, routes), []);
});

test("counts distinct internal routes toward the minimum", () => {
  const body =
    goodPost.body + "\n[again](/blog/como-juntar-milhas-sem-viajar#x)";
  const same =
    "Juntar milhas é mais simples do que parece.\n\n[a](/ferramentas/) [b](/ferramentas) [c](/ferramentas/#x)";
  assert.deepEqual(seoCheck({ ...goodPost, body }, routes), []);
  assert.match(
    seoCheck({ ...goodPost, body: same }, routes).join("|"),
    /1 internal/,
  );
});

test("flags relative links", () => {
  const problems = seoCheck(
    { ...goodPost, body: goodPost.body + " [x](outra-pagina) [y](#ancora)" },
    routes,
  );
  assert.equal(problems.length, 1);
  assert.match(problems[0], /relative link outra-pagina/);
});

test("stripFrontmatter handles CRLF", () => {
  const raw = "---\r\ntitle: x\r\n---\r\n\r\nCorpo.\r\n";
  assert.equal(stripFrontmatter(raw).trim(), "Corpo.");
});

test("seoCheck copes with CRLF bodies", () => {
  const body = goodPost.body.replace(/\n/g, "\r\n");
  assert.deepEqual(seoCheck({ ...goodPost, body }, routes), []);
  assert.match(
    seoCheck({ ...goodPost, body: "# H1\r\n" + body }, routes)[0],
    /h1/i,
  );
});
