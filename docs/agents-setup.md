# Agents setup

This guide sets up the Claude Code agents that run in GitHub Actions for the
`whaletalent/letsgo` repository. The owner does these steps once, in the browser
and in a terminal. Nothing here needs to be committed.

## 1. Create the GitHub App

The agents act as a GitHub App named `letsgo-blog-bot`, so their comments and pull
requests do not come from a personal account.

### The name must be exactly `letsgo-blog-bot`

The App's slug, `letsgo-blog-bot` (its user is `letsgo-blog-bot[bot]`), is written into
the code, not read from a setting. It is used by:

- the four agent workflows: the bot identity step (`/users/letsgo-blog-bot%5Bbot%5D`
  gives the `bot_id`), `bot_name` and `allowed_bots`;
- `ci.yml`: `check-paths` runs on PRs from `agent/*` or by `letsgo-blog-bot[bot]`;
- `scripts/guards/pr-cap.ts`: the daily cap counts PRs by `letsgo-blog-bot[bot]`;
- the checador's job `if` (PRs opened by `letsgo-blog-bot[bot]`);
- `scripts/queue/next-approved.ts`: the bot never counts as an approver;
- the Bastidores page (`src/lib/github.ts`): PRs by `letsgo-blog-bot[bot]` show as
  "letsgo-blog-bot".

