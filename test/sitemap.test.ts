import assert from "node:assert/strict";
import { test } from "node:test";
import sitemap from "../src/app/sitemap";
import { getCities } from "../src/lib/data";
import { PILLARS } from "../src/lib/taxonomy";

test("sitemap lists tools, destinations, every pillar and city, but not the panel", () => {
  const urls = sitemap().map((e) =>
    new URL(e.url).pathname.replace(/^\/letsgo/, ""),
  );
  for (const p of ["/ferramentas/", "/destinos/"])
    assert.ok(urls.includes(p), p);
  for (const slug of Object.keys(PILLARS)) {
    assert.ok(urls.includes(`/temas/${slug}/`), slug);
  }
  for (const c of getCities()) {
    assert.ok(urls.includes(`/saindo-de/${c.slug}/`), c.slug);
  }
  assert.ok(!urls.some((u) => u.startsWith("/painel")));
});
