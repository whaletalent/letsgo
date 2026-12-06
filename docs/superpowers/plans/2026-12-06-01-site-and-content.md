# letsGo v1 · Plan 1 of 3 — Site, content and feeds

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A public repo that builds a static letsGo site on GitHub Pages with the design system, MDX articles validated by schema, blog index, article page, About page, RSS feeds and search.

**Architecture:** Next.js 16 static export under `/letsgo`. Velite compiles `content/**/*.mdx` into typed JSON in `.velite/` before `next build`; pages read only from `src/lib/content.ts`. Feeds are `force-static` route handlers. Pagefind indexes `out/` after build.

**Tech Stack:** Node 24, TypeScript strict, Next.js 16, React 19, Tailwind 4, Velite, Zod, `yaml`, Pagefind, `tsx --test`, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-06-letsgo-v1-design.md`

## Global Constraints

- Static export only: no route may use request-time APIs (`cookies()`, `headers()`, server actions).
- Every internal URL and asset goes through `basePath`; never hard-code `/letsgo`.
- UI copy pt-BR; code, commits, docs English; Conventional Commits.
- Colors, fonts and easing exactly as in the spec's "Look" section.
- Reduced motion: every animation has a `prefers-reduced-motion: reduce` fallback.
- No dependency beyond the stack table without a note in the PR.

## Review Focus

1. **Base path:** a link or `<img>` that works on `npm run dev` but 404s under `/letsgo` on Pages → test in Task 8 (built HTML contains no `href="/` without the prefix).
2. **City slugs with accents:** "São Luís", "Belém" must map to `sao-luis`, `belem` everywhere (routes, feeds, frontmatter) → test in Task 2.
3. **Bad frontmatter:** a post missing `sources` or with a 200-char description must fail the build with the file name in the error → test in Task 3.
4. **Draft posts:** `draft: true` must not appear in lists, feeds, sitemap or search → tests in Tasks 3 and 6.
5. **Empty filters:** blog filters that match nothing show the empty state, not a blank grid → test in Task 5.

---

### Task 1: Repository scaffold from the house template

**Files:**
- Create: repo `~/Work/Pessoal/letsgo` from `~/Work/Pessoal/.github/templates` (dotfiles, `.github/`, `eslint.config.mjs`, `tsconfig.base.json`, `CLAUDE.md` skeleton, `README.md` skeleton)
- Create: `package.json`, `next.config.ts`, `tsconfig.json`, `postcss.config.mjs`, `src/app/layout.tsx`, `src/app/page.tsx`, `test/smoke.test.ts`, `LICENSE` (MIT, whaletalent)
- Modify: `.github/workflows/deploy.yml` (upload path `out`, env `NEXT_PUBLIC_BASE_PATH: ${{ steps.pages.outputs.base_path }}`)

**Interfaces:**
- Produces: npm scripts `dev`, `build` (`velite build && next build && pagefind --site out`), `lint`, `format:check`, `typecheck`, `test` (`tsx --test test/**/*.test.ts`), `e2e`.

- [ ] **Step 1:** `git init -b main`, copy the template files, set the identity to the whaletalent noreply (check with `git log --format='%ae'` after the first commit).
- [ ] **Step 2:** Write `test/smoke.test.ts` asserting `next.config.ts` exports `output: "export"` and `trailingSlash: true`.
- [ ] **Step 3:** Run `npm test` → FAIL (no config).
- [ ] **Step 4:** Add `next.config.ts` copied from `scrawl/apps/web/next.config.ts` (same `basePath` and `distDir` handling); placeholder `page.tsx` with `<h1>letsGo</h1>`.
- [ ] **Step 5:** Run `npm test && npm run lint && npm run typecheck && NEXT_PUBLIC_BASE_PATH=/letsgo npm run build` → all pass, `out/index.html` exists.
- [ ] **Step 6:** Create the GitHub repo with `GH_TOKEN=$(gh auth token --user whaletalent) gh repo create whaletalent/letsgo --public --source . --remote origin` and set the remote to `git@github.com-pessoal:whaletalent/letsgo.git`; enable Pages (source: GitHub Actions).
- [ ] **Step 7:** Commit `chore: scaffold from house template`, push to `main`, confirm `deploy.yml` publishes `https://whaletalent.github.io/letsgo/`.
- [ ] **Step 8:** Only now apply the `main` ruleset like jabuti (PR required, checks `checks` + `conventional-commits`, merge commit only, no force-push or deletion), disable squash/rebase, enable auto-delete branches, secret scanning + push protection. Every later task goes branch → PR → green CI → merge.

