# Agents setup

This guide sets up the Claude Code agents that run in GitHub Actions for the
`whaletalent/letsgo` repository. The owner does these steps once, in the browser
and in a terminal. Nothing here needs to be committed.

## 1. Create the GitHub App

The agents act as a GitHub App named `letsgo-bot`, so their comments and pull
requests do not come from a personal account.

1. Open GitHub, go to the `whaletalent` account settings, then **Developer settings**
   and **GitHub Apps**, then **New GitHub App**.
2. Name: `letsgo-bot`. Homepage URL: the repository URL.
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
9. In the left menu, click **Install App**, then install `letsgo-bot` on the
   `whaletalent` account, and select **Only select repositories**: `whaletalent/letsgo`.
   Do not install it on any other repository.

Also keep `.github/CODEOWNERS` in place: it asks the owner (`@whaletalent`) to
review any change under `.github/` and `scripts/`. Turn on "Require review from
Code Owners" in the ruleset when you want that enforced.

## 2. Store the App secrets

Run these in a terminal, from the repository folder, with the `gh` CLI logged
in as the owner. Replace `<app-id>` with the App ID from step 8.

```bash
gh secret set LETSGO_APP_ID --body "<app-id>" --repo whaletalent/letsgo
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

## 5. Sync the workflow labels

The labels are defined in `.github/labels.yml`. To create or update them on
GitHub, run the sync script with an account that can write to the repository.
Use a personal `gh` account, not the bot:

```bash
GH_TOKEN=$(gh auth token --user <your-gh-login>) npx tsx scripts/sync-labels.ts
```

The script runs `gh label create --force` for each label, so it is safe to run
again after a change to `labels.yml`.

## Checklist

- [ ] GitHub App `letsgo-bot` created, with the four permissions above and no webhook
- [ ] App installed only on `whaletalent/letsgo`
- [ ] `LETSGO_APP_ID` and `LETSGO_APP_PRIVATE_KEY` set; local `.pem` deleted
- [ ] `CLAUDE_CODE_OAUTH_TOKEN` set; `ANTHROPIC_API_KEY` not set; usage credits off
- [ ] `TRAVELPAYOUTS_TOKEN` set (optional)
- [ ] Labels synced with `scripts/sync-labels.ts`
