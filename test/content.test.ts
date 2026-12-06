import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { getPillars, getPost, getPosts } from "../src/lib/content";

test("getPosts returns the 3 published seeds, newest first, without drafts", () => {
  const posts = getPosts();
  assert.equal(posts.length, 3);
  const dates = posts.map((p) => p.date);
  assert.deepEqual(dates, [...dates].sort().reverse());
  assert.ok(posts.every((p) => !p.draft));
  assert.equal(getPost("rascunho-exemplo"), undefined);
});

test("getPosts({ city }) includes posts for every city", () => {
  const posts = getPosts({ city: "belem" });
  assert.ok(posts.some((p) => p.cidades.includes("todas")));
  assert.ok(posts.some((p) => p.slug === "lisboa-60-mil-milhas"));
  assert.equal(getPosts({ city: "manaus" }).length, 2);
});

test("posts carry slug, url, toc and reading time", () => {
  const post = getPost("lisboa-60-mil-milhas");
  assert.ok(post);
  assert.equal(post.url, "/blog/lisboa-60-mil-milhas/");
  assert.ok(post.toc.length >= 2);
  assert.ok(post.readingMinutes >= 1);
  assert.equal(post.summary?.length, 4);
});

test("getPillars lists the 8 pillars with non-draft counts", () => {
  const pillars = getPillars();
  assert.equal(pillars.length, 8);
  assert.equal(
    pillars.find((p) => p.slug === "milhas")?.name,
    "Milhas e pontos",
  );
  assert.equal(
    pillars.reduce((n, p) => n + p.count, 0),
    3,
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