### Task 2: Shared utilities — slugs, dates, money

**Files:**
- Create: `src/lib/format.ts`, `test/format.test.ts`

**Interfaces:**
- Produces: `slugify(text: string): string`, `formatBRL(value: number): string`, `formatMiles(n: number): string`, `formatDate(iso: string): string`, `withBase(path: string): string`.

- [ ] **Step 1: Failing tests**

```ts
assert.equal(slugify('São Luís'), 'sao-luis');
assert.equal(slugify('  Belém  do Pará!'), 'belem-do-para');
assert.equal(formatBRL(4082), 'R$ 4.082,00');
assert.equal(formatMiles(60000), '60 mil');
assert.equal(formatMiles(15500), '15,5 mil');
assert.equal(formatDate('2026-12-06'), '6 de dezembro de 2026');
// withBase reads process.env.NEXT_PUBLIC_BASE_PATH
process.env.NEXT_PUBLIC_BASE_PATH = '/letsgo';
assert.equal(withBase('/blog/'), '/letsgo/blog/');
assert.equal(withBase('https://x.com'), 'https://x.com');
```

- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement with `Intl.NumberFormat('pt-BR')` / `Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' })`; `slugify` uses `normalize('NFD')`, strips `̀-ͯ`, collapses non `[a-z0-9]` runs to `-`, trims `-`.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: add formatting and slug helpers`.

### Task 3: Content collections with Velite

**Files:**
- Create: `velite.config.ts`, `src/lib/content.ts`, `content/guias/lisboa-60-mil-milhas.mdx`, `content/guias/como-juntar-milhas-sem-viajar.mdx`, `content/noticias/nova-tabela-de-resgate.mdx`, `test/content.test.ts`, `test/fixtures/bad-post/content/guias/bad.mdx`
- Modify: `.gitignore` (`.velite`), `tsconfig.json` (path `#content` → `./.velite`)

**Interfaces:**
- Consumes: `slugify` (Task 2).
- Produces: type `Post` (spec frontmatter + `slug`, `url` = `/blog/<slug>/`, `body` compiled MDX code, `toc: {title, url, items}[]`, `readingMinutes`); functions in `src/lib/content.ts`: `getPosts(opts?: { pillar?: string; format?: string; city?: string }): Post[]` (no drafts, newest first), `getPost(slug: string): Post | undefined`, `getPillars(): { slug: string; name: string; count: number }[]`.

- [ ] **Step 1: Failing tests** in `test/content.test.ts`:
  - `getPosts()` returns 3 seed posts sorted by `date` desc and excludes a seed with `draft: true`.
  - `getPosts({ city: 'belem' })` includes posts with `cidades: [todas]`.
  - running `velite build --config velite.config.ts` with `cwd` = `test/fixtures/bad-post` exits non-zero and stderr contains `bad.mdx` and `description`.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Write `velite.config.ts` with one collection per type, Zod rules exactly as the spec's frontmatter block (lengths, enums, `sources.min(1)`, `relato` refinement requiring `author` + `tripDate`), `s.toc()`, `s.mdx()`, `readingMinutes` via `s.metadata()`.
- [ ] **Step 4:** Write the 3 seed posts. The Lisboa post is a **guia** (third person, `process: {issue: 41, pr: 42, corrections: 2}`), every number linked in `sources`. Body text comes from the canvas Post artboard rewritten out of first person.
- [ ] **Step 5:** `npm test` → PASS.
- [ ] **Step 6:** Commit `feat: add MDX content collections with schema`.

### Task 4: Design system and layout shell

