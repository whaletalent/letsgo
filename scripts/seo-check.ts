// Deterministic SEO and link check for published posts. Prints
// `file: problem` lines and exits 1 on any problem.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

type SeoPost = {
  slug: string;
  title: string;
  description: string;
  body: string;
};

const fold = (s: string) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

const normalizeRoute = (href: string): string => {
  const path = href.split(/[#?]/)[0] ?? "";
  const withLead = path.startsWith("/") ? path : `/${path}`;
  return withLead.endsWith("/") ? withLead : `${withLead}/`;
};

const MD_LINK = /\[[^\]]*\]\((\/[^)\s]*)\)/g;
const JSX_HREF = /href=\{?["'`](\/[^"'`]*)["'`]/g;

function internalLinks(body: string): string[] {
  const links: string[] = [];
  for (const re of [MD_LINK, JSX_HREF]) {
    for (const m of body.matchAll(re)) links.push(m[1] as string);
  }
  return links;
}

function firstParagraph(body: string): string {
  const lines = body
    .split("\n")
    .filter((l) => !/^\s*(#|>|import |export )/.test(l));
  const blocks = lines.join("\n").split(/\n\s*\n/);
  return blocks.find((b) => b.trim() !== "") ?? "";
}

export function seoCheck(post: SeoPost, routes: Set<string>): string[] {
  const problems: string[] = [];
  const known = new Set([...routes].map(normalizeRoute));

  const t = post.title.length;
  if (t < 30 || t > 60) problems.push(`title has ${t} characters (want 30-60)`);
  const d = post.description.length;
  if (d < 120 || d > 160)
    problems.push(`description has ${d} characters (want 120-160)`);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(post.slug) || post.slug.length > 60)
    problems.push(
      `slug "${post.slug}" is not ascii kebab-case up to 60 characters`,
    );
  if (/^# /m.test(post.body)) problems.push("body has an h1 (use ## headings)");

  const links = internalLinks(post.body);
  if (links.length < 2)
    problems.push(`${links.length} internal link(s) (want at least 2)`);
  for (const link of new Set(links)) {
    if (!known.has(normalizeRoute(link)))
      problems.push(`broken internal link ${link}`);
  }

  const words = new Set(fold(post.title).match(/\p{L}{4,}/gu) ?? []);
  const para = new Set(
    fold(firstParagraph(post.body)).match(/\p{L}{4,}/gu) ?? [],
  );
  if (![...words].some((w) => para.has(w)))
    problems.push("first paragraph mentions no word of the title");

  return problems;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { getPosts } = await import("../src/lib/content");
  const { getCities } = await import("../src/lib/data");
  const { PILLAR_SLUGS } = await import("../src/lib/taxonomy");

  const posts = getPosts();
  const routes = new Set<string>([
    "/",
    "/blog/",
    "/sobre/",
    "/ferramentas/",
    "/destinos/",
    "/painel/",
    "/bastidores/",
    ...posts.map((p) => p.url),
    ...PILLAR_SLUGS.map((s) => `/temas/${s}/`),
    ...getCities().map((c) => `/saindo-de/${c.slug}/`),
  ]);

  const dirs = {
    guia: "guias",
    noticia: "noticias",
    relato: "relatos",
  } as const;
  let failed = 0;
  for (const post of posts) {
    const file = `content/${dirs[post.type]}/${post.slug}.mdx`;
    // Velite's `body` is compiled code: check the source text instead.
    const raw = readFileSync(file, "utf8");
    const source = raw.replace(/^---\n[\s\S]*?\n---\n/, "");
    for (const problem of seoCheck({ ...post, body: source }, routes)) {
      console.log(`${file}: ${problem}`);
      failed += 1;
    }
  }
  if (failed > 0) {
    console.error(`seo-check: ${failed} problem(s)`);
    process.exit(1);
  }
  console.log(`seo-check: ${posts.length} post(s) ok`);
}
