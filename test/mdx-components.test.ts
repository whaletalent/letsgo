import assert from "node:assert/strict";
import { before, test } from "node:test";
import { createElement, Fragment, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";

type Mod = typeof import("../src/components/mdx/components");
let mod: Mod;

before(async () => {
  // A `next build` inlines these into next/link; set them before it loads so
  // the rendered hrefs match the /letsgo export.
  process.env.__NEXT_ROUTER_BASEPATH = "/letsgo";
  process.env.__NEXT_TRAILING_SLASH = "true";
  process.env.NEXT_PUBLIC_BASE_PATH = "/letsgo";
  mod = await import("../src/components/mdx/components");
});

const renderA = (href: string) => {
  const { a } = mod.createMdxComponents() as unknown as {
    a: ComponentType<{ href: string; children: string }>;
  };
  return renderToStaticMarkup(createElement(a, { href, children: "x" }));
};

test("internal MDX links get the base path", () => {
  const html = renderA("/blog/lisboa-60-mil-milhas/");
  assert.match(html, /href="\/letsgo\/blog\/lisboa-60-mil-milhas\/"/);
});

test("external MDX links open in a new tab without the opener", () => {
  const html = renderA("https://www.bcb.gov.br/");
  assert.match(html, /href="https:\/\/www\.bcb\.gov\.br\/"/);
  assert.match(html, /target="_blank"/);
  assert.match(html, /rel="noopener noreferrer"/);
});

test("anchors and protocol-relative links stay plain", () => {
  const anchor = renderA("#fontes");
  assert.match(anchor, /href="#fontes"/);
  assert.doesNotMatch(anchor, /target=/);
  assert.match(renderA("//cdn.example/x"), /href="\/\/cdn\.example\/x"/);
});

test("heading slugger dedupes within a document and never returns empty", () => {
  const slug = mod.headingSlugger();
  assert.deepEqual(
    ["Taxas", "Taxas", "Taxas 2", "Taxas", "", "!!!"].map(slug),
    ["taxas", "taxas-2", "taxas-2-2", "taxas-3", "secao", "secao-2"],
  );
  // A fresh slugger starts over.
  assert.equal(mod.headingSlugger()("Taxas"), "taxas");
});

test("TOC ids match the ids the MDX headings render with", () => {
  const toc = [
    { title: "Taxas", url: "#taxas", items: [] },
    {
      title: "A emissão",
      url: "#a-emissao",
      items: [{ title: "Taxas", url: "#taxas-1", items: [] }],
    },
    { title: "Taxas", url: "#taxas-2", items: [] },
  ];
  const items = mod.tocItems(toc);
  assert.deepEqual(
    items.map((i) => i.title),
    ["Taxas", "A emissão", "Taxas"],
  );

  const c = mod.createMdxComponents() as unknown as Record<
    "h2" | "h3",
    ComponentType<{ children: string }>
  >;
  const html = renderToStaticMarkup(
    createElement(
      Fragment,
      null,
      createElement(c.h2, { children: "Taxas" }),
      createElement(c.h2, { children: "A emissão" }),
      createElement(c.h3, { children: "Taxas" }),
      createElement(c.h2, { children: "Taxas" }),
    ),
  );
  const rendered = [...html.matchAll(/<h2 id="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(
    items.map((i) => i.id),
    rendered,
  );
  assert.deepEqual(rendered, ["taxas", "a-emissao", "taxas-3"]);
});