**Files:**
- Create: `src/app/globals.css`, `src/components/Nav.tsx`, `src/components/Footer.tsx`, `src/components/Placeholder.tsx`, `src/components/Button.tsx`, `src/components/Chip.tsx`, `test/e2e/shell.spec.ts`, `playwright.config.ts`
- Modify: `src/app/layout.tsx`

**Interfaces:**
- Consumes: `withBase` (Task 2).
- Produces: `<Placeholder label="Foto · Lisboa" ratio="4/3" round? />`, `<Button href? variant="ink"|"paper"|"accent">`, `<Chip pressed onClick>`; CSS utilities `.serif`, `.mono`, `.u` (draw underline), `.rise` (entrance), `.glass`; Tailwind theme tokens `paper ink accent sea mint sun teal sand muted`.

- [ ] **Step 1:** Write `shell.spec.ts`: at 1440 and 390 widths `/` shows nav links Blog, Ferramentas, Destinos, Milhas, Bastidores, Sobre (desktop) / a menu button with `aria-expanded` toggling (mobile); footer contains "projeto de portfólio"; with `reducedMotion: 'reduce'` the `.rise` element has `animation-name: none`.
- [ ] **Step 2:** `npm run e2e` → FAIL.
- [ ] **Step 3:** Port the canvas `parts/helmet.html` styles into `globals.css` (`@theme` tokens, fonts via `next/font/google`), nav and footer from the v1 canvas `parts/nav.html` / `parts/footer.html` as components. Nav "Seguir por RSS" button links to `/saindo-de/belem/#rss`; the city chip is added in Plan 2.
- [ ] **Step 4:** `npm run e2e` → PASS.
- [ ] **Step 5:** Commit `feat: add design system and layout shell`.

### Task 5: Blog index with filters

**Files:**
- Create: `src/app/blog/page.tsx`, `src/components/blog/BlogFilters.tsx` (client), `src/components/PostCard.tsx`, `src/lib/filter-posts.ts`, `test/filter-posts.test.ts`

**Interfaces:**
- Consumes: `getPosts`, `getPillars`, `Post` (Task 3).
- Produces: `filterPosts(posts: PostSummary[], f: { pillar: string; format: string; q: string; sort: 'recent' | 'read' }): PostSummary[]` where `PostSummary = Pick<Post, 'slug'|'title'|'description'|'pillar'|'format'|'date'|'readingMinutes'|'url'>`; `<PostCard post feature? />`.

- [ ] **Step 1: Failing tests:** pillar `'todos'` returns all; `q: 'LISBOA'` matches case- and accent-insensitively ("lisboa", "Lísboa"); a filter combination with no match returns `[]`; `sort: 'read'` orders by `readingMinutes` asc.
- [ ] **Step 2:** FAIL → implement → PASS.
- [ ] **Step 3:** Page renders featured post (newest `guia`), filter chips with `aria-pressed`, grid, empty state "Nada por aqui com esses filtros" + "Limpar filtros" button, RSS block linking `/rss.xml`. Server component passes summaries to the client filter component.
- [ ] **Step 4:** Extend `shell.spec.ts`: choosing a pillar with no posts shows the empty state; "Limpar filtros" restores the grid.
- [ ] **Step 5:** Commit `feat: add blog index with filters`.

### Task 6: Article page

**Files:**
- Create: `src/app/blog/[slug]/page.tsx`, `src/components/mdx/MDXContent.tsx`, `src/components/mdx/components.tsx` (Callout, Summary, Figure placeholder), `src/components/post/ReadingProgress.tsx`, `src/components/post/Toc.tsx`, `src/components/post/ProcessCard.tsx`, `src/components/post/Sources.tsx`

**Interfaces:**
- Consumes: `getPost`, `getPosts`, `Post` (Task 3), `formatDate` (Task 2).
- Produces: `generateStaticParams()` over non-draft posts; `generateMetadata` (title, description, canonical with base path, Open Graph).

