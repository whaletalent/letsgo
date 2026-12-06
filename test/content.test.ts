import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  filterByCity,
  getPillars,
  getPost,
  getPosts,
} from "../src/lib/content";
import { PILLARS } from "../src/lib/taxonomy";

// Properties, not counts: these must keep holding as real articles arrive.
const SEEDS = [
  "lisboa-60-mil-milhas",
  "como-juntar-milhas-sem-viajar",
  "nova-tabela-de-resgate",
];

test("getPosts is newest first and never returns a draft", () => {
  const posts = getPosts();
  const dates = posts.map((p) => p.date);
  assert.deepEqual(dates, [...dates].sort().reverse());
  assert.ok(posts.every((p) => !p.draft));
  assert.equal(getPost("rascunho-exemplo"), undefined);
  assert.ok(!posts.some((p) => p.slug === "rascunho-exemplo"));
});

test("the published seeds are all present", () => {
  const slugs = getPosts().map((p) => p.slug);
  for (const slug of SEEDS) assert.ok(slugs.includes(slug), slug);
  assert.equal(new Set(slugs).size, slugs.length, "slugs are unique");
});

test("getPosts({ city }) is filterByCity over the published posts", () => {
  for (const city of ["belem", "manaus"]) {
    assert.deepEqual(
      getPosts({ city }).map((p) => p.slug),
      filterByCity(getPosts(), city).map((p) => p.slug),
    );
  }
  const belem = getPosts({ city: "belem" });
  assert.ok(belem.some((p) => p.cidades.includes("todas")));
  assert.ok(belem.some((p) => p.slug === "lisboa-60-mil-milhas"));
  assert.ok(
    !getPosts({ city: "manaus" }).some(
      (p) => p.slug === "lisboa-60-mil-milhas",
    ),
  );
});

test("posts carry slug, url, toc and reading time", () => {
  const post = getPost("lisboa-60-mil-milhas");
  assert.ok(post);
  assert.equal(post.url, "/blog/lisboa-60-mil-milhas/");
  assert.ok(post.toc.length >= 2);
  assert.ok(post.readingMinutes >= 1);
  assert.equal(post.summary?.length, 4);
});

test("getPillars lists every pillar and their counts sum to the posts", () => {
  const pillars = getPillars();
  assert.deepEqual(
    pillars.map((p) => p.slug),
    Object.keys(PILLARS),
  );
  assert.equal(
    pillars.find((p) => p.slug === "milhas")?.name,
    "Milhas e pontos",
  );
  assert.equal(
    pillars.reduce((n, p) => n + p.count, 0),
    getPosts().length,
  );
});

test("velite build fails naming the file and field of an invalid post", () => {
  const out = mkdtempSync(join(tmpdir(), "velite-bad-"));
  try {
    const res = spawnSync(
      "npx",
      ["velite", "build", "--strict", "--config", "velite.config.ts"],
      {
        encoding: "utf8",
        env: {
          ...process.env,
          VELITE_ROOT: "test/fixtures/bad-post/content",
          VELITE_OUT: out,
        },
      },
    );
    const output = `${res.stdout}${res.stderr}`;
    assert.notEqual(res.status, 0);
    assert.match(output, /bad\.mdx/);
    assert.match(output, /description/);
    assert.match(output, /sem-fontes\.mdx/);
    assert.match(output, /sources/);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});
