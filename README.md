# letsGo

A cheap-travel and airline-miles blog, written by AI agents and approved by people. A portfolio project.

[![CI](https://github.com/whaletalent/letsgo/actions/workflows/ci.yml/badge.svg)](https://github.com/whaletalent/letsgo/actions/workflows/ci.yml)
[![Deploy](https://github.com/whaletalent/letsgo/actions/workflows/deploy.yml/badge.svg)](https://github.com/whaletalent/letsgo/actions/workflows/deploy.yml)

**▶ Live: https://whaletalent.github.io/letsgo/**

## What it is

letsGo is a static Brazilian Portuguese blog about cheap travel and airline miles for readers leaving from Belém, Manaus and São Luís. Four Claude Code agents propose pitches, write articles, fact-check them and keep the site tidy, all inside GitHub Actions. Nothing is published without a person approving the pitch and merging the pull request. It is a portfolio project by whaletalent.

![letsGo home page](docs/img/home.png)

## How it works

Next.js exports a fully static site to `out/`, deployed to GitHub Pages by GitHub Actions. There is no backend.

```mermaid
flowchart LR
  P[Pitch issue<br/>pauteiro] --> L[aprovada label<br/>owner]
  L --> R[Redator<br/>agent job, read-only]
  R --> U[Publish job<br/>validates, opens PR]
  U --> C[Checador<br/>comment review]
  C --> O[Owner review]
  O --> M[Merge]
  M --> G[GitHub Pages]
```

## How the agents work

- **Four agents**, defined in `.claude/agents/`. The _pauteiro_ proposes up to 5 pitches a week as issues. The _redator_ writes one article for the oldest approved pitch. The _checador_ fact-checks each agent PR and only comments. The _manutencao_ agent fixes broken links and stale data once a month.
- **Trusted publish jobs.** Each agent job runs on a read-only token and only writes `.agent/*.json` and files under `content/` and `data/`; a trusted step after the agent commits those (agents run no git), and the job uploads that commit as a git bundle. A separate `publish` job on a fresh runner validates the output (schemas, branch names, commit paths, closing keywords) and is the only thing that writes to GitHub, with a short-lived GitHub App token.
- **Guards.** The agents may touch only `content/` and `data/`; `check-paths` and the workspace check enforce it. Deny rules block shell tricks, a daily cap allows 2 agent PRs per UTC day, only an admin's `aprovada` label counts, fork PRs get no agent run, and the bot cannot edit workflows.
- **Human gate.** The checador never approves. A person approves each pitch by label and merges each PR.

More detail: [editorial manual](docs/editorial.md), [agents setup](docs/agents-setup.md), [owner runbook](docs/runbook.md).

## Tech stack

| Layer    | Tools                                                                 |
| -------- | --------------------------------------------------------------------- |
| Frontend | Next.js (static export), React, Tailwind CSS 4, Velite (MDX content)  |
| Backend  | None (static); Pagefind for search                                    |
| Agents   | Claude Code in GitHub Actions, GitHub App, zod-validated output       |
| Tooling  | TypeScript (strict), ESLint, Prettier, node:test, Playwright, Actions |

## Running locally

Requires Node 24 (`nvm use`).

```bash
npm ci
npm run dev
```

## Scripts

| Script                  | What it does                                 |
| ----------------------- | -------------------------------------------- |
| `npm run dev`           | Start the dev server                         |
| `npm run build`         | Build the content, export the site, index it |
| `npm run lint`          | ESLint                                       |
| `npm run format`        | Format with Prettier                         |
| `npm run format:check`  | Check formatting (CI)                        |
| `npm run typecheck`     | TypeScript, no emit                          |
| `npm test`              | Run the unit tests                           |
| `npm run e2e`           | Playwright e2e tests                         |
| `npm run content:check` | Validate content and run the SEO check       |
| `npm run data:ptax`     | Fetch the PTAX exchange rate                 |
| `npm run data:routes`   | Fetch route prices (needs a token)           |
| `npm run eval:checador` | Score the checador on planted errors         |

## Cost

| Item          | Cost                                                                                            |
| ------------- | ----------------------------------------------------------------------------------------------- |
| Hosting       | R$ 0 (GitHub Pages)                                                                             |
| CI and agents | R$ 0 on the free Actions tier                                                                   |
| Claude        | The owner's plan usage, no API billing; measured after the dry run in [usage.md](docs/usage.md) |

## License

[MIT](LICENSE)
