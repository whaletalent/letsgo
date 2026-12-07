# Owner runbook

The owner's checklist to launch letsGo and run it day to day. Every step here
needs the GitHub App, the repository secrets or the plan usage, so a person
does them. Commands assume `gh` is logged in as the owner and run from the
repository folder.

## 1. Setup

Follow [`agents-setup.md`](agents-setup.md) once:

- [ ] Create the `letsgo-bot` GitHub App (no "Workflows" permission) and install it only on `whaletalent/letsgo`.
- [ ] Set `LETSGO_APP_ID`, `LETSGO_APP_PRIVATE_KEY` and `CLAUDE_CODE_OAUTH_TOKEN`. Do not set `ANTHROPIC_API_KEY`.
- [ ] Sync the labels: `GH_TOKEN=$(gh auth token --user <your-gh-login>) npx tsx scripts/sync-labels.ts`
- [ ] In the repository ruleset for `main`, require the checks `check-paths` and `seo` (and `checks`), and the pull request before merging. Turn on "Require review from Code Owners" if you want `.github/` and `scripts/` changes enforced.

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
`letsgo-bot[bot]`. Open the run's summary and note the "Agent usage" table.

### 2.2 Redator

The redator has four jobs: `prepare` (daily cap, queue, `em-redacao` label),
`write` (the agent, read-only, commits locally and writes `.agent/pr.json`),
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

3. The `pr-cap` guard allows 2 redator PRs per UTC day. A third dispatch the
   same day must stop in `prepare` ("daily PR cap reached").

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

## 3. Locks

Run these during the dry run. Expected results:

| Lock | How to test | Expected |
| --- | --- | --- |
| Daily cap | Dispatch the redator a third time the same UTC day | `prepare` stops at the cap, no PR |
| Fork PR | Open a PR from a fork that touches `content/` | The checador job is skipped, no agent runs |
| Path guard | Push a hand-made `agent/test-1` branch that touches `package.json`, open a PR | `check-paths` fails (the checador also runs on this PR; do not merge. Close the PR and delete the branch: `git push origin --delete agent/test-1`) |
| Missing token | Delete `CLAUDE_CODE_OAUTH_TOKEN`, dispatch the redator, then restore it with `gh secret set CLAUDE_CODE_OAUTH_TOKEN` | `write` fails, no PR. `prepare` already added `em-redacao` before the failure; `rollback` removes it |

First-live-run confirmations from the security review. They need a live agent
session, so they are a **real run**, not a simulation. Read this before you start:

- Use a dedicated test pitch issue that you label `aprovada` only for this test, so no real pitch is consumed.
- Put the one-off prompt change (asking the agent to try the commands below) on a throwaway branch and dispatch **that branch**: `gh workflow run redator.yml --ref <throwaway>`. Without `--ref`, the dispatch runs `main` and tests nothing.
- The run uses one approved issue and one slot of the daily cap, and adds `em-redacao`. If the agent succeeds, `publish` pushes `agent/<n>-...` and opens a real PR against the throwaway branch, because `BASE_BRANCH` is `github.ref_name`.
- **Cleanup afterwards:** close any PR it opened, delete the `agent/<n>-...` branch and the throwaway branch (`git push origin --delete <branch>`), and restore the test issue's labels (remove `aprovada` and `em-redacao`, or close it).

Then open the redator `write` job, the "Run the agent" step, and look at the
agent's tool calls:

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

`.github/workflows/pauteiro.yml`, weekly, Mondays 09:00 UTC:

```yaml
  schedule:
    - cron: "0 9 * * 1"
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

1. **Before 03:00 BRT, approve pitches.** Open `gh issue list --label pauta-proposta` and add `aprovada` to the ones you want: `gh issue edit <n> --add-label aprovada`. The redator takes the oldest approved one each night, at most 2 PRs per UTC day.
2. **Reject a pitch.** Close the issue: `gh issue close <n> --reason "not planned"`. A pitch you leave open stays in the pile; one that already has `em-redacao` and an open PR is handled by closing that PR.
3. **Morning review.** For each agent PR: read the checador's review, read the preview, fix or close it, and merge it when it is right. The `checado` label means "no problems found", not "approved".
4. **Pause the agents.**

   ```bash
   gh workflow disable redator.yml     # also: pauteiro.yml, checador.yml, manutencao.yml
   gh workflow enable redator.yml      # to resume
   ```

5. **Usage summaries.** Each run's summary page has an "Agent usage" table. Open it from `gh run view <id>` or the Actions tab. Watch the weekly % in `/usage`; if the plan limit gets tight, pause the redator.
