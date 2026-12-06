# letsGo

A cheap-travel and airline-miles blog, written by AI agents and approved by people. A portfolio project.

[![CI](https://github.com/whaletalent/letsgo/actions/workflows/ci.yml/badge.svg)](https://github.com/whaletalent/letsgo/actions/workflows/ci.yml)
[![Deploy](https://github.com/whaletalent/letsgo/actions/workflows/deploy.yml/badge.svg)](https://github.com/whaletalent/letsgo/actions/workflows/deploy.yml)

**▶ Live: https://whaletalent.github.io/letsgo/**

## What it is

A static Brazilian Portuguese blog about cheap travel and airline miles. Posts are drafted by AI agents and approved by a person before publishing.

## How it works

Next.js exports a fully static site to `out/`, deployed to GitHub Pages by GitHub Actions. There is no backend.

## Tech stack

| Layer    | Tools                                                            |
| -------- | ---------------------------------------------------------------- |
| Frontend | Next.js (static export), React, Tailwind CSS 4                   |
| Backend  | None (static)                                                    |
| Tooling  | TypeScript (strict), ESLint, Prettier, node:test, GitHub Actions |

## Running locally

Requires Node 24 (`nvm use`).

```bash
npm ci
npm run dev
```

## Scripts

| Script                 | What it does          |
| ---------------------- | --------------------- |
| `npm run dev`          | Start the dev server  |
| `npm run build`        | Production build      |
| `npm run lint`         | ESLint                |
| `npm run format`       | Format with Prettier  |
| `npm run format:check` | Check formatting (CI) |
| `npm run typecheck`    | TypeScript, no emit   |
| `npm test`             | Run the unit tests    |
| `npm run e2e`          | Playwright e2e tests  |

## License

[MIT](LICENSE)
