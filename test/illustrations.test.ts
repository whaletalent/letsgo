import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import { test } from "node:test";
import {
  agentIcon,
  illustrationFiles,
  postCover,
} from "../src/lib/illustrations";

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