- [ ] **Step 1:** Add e2e: `/blog/lisboa-60-mil-milhas/` shows h1, "Resumo em 30 segundos" with 4 items, a TOC whose link for the second heading gets `aria-current="true"` after scrolling to it, the process card linking `https://github.com/whaletalent/letsgo/issues/41` and `/pull/42`, and a Sources list with ≥1 external link `rel="noopener"`.
- [ ] **Step 2:** FAIL → implement (TOC via IntersectionObserver; progress bar `transform: scaleX`, hidden under reduced motion; ProcessCard renders only when `process` exists) → PASS.
- [ ] **Step 3:** Commit `feat: add article page`.

### Task 7: RSS feeds and sitemap

**Files:**
- Create: `src/lib/rss.ts`, `src/app/rss.xml/route.ts`, `src/app/rss/[cidade]/route.ts`, `src/app/sitemap.ts`, `src/app/robots.ts`, `test/rss.test.ts`
- Consumes later: `data/cidades.yml` list (Plan 2 Task 1). Until then `rss/[cidade]` uses a temporary `['belem']` list in `src/lib/rss.ts` marked `// replaced in Plan 2 Task 1`.

**Interfaces:**
- Produces: `buildFeed(opts: { title: string; link: string; posts: Post[] }): string` (RSS 2.0, items: title, link absolute, guid, pubDate RFC 822, description escaped).

- [ ] **Step 1: Failing tests:** output parses as XML (use `fast-xml-parser` devDependency); `&` in a title is escaped; item link is `https://whaletalent.github.io/letsgo/blog/<slug>/`; drafts absent; city feed for `belem` contains `cidades: [todas]` posts.
- [ ] **Step 2:** FAIL → implement (`export const dynamic = 'force-static'`, `generateStaticParams` for cities) → PASS.
- [ ] **Step 3:** Add `<link rel="alternate" type="application/rss+xml">` in the layout.
- [ ] **Step 4:** Commit `feat: add RSS feeds and sitemap`.

### Task 8: Search, About page and the build-output guard

**Files:**
- Create: `src/components/Search.tsx` (client, loads `withBase('/pagefind/pagefind.js')` dynamically), `src/app/sobre/page.tsx`, `src/lib/issue-url.ts`, `test/issue-url.test.ts`, `scripts/check-out.ts`, `test/check-out.test.ts`
- Modify: `src/app/blog/page.tsx` (search box), `package.json` (`postbuild`: `tsx scripts/check-out.ts`)

**Interfaces:**
- Produces: `suggestionIssueUrl(kind: 'pauta' | 'correcao', fields: { a: string; b: string }): string` → `https://github.com/whaletalent/letsgo/issues/new?template=sugestao.yml&labels=sugestao-leitor&title=...&body=...` (URL-encoded); `checkOut(dir: string, base: string): string[]` returns offending file:href pairs.

- [ ] **Step 1: Failing tests:** `suggestionIssueUrl('pauta', {a: 'Dá para ir a Santiago?', b: ''})` contains `labels=sugestao-leitor` and an encoded `Santiago`; `checkOut` on a fixture with `href="/blog/"` returns that file, and with `href="/letsgo/blog/"` returns `[]`.
- [ ] **Step 2:** FAIL → implement → PASS. `scripts/check-out.ts` exits 1 when `checkOut('out', process.env.NEXT_PUBLIC_BASE_PATH)` is non-empty and the base path is set.
- [ ] **Step 3:** Build `/sobre/` from the Sobre artboard: no-money section, agents + `[SEU NOME]` team, FAQ accordion (`<details>`), suggestion form that opens `suggestionIssueUrl(...)` in a new tab (no POST), privacy notice "Sem upload de comprovante". Add `.github/ISSUE_TEMPLATE/sugestao.yml` (fields: tipo, pergunta/página, fonte).
- [ ] **Step 4:** Blog search: input with label "Buscar no blog"; results list; on dev (no Pagefind) shows "Busca disponível no site publicado".
- [ ] **Step 5:** `NEXT_PUBLIC_BASE_PATH=/letsgo npm run build` → passes, `out/pagefind/` exists, guard clean.
- [ ] **Step 6:** Commit `feat: add search, about page and base-path guard`; open the PR, wait for CI, merge, confirm the live site.
