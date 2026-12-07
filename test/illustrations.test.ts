import assert from "node:assert/strict";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { agentIcon, illustrationFiles } from "../src/lib/illustrations";
import { postCover } from "../src/lib/post-covers";

test("every illustration file exists in public/", () => {
  for (const src of illustrationFiles()) {
    assert.ok(existsSync(`public${src}`), `missing ${src}`);
  }
});

test("every published post has a cover", () => {
  for (const dir of ["content/guias", "content/noticias"]) {
    for (const file of readdirSync(dir)) {
      if (file === "rascunho-exemplo.mdx") continue;
      const slug = file.replace(/\.mdx$/, "");
      assert.ok(postCover(slug), `no cover for ${slug}`);
    }
  }
});

test("each of the four agents has an icon", () => {
  for (const name of ["Pauteiro", "Redator", "Checador", "Manutenção"]) {
    assert.ok(agentIcon(name), `no icon for ${name}`);
  }
});

function fixtureRoot(slugs: string[]): string {
  const root = mkdtempSync(join(tmpdir(), "covers-"));
  mkdirSync(join(root, "public/ilustracoes/posts"), { recursive: true });
  for (const slug of slugs) {
    writeFileSync(join(root, `public/ilustracoes/posts/${slug}.jpg`), "x");
  }
  return root;
}

test("a hand-mapped cover wins over a generated file", () => {
  const root = fixtureRoot(["lisboa-60-mil-milhas"]);
  try {
    const cover = postCover("lisboa-60-mil-milhas", "outro texto aqui", root);
    assert.equal(cover?.src, "/ilustracoes/post-lisboa.jpg");
  } finally {
    rmSync(root, { recursive: true });
  }
});

test("a generated file is used with its alt", () => {
  const root = fixtureRoot(["post-novo"]);
  try {
    assert.deepEqual(postCover("post-novo", "Mala aberta sobre a cama", root), {
      src: "/ilustracoes/posts/post-novo.jpg",
      alt: "Mala aberta sobre a cama",
    });
    assert.equal(postCover("post-novo", undefined, root)?.alt, "");
  } finally {
    rmSync(root, { recursive: true });
  }
});

test("no map entry and no file gives no cover", () => {
  const root = fixtureRoot([]);
  try {
    assert.equal(postCover("sem-capa", "texto de alt", root), undefined);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test("an invalid slug gives no cover and never touches the filesystem", () => {
  const root = fixtureRoot([]);
  try {
    writeFileSync(join(root, "public/ilustracoes/x.jpg"), "x");
    assert.equal(postCover("../x", "texto de alt", root), undefined);
    assert.equal(postCover("A_b", "texto de alt", root), undefined);
    assert.equal(postCover("", "texto de alt", root), undefined);
  } finally {
    rmSync(root, { recursive: true });
  }
});
