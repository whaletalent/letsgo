# Agent Post Covers Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every post the redator writes gets a generated cover image, made by `scripts/images/generate.py` (FLUX.1 schnell, free) outside the agent job.

**Architecture:** The redator never touches the generator or its keys. It writes a cover prompt and alt text into `.agent/pr.json` and the alt into the post's frontmatter. A new `cover` job (fresh runner, only the Cloudflare secrets, no App token) validates the prompt, runs the generator and uploads the JPEG. The existing `publish` job (App token, no Cloudflare secrets) checks the image and adds it to the agent's branch as one extra commit before pushing. The site finds a cover by file name, so new posts need no code change.

**Tech Stack:** Python 3 + `requests` (generator), zod (schemas), sharp (re-encode), GitHub Actions, Velite.

**Spec:** `docs/superpowers/specs/2026-12-06-letsgo-v1-design.md` (agents section; this plan extends it: the spec has no post images).

## Global Constraints

- Keys never in versioned files; CI reads `CF_ACCOUNT_ID` and `CF_API_TOKEN` from repository secrets, locally from `.env` (already in `.env.example`).
- Least privilege: the agent job gets no new secret or tool; the Cloudflare secrets live only in the `cover` job; the App token stays only in `publish`.
- Free only: the `cover` job never sets `IMAGE_ALLOW_PAID`; the model is fixed to `flux-1-schnell`.
- A cover is optional: a failed or refused generation publishes the post without one (the placeholder shows), never blocks the PR.
- Cover file: `public/ilustracoes/posts/<slug>.jpg`, 1024×1024 JPEG, quality 74, at most 400 KB.
- UI text pt-BR; code, commits and docs English; Conventional Commits.

## Review Focus

- A prompt that tries to steer the image toward text, logos, faces or real brands: the house style suffix forbids them and the prompt validator refuses URLs and over-long prompts.
- The generator returns something that is not a JPEG, or a huge file: `publish` checks magic bytes and size before committing.
- A post whose cover generation failed: the page renders the placeholder, the test suite still passes.
- A hand-made cover (the 3 seed posts) and an agent cover for the same slug: the hand map wins.
- The `cover` job running when the redator wrote no `pr.json` (refused run): it exits cleanly with no artifact, `publish` proceeds.

---

### Task 1: Cover contract in the agent output

**Files:**
- Modify: `scripts/publish.ts` (`redatorPrSchema`)
- Modify: `velite.config.ts` (optional `coverAlt` on posts)
- Modify: `.claude/agents/redator.md`, `docs/editorial.md` (how to write the prompt and alt)
- Test: `test/publish.test.ts`

**Interfaces:**
- Produces: `redatorPrSchema` gains `cover?: { prompt: string; alt: string }`; `coverPromptSchema` exported (10–400 chars, no `http`, no `@`, no newlines). Post frontmatter gains `coverAlt?: string` (10–160 chars).

- [ ] Test: `parseOutput(redatorPrSchema, …)` accepts a valid cover, accepts no cover, refuses a prompt with a URL, a 401-char prompt and a 9-char alt.
- [ ] Implement the schema fields; add `coverAlt` to the post schema.
- [ ] Redator instructions: describe a still-life or landscape scene for the post's subject, in English, without text, logos, brands or people's faces; write the same alt in pt-BR to `coverAlt` and `cover.alt`.
- [ ] `npm test`, commit `feat(agents): add the cover prompt to the redator output`.

### Task 2: The cover job

**Files:**
- Create: `scripts/images/cover.ts` (reads `.agent/pr.json`, builds the full prompt, calls the generator)
- Create: `scripts/images/requirements.txt` (`requests==2.32.5`)
- Modify: `.github/workflows/redator.yml` (new `cover` job: `needs: [prepare, write]`, `if: needs.write.result == 'success'`; `publish` adds `cover` to `needs` and runs when `cover` succeeded or failed)
- Test: `test/cover.test.ts`, `test/workflows.test.ts`

**Interfaces:**
- Produces: `buildCoverPrompt(prompt: string): string` = prompt + house style suffix (`"Editorial travel photograph, soft natural light, warm paper tones, shallow depth of field. No text, no letters, no logos, no people's faces."`); artifact `cover-image` holding `cover.jpg` when one was made.

- [ ] Test `buildCoverPrompt` appends the suffix once and keeps the prompt.
- [ ] `cover.ts`: no `pr.json` or no `cover` → exit 0 with no file; else `execFileSync("python3", ["scripts/images/generate.py", full, "-o", out, "-m", "flux-1-schnell"])` (no shell). Generator failure → warning, exit 0.
- [ ] Workflow job: checkout at the base, `pip install -r scripts/images/requirements.txt`, download `agent-output`, run `node scripts/images/cover.ts` with only `CF_ACCOUNT_ID` / `CF_API_TOKEN` in `env`, upload `cover-image` if it exists. `permissions: {}`.
- [ ] `test/workflows.test.ts`: the `cover` job has no App token step and no `IMAGE_ALLOW_PAID`; no other job reads the Cloudflare secrets.
- [ ] Commit `feat(agents): generate the post cover in its own job`.

### Task 3: Publish adds the cover

**Files:**
- Modify: `scripts/publish.ts` (`addCover(branch, slug, file, cwd)`)
- Modify: `.github/workflows/redator.yml` (`publish` downloads `cover-image`, tolerates its absence)
- Test: `test/publish.test.ts`

**Interfaces:**
- Produces: `checkCover(bytes: Buffer): void` (JPEG magic `FF D8 FF`, ≤ 2 MB raw); `addCover(...)` re-encodes with sharp to 1024 px, q74, writes `public/ilustracoes/posts/<slug>.jpg` and commits it on the branch as the bot (`chore(content): add the cover for <slug>`), after `verifyCommits` passed.

- [ ] Tests: PNG bytes refused; 3 MB refused; a valid JPEG ends as one new commit touching only that path; no file → branch unchanged.
- [ ] Implement; a refused image logs a warning and publishes without it.
- [ ] Commit `feat(agents): add the generated cover to the post branch`.

### Task 4: The site reads agent covers

**Files:**
- Modify: `src/lib/illustrations.ts` (`postCover(slug, coverAlt?)`)
- Modify: `src/components/PostCard.tsx`, `src/app/blog/[slug]/page.tsx`
- Test: `test/illustrations.test.ts`

- [ ] Tests: a hand-mapped slug returns its map entry; a slug with `public/ilustracoes/posts/<slug>.jpg` and an alt returns that file; a slug with neither returns `undefined`.
- [ ] Implement with `existsSync` at build time (static export, so it runs once per build).
- [ ] Commit `feat: show generated post covers`.

### Task 5: Setup docs and a local dry run

- [ ] `docs/agents-setup.md`: add the `CF_ACCOUNT_ID` / `CF_API_TOKEN` secrets (Cloudflare token scoped to Workers AI only).
- [ ] `docs/runbook.md`: local test `python3 scripts/images/generate.py "<prompt>" -o /tmp/x.jpg` with a local `.env`; first-run check that the `cover` job is green and the PR has one cover commit.
- [ ] Commit `docs: document the cover job`.