Before you create the App, check that the name is free. GitHub refuses an App
name that a user or organization already holds ("Name is reserved for the
account"), so check both forms. Both must fail with "Not Found" (HTTP 404); if
either prints something, the name is taken:

```bash
gh api '/users/letsgo-blog-bot' --jq .login
gh api '/users/letsgo-blog-bot%5Bbot%5D' --jq .id
```

(The first name chosen, `letsgo-bot`, was taken by a user account, which is how
the App ended up as `letsgo-blog-bot`.)

After you create and install the App, the second command must print its user id.

If the name is taken, pick another one (say `<name>`) and change every file
that holds the slug. List them with:

```bash
git grep -n 'letsgo-blog-bot' -- . ':!docs/superpowers'
```

Today that is `.github/workflows/{pauteiro,redator,checador,manutencao,ci}.yml`,
`scripts/guards/pr-cap.ts`, `scripts/queue/next-approved.ts`,
`src/lib/github.ts`, the tests that pin them (`test/workflows.test.ts`,
`test/guards.test.ts`, `test/queue.test.ts`, `test/github.test.ts`), and these
docs. Replace both forms: `letsgo-blog-bot[bot]` (and `letsgo-blog-bot%5Bbot%5D` in the
URL) and the bare `letsgo-blog-bot` in `allowed_bots`. Then run `npm test`.

### Steps

1. Open GitHub, go to the `whaletalent` account settings, then **Developer settings**
   and **GitHub Apps**, then **New GitHub App**.
2. Name: `letsgo-blog-bot`, exactly (see above). Homepage URL: the repository URL.
3. **Webhook:** uncheck **Active**. The agents do not need a webhook.
4. **Repository permissions**, set these and leave everything else at "No access":
   - Contents: **Read and write**
   - Issues: **Read and write**
   - Pull requests: **Read and write**
   - Metadata: **Read-only** (GitHub sets this by default)
   - **Do NOT grant "Workflows".** Without it GitHub rejects any push from the
     bot that touches `.github/workflows/`. This matters because the `check-paths`
     job's workflow file comes from the PR itself under `pull_request`, so the
     permission is what keeps an agent from editing the guard's own workflow.
5. **Where can this GitHub App be installed?** choose **Only on this account**.
6. Click **Create GitHub App**.
7. On the app page, under **Private keys**, click **Generate a private key**.
   A `.pem` file downloads.
8. Note the **App ID** shown at the top of the app page.
9. In the left menu, click **Install App**, then install `letsgo-blog-bot` on the
   `whaletalent` account, and select **Only select repositories**: `whaletalent/letsgo`.
   Do not install it on any other repository.

Also keep `.github/CODEOWNERS` in place: it asks the owner (`@whaletalent`) to
review any change under `.github/` and `scripts/`. Turn on "Require review from
Code Owners" in the ruleset when you want that enforced. Note that the owner is
the only code owner, and GitHub does not let you approve your own PR: with that
rule on, the owner's own PRs that touch `.github/` or `scripts/` cannot be
merged unless the owner is a bypass actor of the ruleset (add yourself under
"Bypass list" in the ruleset).

## 2. Store the App secrets

Run these in a terminal, from the repository folder, with the `gh` CLI logged
in as the owner. Replace `<client-id>` with the **Client ID** shown on the App's page (it starts with `Iv`; `actions/create-github-app-token` v3 deprecated the numeric App ID).

```bash
gh secret set LETSGO_CLIENT_ID --body "<client-id>" --repo whaletalent/letsgo
gh secret set LETSGO_APP_PRIVATE_KEY --repo whaletalent/letsgo < key.pem
```

Then delete the local key file, so the private key exists only in the secret store:

```bash
rm key.pem
```

If the downloaded file has a different name, use that name in both commands.

## 3. Store the Claude token

The agents use the owner's Claude plan. They do not use API billing.

1. In a terminal, run:

   ```bash
   claude setup-token
   ```

   This opens a browser login and prints a long-lived OAuth token. The token
   lasts one year.
2. Save it straight into the secret store. Do not write it to a file, and do
   not paste it into a chat or an issue:

   ```bash
   gh secret set CLAUDE_CODE_OAUTH_TOKEN --repo whaletalent/letsgo
   ```

   Paste the token at the prompt, then press Enter.

Notes:

- Agents use the same limits as interactive use of the owner's plan: the same
  5-hour window and the same weekly limit. Heavy agent runs use up the same
  quota the owner uses by hand.
- **Do not set `ANTHROPIC_API_KEY`** as a secret or in the workflows. When it is
  present, it takes precedence over the OAuth token and bills the Anthropic API.
- Usage credits are the only way to pay for more than the plan includes. Keep
  them off.
- The OAuth token is meant for ordinary personal use. Check the current plan
  terms before running automated workloads with it.
- The token expires after one year. Put a reminder in the calendar and repeat
  step 3 before it expires.

## 4. Optional: Travelpayouts token

`TRAVELPAYOUTS_TOKEN` enables the daily route-price data job. It is free. Get
the token from the Travelpayouts profile page. No affiliate links are required.

```bash
gh secret set TRAVELPAYOUTS_TOKEN --repo whaletalent/letsgo
```

Without this secret, the data job skips cleanly.

## 5. Cloudflare Workers AI keys (post covers)

`CF_ACCOUNT_ID` and `CF_API_TOKEN` let the redator's `cover` job draw each new
post's cover image with `flux-1-schnell`, which is on the Workers AI free tier.
Set them before the first redator run. Without them the `cover` job warns
that the secrets are missing and makes no image; the PR still opens, but every
redator PR is red on the "every published post has a cover" test until a
cover is added by hand (runbook, section 2.2.1).

1. In the Cloudflare dashboard, copy the **Account ID** (Workers AI page or the
   account home).
2. Go to **My Profile**, **API Tokens**, **Create Token**, **Create Custom
   Token**. Permission: **Account**, **Workers AI**, **Read** and **Edit**,
   and nothing else. Account Resources: include only this account.
3. Save both straight into the secret store:

```bash
gh secret set CF_ACCOUNT_ID --repo whaletalent/letsgo
gh secret set CF_API_TOKEN --repo whaletalent/letsgo
```

Only the `cover` job reads these secrets (the agent and `publish` do not).
`IMAGE_ALLOW_PAID` is never set in CI, so a paid model can't run there.

## 6. Sync the workflow labels

The labels are defined in `.github/labels.yml`. To create or update them on
GitHub, run the sync script with an account that can write to the repository.
Use a personal `gh` account, not the bot:

```bash
GH_TOKEN=$(gh auth token --user <your-gh-login>) npx tsx scripts/sync-labels.ts
```

The script runs `gh label create --force` for each label, so it is safe to run
again after a change to `labels.yml`.

## Checklist

- [ ] `gh api '/users/letsgo-blog-bot' --jq .login` and `gh api '/users/letsgo-blog-bot%5Bbot%5D' --jq .id` both returned 404 before creating the App
- [ ] GitHub App `letsgo-blog-bot` created (exactly that name), with the four permissions above and no webhook
- [ ] After installing, `gh api '/users/letsgo-blog-bot%5Bbot%5D' --jq .id` prints the App's user id
- [ ] App installed only on `whaletalent/letsgo`
- [ ] `LETSGO_CLIENT_ID` and `LETSGO_APP_PRIVATE_KEY` set; local `.pem` deleted
- [ ] `CLAUDE_CODE_OAUTH_TOKEN` set; `ANTHROPIC_API_KEY` not set; usage credits off
- [ ] `TRAVELPAYOUTS_TOKEN` set (optional)
- [ ] Labels synced with `scripts/sync-labels.ts`
- [ ] `CF_ACCOUNT_ID` and `CF_API_TOKEN` set (token scoped to Workers AI Read/Edit, this account only); `IMAGE_ALLOW_PAID` not set. Without them every redator PR opens red on the cover test until a cover is added (runbook 2.2.1)
