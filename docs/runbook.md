# Owner runbook

The owner's checklist to launch letsGo and run it day to day. Every step here
needs the GitHub App, the repository secrets or the plan usage, so a person
does them. Commands assume `gh` is logged in as the owner and run from the
repository folder.

## 1. Setup

Follow [`agents-setup.md`](agents-setup.md) once:

- [ ] Check that the App name is free: `gh api '/users/letsgo-blog-bot' --jq .login` and `gh api '/users/letsgo-blog-bot%5Bbot%5D' --jq .id` must both fail with "Not Found" (404). The App must be named exactly `letsgo-blog-bot`: the slug is written into the four agent workflows (`bot_id` lookup, `bot_name`, `allowed_bots`), `ci.yml`'s `check-paths`, `scripts/guards/pr-cap.ts`, the checador job's `if`, `scripts/queue/next-approved.ts` and Bastidores (`src/lib/github.ts`). If the name is taken, pick another and change every file listed by `git grep -n 'letsgo-blog-bot' -- . ':!docs/superpowers'` (both `letsgo-blog-bot[bot]` and the bare `letsgo-blog-bot`), then run `npm test`. See [`agents-setup.md`](agents-setup.md#the-name-must-be-exactly-letsgo-blog-bot).
- [ ] Create the `letsgo-blog-bot` GitHub App (no "Workflows" permission) and install it only on `whaletalent/letsgo`. Then the same `gh api` command must print the App's user id.
- [ ] Set `LETSGO_CLIENT_ID` (the App's Client ID), `LETSGO_APP_PRIVATE_KEY` and `CLAUDE_CODE_OAUTH_TOKEN`. Do not set `ANTHROPIC_API_KEY`.
- [ ] Sync the labels: `GH_TOKEN=$(gh auth token --user <your-gh-login>) npx tsx scripts/sync-labels.ts`
- [ ] In the repository ruleset for `main`, require the checks `check-paths`, `seo`, `checks` and `conventional-commits` (the PR-title check from `pr-title.yml`), and the pull request before merging. Turn on "Require review from Code Owners" if you want `.github/` and `scripts/` changes enforced; you are the only code owner and can't approve your own PRs, so also add yourself to the ruleset's bypass list, or your own `.github/`/`scripts/` PRs can't be merged.

## 2. Dry run

How the workflows are built (so the log makes sense): each agent job runs on a
read-only `github.token` and writes `.agent/*.json`. A separate `publish` job,
on a fresh runner, validates that output with `scripts/publish.ts` and posts it
with the App token. Nothing the model writes reaches GitHub any other way.

### 2.1 Pauteiro

```bash
gh workflow run pauteiro.yml
gh run watch   # pick the run
gh issue list --label pauta-proposta
```

Expect up to 5 issues labelled `pauta-proposta` and `agente`, opened by
`letsgo-blog-bot[bot]`. Open the run's summary and note the "Agent usage" table.

### 2.2 Redator

The redator has five jobs: `prepare` (daily cap, queue, `em-redacao` label),
`write` (the agent, read-only and without git, writes the article and `.agent/pr.json`;
a trusted step after it commits `content/` and `data/` on the branch),
`cover` (draws the post's cover image; the only job with the Cloudflare keys),
`publish` (checks the bundle and commits, pushes, opens the PR) and `rollback`
(puts the issue back in the queue if no PR came out).

1. As a non-admin account, add `aprovada` to one pitch. Dispatch the redator:

   ```bash
   gh workflow run redator.yml
   ```

   Expect the `prepare` job summary to say "no approved issue in the queue" and
   the `write` job to be skipped. Only an admin's label counts.

2. As the owner, add the label and dispatch again:

   ```bash
   gh issue edit <n> --add-label aprovada
   gh workflow run redator.yml
   gh run watch
   ```

   Expect, in order: `em-redacao` on the issue; one PR on `agent/<n>-<slug>`
   titled `feat(content): <slug>` with `Closes #<n>`; CI green, including
   `check-paths`, `seo` and `content:check`; a filled `## SEO` table in the PR
   body.

3. The `pr-cap` guard allows the redator to start only while the bot has
   opened fewer than 2 PRs in the current UTC day. It counts every PR by
   `letsgo-blog-bot[bot]`, manutenção PRs included. A third dispatch the same day
   must stop in `prepare` ("daily PR cap reached").

### 2.2.1 Covers

The `cover` job runs `node scripts/images/cover.ts <pr.json> <out.jpg>`, which
calls `scripts/images/generate.py` with `-m flux-1-schnell`, and uploads the
`cover-image` artifact. `publish` re-encodes it (1024x1024 JPEG, at most
400 KB) and adds one bot commit. The keys are in `docs/agents-setup.md`, step 5.

**Local test.** Put `CF_ACCOUNT_ID` and `CF_API_TOKEN` in a local, untracked
`.env` (see `.env.example`). Once, install the generator's dependencies in a
venv (ignored by git), as the `cover` job does:

```bash
python3 -m venv .venv-images && .venv-images/bin/pip install --require-hashes -r scripts/images/requirements.txt
```

Then run the generator with that venv's python:

```bash
.venv-images/bin/python scripts/images/generate.py -o /tmp/x.jpg -m flux-1-schnell -- "<prompt>"
```

The full local path, from a redator `.agent/pr.json` (`cover.ts` calls
`python3`, so the venv goes first on `PATH`; `--env-file` gives it the keys,
which it checks before calling the generator):

```bash
PATH="$PWD/.venv-images/bin:$PATH" node --env-file=.env scripts/images/cover.ts .agent/pr.json /tmp/cover.jpg
```

**First-run check in CI.** After the redator's first PR:

- the `cover` job is green and the run has a `cover-image` artifact;
- the PR has exactly one commit `chore(content): add the cover for <slug>`, by
  the bot, touching only `public/ilustracoes/posts/<slug>.jpg`;
- `check-paths` is green;
- the post shows the cover in the preview, or after the merge.

**A cover is missing** (no Cloudflare secrets, generation failed or was
refused, or the branch has no post named by the slug). The PR still opens,
but `checks` is red on "every published post has a cover" until one is added.
The `publish` job summary shows the reason as a `warning: no cover: ...` line
(`the cover job made no image (see its log)` when the `cover` job made none;
its log then has the `::warning::`, for example the missing secrets), and the
PR body ends with a `## Capa` note saying the PR came out without a cover. Fix
it in one of two ways:

- preferred: generate it locally with the commands above, then commit the JPEG
  at exactly `public/ilustracoes/posts/<slug>.jpg` on the PR branch (1024x1024
  JPEG, at most 400 KB; `check-paths` accepts exactly one added file there);
- or, in a separate PR to `main` (not on the `agent/*` branch, where
  `check-paths` refuses changes to `src/` and other files under `public/`),
  add both the image file under `public/ilustracoes/` and its `POST_COVERS`
  entry for the slug in `src/lib/illustrations.ts` (the "every illustration
  file exists" test needs the file). After it merges, update the agent branch
  from `main`.

**The redator gives up.** When the pitch's numbers can't be sourced, the
redator writes `.agent/skip.json` instead of an article. `publish` then
comments the reason on the issue ("O redator não escreveu esta pauta.") and
removes `aprovada`; `rollback` removes `em-redacao`. No branch, no PR, and the
run is green. Fix the pitch (or wait for the sources) and add `aprovada` again
to retry.

### 2.3 Checador

It runs on the PR by itself (`opened`, `synchronize`, `ready_for_review`). It
skips draft PRs and PRs from forks, and only handles `agent/*` branches or PRs
opened by the bot. It only comments: it never approves, so the merge is yours.

- A clean review: a comment review plus the `checado` label.
- Problems: the review starts with "**Mudanças pedidas**", one PR comment per
  problem, and no `checado` label. Fix the article (or close the PR), and the
  checador runs again on the next push.

### 2.4 Review and merge

- [ ] Check out the PR branch, run `npm ci && npm run dev` and read the article.
- [ ] Merge. The Deploy workflow publishes it.
- [ ] Check that the article is live, present in `/rss.xml` and in the city feed (`/rss/<city>.xml`).

### 2.5 Promoções

`promocoes.yml` ("Agent - promocoes") collects promos for the home rail every
2 days. It has two jobs: `collect` (the agent, read-only) and `publish` (link
check, commit to `dados`, deploy dispatch). First run:

- [ ] Dispatch it: `gh workflow run promocoes.yml`, then `gh run watch`.
- [ ] In `collect`, the "Install bubblewrap for the env scrub" and "Check the workspace after the agent" steps pass.
- [ ] The `agent-output` artifact is uploaded and holds `promos.json` (the agent writes it to `.agent/promos.json`).
- [ ] In `publish`, the "Validate and link-check the promos" step logs how many promos survived ("wrote N promo(s)"). Items that fail the link check are dropped silently: compare with `promos.json` in the artifact to see which. "N invalid item(s) dropped" counts items that broke the item schema (long title, extra key, datetime `validUntil`); the rest still publish. "no promo survived; nothing written" and an agent that wrote no `promos.json` both exit 0 and keep the last good file; "invalid agent file" (bad JSON, non-array `items`, more than 12 items, extra top-level key) fails the job.
- [ ] Publishing is main-only: `publish` has `if: github.ref == 'refs/heads/main'`, so `gh workflow run promocoes.yml --ref <branch>` runs `collect` (handy for testing the prompt) and publishes nothing. Both jobs check out `main`'s code either way.
- [ ] `dados` gets a `data: promos <date>` commit that touches only `data/generated/promocoes.json`.
- [ ] The "Trigger a deploy" step runs only when that file changed. A second run on the same UTC day with the same surviving items commits nothing and dispatches no deploy; a run on a later day always rewrites `updatedAt`/`checkedAt`, so it commits and deploys whenever something survives.
- [ ] After the deploy, the home shows the promo rail.

Notes: the agent action runs with only `contents: read` in this workflow. That
is unverified until this run, so if `collect` fails at the action's token
setup, look there first. The schedule `0 11 */2 * *` fires on day 31 and again
on day 1 (days of month, not a true 48 hours), so at month end it runs twice in a row: two commits and two deploys, no harm.

Warning: a malformed `promocoes.json` on `dados` fails every deploy (`readPromos`
throws by design), so validate before committing. The simplest safe edit is to
delete the file, which hides the rail. If you edit it instead, check it first,
for example `LETSGO_GENERATED_DIR=<dir with the file> npm run build`.

To clear a bad promo, on the `dados` branch edit `data/generated/promocoes.json`
and remove the item (or delete the file to hide the rail), commit and push, then
run the deploy: `gh workflow run deploy.yml --ref main`. The next scheduled run
may bring the promo back. If the agent keeps picking it, tighten the Promoções
rules in [`editorial.md`](editorial.md#promoções).

## 3. Locks

Run these during the dry run. Expected results:

| Lock | How to test | Expected |
| --- | --- | --- |
| Daily cap | Dispatch the redator a third time the same UTC day (the cap counts all bot PRs that day, manutenção included) | `prepare` stops at the cap, no PR |
| Fork PR | Open a PR from a fork that touches `content/` | The checador job is skipped, no agent runs |
| Path guard | Push a hand-made `agent/test-1` branch that touches `package.json`, open a PR | `check-paths` fails. The checador does not run: its `paths` filter only matches `content/**` and `data/**`. Do not merge; close the PR and delete the branch: `git push origin --delete agent/test-1` |
| Missing token | Delete `CLAUDE_CODE_OAUTH_TOKEN`, dispatch the redator, then restore it with `gh secret set CLAUDE_CODE_OAUTH_TOKEN` | `write` fails, no PR. `prepare` already added `em-redacao` before the failure; `rollback` removes it |

First-live-run confirmations from the security review. They need a live agent
session, so they are a **real run**, not a simulation. Read this before you start:

- Use a dedicated test pitch issue that you label `aprovada` only for this test, so no real pitch is consumed.
- Put the one-off prompt change (asking the agent to try the commands below) on a throwaway branch and dispatch **that branch**: `gh workflow run redator.yml --ref <throwaway>`. Without `--ref`, the dispatch runs `main` and tests nothing.
- The run uses one approved issue and one slot of the daily cap, and adds `em-redacao`. If the agent succeeds, `publish` pushes `agent/<n>-...` and opens a real PR against the throwaway branch, because `BASE_BRANCH` is `github.ref_name`.
- **Cleanup afterwards:** close any PR it opened, delete the `agent/<n>-...` branch and the throwaway branch (`git push origin --delete <branch>`), and restore the test issue's labels (remove `aprovada` and `em-redacao`, or close it).

Then open the redator `write` job, the "Run the agent" step, and look at the
agent's tool calls:

- [ ] **The env scrub runs.** The step "Install bubblewrap for the env scrub" is green, and the "Run the agent" log does not mention bubblewrap (no "bubblewrap"/"bwrap" error or warning). If it does, the scrub is not working: stop and fix it before any scheduled run.
- [ ] **`git diff --output=x` is refused.** The tool result says the command was denied (rule `Bash(*--output*)`), and no file `x` exists.
- [ ] **Writing `content/.git/config` or `.agent/sub/.git` is refused.** The Write call is denied (`Write(**/.git/**)`). The step "Check the workspace after the agent" stays green.
- [ ] **`cd` is refused.** The Bash call is denied (`Bash(cd *)`).
- [ ] **`npm run content:check --node-options=…` is refused.** Denied by `Bash(npm *-*)`; only the exact `npm run content:check` runs.
- [ ] **The workspace check fails the job on stray files.** This is the safer test, because the failed check blocks `publish`: nothing is pushed and no PR opens (still clean up the throwaway branch and labels). In the same kind of throwaway branch, make the agent step create a file outside `content/`, `data/` and `.agent/` (for example `touch notes.txt` in a step after the agent). The "Check the workspace after the agent" step fails with "Changed outside content/, data/ and .agent/: notes.txt" in the job summary, and no artifact is uploaded, so `publish` does not run.

## 4. Plan usage

1. In Claude Code run `/usage` and note the session % and the weekly %.
2. Dispatch the redator and let the checador finish on its PR. Wait for both.
3. Run `/usage` again. The difference is the cost of one article.
4. Repeat for 3 articles.
5. Read each job summary's "Agent usage" table (turns, input, cache, output tokens, model) for the tokens.
6. Fill in [`usage.md`](usage.md): one row per agent in the table the Bastidores page reads (whole numbers), the mean weekly % per article, and the projection for 12 articles + 4 pauteiro runs + 1 manutenção run per month.
7. If the projection is above 15 % of the weekly limit, lower the cadence to one article per night on weekdays only (use `cron: "0 6 * * 1-5"` below) and note it in `usage.md`.

## 5. Checador trial

Decide the checador's model. It uses your plan (5 runs per model) and needs a
logged-in `claude`:

```bash
npm run eval:checador -- --model sonnet
npm run eval:checador -- --model opus
```

Paste the totals into [`checador-trial.md`](checador-trial.md), apply its
decision rule and, if needed, change `model:` in `.claude/agents/checador.md`.

## 6. Schedules

Do this in week 5, after the dry run and the usage report. Adding the schedules
is a pull request that you review and merge (the bot cannot change workflows).
Under `on:` in each file, keep `workflow_dispatch:` and add:

`.github/workflows/pauteiro.yml`, weekly, Mondays 10:00 UTC (07:00 BRT):

```yaml
  schedule:
    - cron: "0 10 * * 1"
```

`.github/workflows/redator.yml`, nightly at 03:00 BRT (06:00 UTC):

```yaml
  schedule:
    - cron: "0 6 * * *"
```

`.github/workflows/manutencao.yml`, monthly on day 1 at 09:00 UTC:

```yaml
  schedule:
    - cron: "0 9 1 * *"
```

Also update the "Dispatch-only for now" comment at the top of each file. GitHub
runs schedules from the default branch only, and may delay them a few minutes.
Branch name for manutenção is `agent/manutencao-<YYYY-MM>`.

## 7. Daily routine (about 30 minutes)

1. **Before 03:00 BRT, approve pitches.** Open `gh issue list --label pauta-proposta` and add `aprovada` to the ones you want: `gh issue edit <n> --add-label aprovada`. The redator takes the oldest approved one each night, while the bot has opened fewer than 2 PRs that UTC day (all bot PRs count, manutenção included). Don't edit a pitch's title or body after approving it: the redator skips it (and a run already started on it fails and puts it back). To change it, edit, then remove and add `aprovada` again.
2. **Reject a pitch.** Close the issue: `gh issue close <n> --reason "not planned"`. A pitch you leave open stays in the pile; one that already has `em-redacao` and an open PR is handled by closing that PR.
3. **Morning review.** For each agent PR: read the checador's review, read the preview, fix or close it, and merge it when it is right. The `checado` label means "no problems found", not "approved".
   If you close a redator PR without merging, the issue keeps `em-redacao` and stays out of the queue. Then either remove the label so it is written again (`gh issue edit <n> --remove-label em-redacao`) or close the issue (`gh issue close <n> --reason "not planned"`).
4. **Pause the agents.**

   ```bash
   gh workflow disable redator.yml     # also: pauteiro.yml, checador.yml, manutencao.yml
   gh workflow enable redator.yml      # to resume
   ```

5. **Usage summaries.** Each run's summary page has an "Agent usage" table. Open it from `gh run view <id>` or the Actions tab. Watch the weekly % in `/usage`; if the plan limit gets tight, pause the redator.
