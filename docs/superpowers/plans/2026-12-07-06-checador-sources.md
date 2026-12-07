# Checador Sources Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The checador gets the passages it must check, and the redator's output passes the publish job. On the first local run (PR #13), 12 of 16 numbers could not be confirmed, although none was wrong. Two things caused it: the redator named its sources with aliases (`R400 = https://…`) outside the table rows, so only 1 of 3 sources was fetched; and each excerpt keeps the first 3,000 characters of paragraphs with digits, which on a law is the preamble. Also, the local guide misses the `em-redacao` step.

**Architecture:** `fetch-sources.ts` reads the `## Números` table as rows (`{ url, quote }`), resolving `NAME = URL` definitions inside the section. It builds each excerpt from the paragraphs that contain that source's quotes first, then fills up with paragraphs that have digits, as today. The redator writes the full URL in every row. Nothing changes in the checador agent or its workflow.

**Tech Stack:** TypeScript, linkedom + Readability (already used), Node test runner.

**Spec:** `docs/superpowers/specs/2026-12-06-letsgo-v1-design.md` (agents: the checador checks every number against its source).

## Global Constraints

- Source text stays data: every excerpt stays under `untrusted_source_text`; the SSRF guard and size caps in `realGet` are unchanged.
- At most `MAX_URLS` (30) URLs. `MAX_EXCERPT` goes from 3,000 to 6,000 characters per source.
- A quote that is not on the page is not invented or paraphrased: the excerpt only ever holds the page's own paragraphs.
- Code, commits and docs in English; Conventional Commits.

## Review Focus

- A row whose source is an alias defined in the section, or a Markdown link: the URL is found and the quote is attached to it.
- A quote with different spacing, line breaks, curly quotes or a trailing period from the page text: it still matches (normalized comparison).
- A quote that matches no paragraph (paraphrase, summarized by WebFetch): the excerpt falls back to the digit paragraphs; nothing breaks.
- Quoted paragraphs bigger than the cap: the excerpt is truncated at `MAX_EXCERPT` and still starts with the quoted paragraphs.
- An alias line outside `## Números` (for example in `## SEO`) is ignored.

---

### Task 1: Read the table as rows

**Files:**
- Modify: `scripts/context/fetch-sources.ts` (`parseNumerosRows`, `parseNumerosUrls` kept as a wrapper)
- Test: `test/context.test.ts`

**Interfaces:**
- Produces: `parseNumerosRows(prBody: string): { url: string; quote: string }[]`. A row's URL is the first http(s) URL in its source cell, or the URL of a `NAME = URL` line in the section when the cell is `NAME`. The quote is the third cell without surrounding quotes. `parseNumerosUrls` returns the distinct URLs of those rows, plus any URL from a definition line, in order (same result as today for full-URL tables).

- [ ] Tests: the existing `parseNumerosUrls` test still passes. A table with `R400 = https://a.gov/400` above it and rows `| 7 dias | R400 | "O prazo será de 7 (sete) dias" |` gives `{ url: "https://a.gov/400", quote: "O prazo será de 7 (sete) dias" }`. A definition in `## SEO` is ignored. An unknown alias gives no row.
- [ ] Implement; run `npm test`.
- [ ] Commit `fix(agents): read source aliases in the Números table`.

### Task 2: Excerpts start with the quoted paragraphs

**Files:**
- Modify: `scripts/context/fetch-sources.ts` (`excerptOf(html, quotes)`, `fetchSources(urls, get, quotesByUrl?)`, CLI `--file` passes the quotes)
- Test: `test/context.test.ts`

**Interfaces:**
- Produces: `fetchSources(urls, get, quotesByUrl?: Map<string, string[]>)`. With no quotes the behavior is today's.

- [ ] Tests (fake `get`, HTML with a 4,000-character preamble of digit paragraphs, then `<p>Art. 10. O prazo será de 7 (sete) dias.</p>`): with the quote `O prazo será de 7 (sete) dias`, the excerpt contains that paragraph; without quotes it does not (today's cut). A quote with a line break and curly quotes still matches. An unmatched quote falls back to the digit paragraphs. The total stays ≤ 6,000 characters.
- [ ] Implement: normalize both sides (NFC, collapse whitespace, straighten quotes, lower-case, drop a final period); a paragraph matches when it contains the quote, or the quote's first 60 normalized characters. Put matched paragraphs first, in page order, then digit paragraphs not already included.
- [ ] Commit `fix(agents): put the quoted passages first in source excerpts`.

### Task 3: The redator writes full URLs; the local guide matches CI

**Files:**
- Modify: `.claude/agents/redator.md`, `docs/editorial.md` (the Números table: the full URL in every row, no aliases; the quote is copied from the page, not from a summary)
- Modify: `docs/local-run.md` (Redator: add `gh issue edit "$ISSUE" --add-label em-redacao` before `pin-issue.ts`, as the CI prepare job does; Checador: note that `fetch-sources.ts --file` now reads aliases and quotes)
- Test: `test/agents.test.ts` if it asserts the redator's instructions (keep any existing assertion green)

- [ ] `scripts/publish.ts`: `redatorPrSchema.draft` becomes `z.boolean().default(false)`. In the local run the redator wrote `{ slug, body }` without `draft`, and the publish job would have refused the whole article for it. Test: a `pr.json` without `draft` parses as `draft: false`; `draft: "yes"` is still refused.
- [ ] Make the changes; run `npm test`, `npm run format:check`.
- [ ] Commit `fix(agents): full source URLs, a default draft flag and the em-redacao step`.
