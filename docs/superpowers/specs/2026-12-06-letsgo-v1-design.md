# letsGo v1 — design

Date: 2026-12-06 · Status: approved design, ready for plans

## What it is

letsGo is a Brazilian blog about traveling cheap and using miles, built as a **portfolio project**.
AI agents propose pitches, write articles and check facts; one person approves each pitch with a
label and each article with a merge. Everything happens in a public GitHub repository, and the v1
costs **R$ 0 per month** beyond the Claude subscription the owner already pays.

Visual reference: design canvas https://claude.ai/artifact/DGPwCPBmWBfxymeA1zychF (10 artboards).
The full product (v2, paid services) is https://claude.ai/artifact/E1SCaT2Fm292TLa7vsWqZ7 and is
**out of scope**.

## Hard constraints

- No server, no database, no paid service. The site is a static export on GitHub Pages.
- Repository `whaletalent/letsgo`, public, MIT, following the house standard in
  `~/Work/Pessoal/.github/templates` (Node 24, ESLint flat + Prettier, Conventional Commits,
  `ci.yml` / `deploy.yml` / `pr-title.yml`, dependabot, `main` ruleset, merge commits only).
- Site URL: `https://whaletalent.github.io/letsgo/` (base path `/letsgo`).
- UI copy in Brazilian Portuguese only (overrides the template's "en + pt-BR"); code, commits and
  docs in English.
- No reader data leaves the browser: no e-mail, no login, no upload, no analytics cookies.
- No affiliate links, ads or sponsored content.

## Stack

| Concern | Choice |
|---|---|
| Framework | Next.js 16 App Router, `output: "export"`, `trailingSlash: true`, `basePath` from `NEXT_PUBLIC_BASE_PATH` (same as scrawl) |
| Styling | Tailwind CSS 4; tokens below |
| Content | MDX in `content/`, compiled by **Velite** (`velite build` before `next build`), frontmatter validated by Velite's Zod schema |
| Data | YAML in `data/`, parsed with `yaml` and validated with Zod at build |
| Tests | `node --test` via `tsx` for logic; Playwright for 3 smoke flows |
| Search | Pagefind, indexed after build over `out/` |
| Feeds | Static route handlers (`force-static`) writing RSS 2.0 |
| Agents | `anthropics/claude-code-action` in GitHub Actions, auth with the owner's `CLAUDE_CODE_OAUTH_TOKEN` (Claude Max); agents act through a GitHub App token |
| PR previews | Optional: Vercel Hobby (non-commercial) connected to the repo |

## Look (from the canvas)

Fonts: Instrument Serif (display, italic for emphasis), Inter Tight (body 400/500/600),
JetBrains Mono (codes, numbers, eyebrows). Colors: paper `#F5F2EC`, ink `#10201F`, accent coral
`#F2603F`, sea `#0F6E6A`, mint `#DCEDE8`, sun `#F6C453`, teal `#4FB3A9`, sand `#E9E4DB`,
muted text `#4D5957`. Easing `cubic-bezier(.23,1,.32,1)`; pressables `:active { scale(.97) }`;
hover effects only under `(hover:hover) and (pointer:fine)`; `prefers-reduced-motion` and
`prefers-reduced-transparency` honored. Image slots stay as labelled striped placeholders (`.ph`).

## Pages and routes

| Route | Canvas board | Content |
|---|---|---|
| `/` | Main | hero + origin chips, "Compensa?" calculator, "Para onde vou com X milhas", pillars, latest posts, how-it's-made pipeline (6 steps), holidays rail, RSS-by-city block |
| `/blog/` | Blog | search (Pagefind), pillar + format filters, featured post, RSS block |
| `/blog/[slug]/` | Post | progress bar, sticky TOC, 30-second summary, "how this text was made" card (issue + PR numbers from frontmatter), sources list |
| `/temas/[pilar]/` | Pilar | pillar hub, level tabs (localStorage progress), programs, glossary |
| `/ferramentas/` | Ferramentas | tool grid with persona filter, transfer-bonus simulator |
| `/destinos/` | Destinos | filters + budget slider over `data/destinos.yml` |
| `/saindo-de/[cidade]/` | Origem | city routes table, related posts, feed link |
| `/bastidores/` | Bastidores | approval board demo, agents, rules, locks, cost, latest PRs (GitHub API at build) |
| `/sobre/` | Sobre | about, no-money section, FAQ, "suggest a pitch" → prefilled GitHub issue URL |
| `/painel/` | Painel | miles balances, followed route feeds, saved items; localStorage only; "erase my data" with confirm |
| `/rss.xml`, `/rss/[cidade].xml` | — | RSS 2.0 |

## Content model

Collections (Velite), files `content/<type>/<slug>.mdx`, types `guias`, `noticias`, `relatos`.

Frontmatter (all required unless marked):

```yaml
title: string (10–90 chars)
description: string (50–160 chars)
date: ISO date
updated: ISO date (optional)
type: guia | noticia | relato
pillar: milhas | cartoes | passagens | hospedagem | destinos | datas | tendencias | noticias
format: vale-a-pena | quanto-custa | saindo-de | testei | erros | comparativo | guia
cidades: [city slug] | [todas]       # drives /saindo-de and per-city RSS
readingMinutes: integer (computed by Velite, not authored)
summary: { label: string, value: string }[] (optional, 2–4 items)  # "30-second summary"
sources: { label: string, url: url, checkedAt: ISO date }[] (min 1)
process: { issue: int, pr: int, corrections: int } (optional)       # "how this was made" card
draft: boolean (default false)
```

`relato` additionally requires `author: string` and `tripDate: ISO date` (rule: first-person
reports only for trips the signer really made).

## Data files (`data/`, each item has `source` and `checkedAt`)

- `cidades.yml`: `{ slug, name, iata, region }` — the origin cities: v1 has 3 (Belém, Manaus, São Luís), more planned later.
- `programas.yml`: `{ slug, name, kind: aerea|banco|hotel, bestFor }`.
- `milheiro.yml`: `{ program, valueBRL }` — reference value per 1,000 miles.
- `destinos.yml`: `{ slug, name, region, style[], days, milesFrom: {cityIata: miles}, cashFrom }` (marked "estimativa" in UI).
- `glossario.yml`: `{ term, definition }`.
- `generated/` (not authored, written by CI): `ptax.json`, `rotas/<iata>.json`.

## Tools (pure functions, browser-side)

- **Compensa?** `centsPerMile = (cashPrice - taxes) / miles * 1000` (R$ per thousand miles).
  Verdict: `>= 24` → "Compensa muito", `>= 17` → "Compensa", else "Pague em dinheiro".
  Invalid input (miles ≤ 0, taxes ≥ price) → verdict "Confira os números".
- **Transferência bonificada:** `miles = floor(points * ratio * (1 + bonusPct/100))`; value in R$
  uses `milheiro.yml` for the target program.
- **Para onde vou:** destinations where `milesFrom[origin] <= budget`, sorted ascending, best = cheapest.
- **Feriados:** national holidays for a year computed locally (fixed dates + Easter-based
  Carnaval, Sexta-feira Santa, Corpus Christi); each holiday reports `bridge` days (Tue/Thu → 1).
- **Câmbio:** PTAX sell rate from `generated/ptax.json`; card spend total = `amountUSD * ptax * (1 + 0.035)`
  (IOF 3.5 % on international card purchases).

## Data jobs (GitHub Actions, free)

- `data.yml` daily 17:00 UTC (`0 17 * * *`, after the BCB closing PTAX): fetch PTAX (BCB Olinda OData, last business day within 7 days),
  Travelpayouts cheapest prices per origin (token in secret `TRAVELPAYOUTS_TOKEN`; skipped if absent),
  write `data/generated/*` on branch `dados` (unprotected, bot-only), then trigger `deploy.yml`.
- `deploy.yml` checks out `dados:data/generated` before building; on missing files the build
  uses committed fallbacks in `data/fallback/` and the UI shows the fallback date.

## Agents

Four agents in `.claude/agents/`; editorial manual (with the SEO rules) in `docs/editorial.md`;
root `CLAUDE.md` stays short and code-only.

| Agent | Trigger | Model | Can | Cannot |
|---|---|---|---|---|
| pauteiro | cron Mon 10:00 UTC (07:00 BRT) + dispatch | sonnet | read a prepared context pack, open ≤5 issues labelled `pauta-proposta` | write files, open PRs, add `aprovada` |
| redator | overnight queue, cron 06:00 UTC (03:00 BRT): oldest issue labelled `aprovada` by an admin | sonnet | write the article **and its SEO** (title, description, slug, internal links, alt texts) in `content/**`, `data/**`; open 1 PR per run | touch anything else, merge |
| checador | PR from `agent/*` touching `content/**` | sonnet or opus, chosen by a 5-case trial | read the diff, the numbers table and pre-fetched source excerpts; review, request changes, add `checado` | edit files |
| manutencao | cron day 1 + dispatch | sonnet | fix broken links, refresh stale `data/` with sources, add internal links from older posts to new ones | delete content, touch code |

Automations without AI: SEO check (`content:check` in CI), guards, daily data job, monthly
Search Console report issue (`relatorio.yml`).

Locks: `main` ruleset (PR + green `checks`, `seo`, `check-paths`, `conventional-commits`), workflows skip PRs
from forks, the redator queue only takes issues whose `aprovada` label was added by an admin, at most 2 agent PRs
per UTC day, agent permissions in `.claude/settings.json`.

Usage: agents run on the owner's Claude Max subscription token and share its 5-hour and weekly
limits, so the redator runs at night. Every run logs its tokens to the job summary; the plan-usage
share per article is measured with `/usage` during the rollout and recorded in `docs/usage.md`.

## Out of scope (v2)

Custom domain, e-mail alerts, accounts/login, Índice do milheiro from reader data, affiliates,
WhatsApp, receipts upload, SerpApi, Postgres.
