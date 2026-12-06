// Build-output guard: with a base path (GitHub Pages serves under /letsgo)
// every root-relative href/src in the export must start with that base.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ATTR =
  /\b(href|src|action|poster|srcset|imagesrcset)=(?:"([^"]*)"|'([^']*)')/g;

function htmlFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return htmlFiles(path);
    return e.name.endsWith(".html") ? [path] : [];
  });
}

export function checkOut(dir: string, base: string): string[] {
  const offenders: string[] = [];
  for (const file of htmlFiles(dir)) {
    const html = readFileSync(file, "utf8");
    for (const m of html.matchAll(ATTR)) {
      const value = m[2] ?? m[3] ?? "";
      // srcset values are comma-separated "url descriptor" candidates.
      const urls = m[1].endsWith("srcset")
        ? value.split(",").map((c) => c.trim().split(/\s+/)[0])
        : [value];
      for (const href of urls) {
        if (!href.startsWith("/") || href.startsWith("//")) continue;
        if (href === base || href.startsWith(`${base}/`)) continue;
        offenders.push(`${file}:${href}`);
      }
    }
  }
  return offenders;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  if (base === "") {
    console.log("check-out: no base path set, skipping");
  } else {
    const bad = checkOut("out", base);
    if (bad.length > 0) {
      console.error(`check-out: ${bad.length} link(s) outside ${base}:`);
      for (const b of bad) console.error(`  ${b}`);
      process.exit(1);
    }
    console.log(`check-out: all root-relative links are under ${base}`);
  }
}
