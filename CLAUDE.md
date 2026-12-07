# CLAUDE.md

Instructions for AI coding agents working in this repository. Keep it short and current.

## What this is

letsGo: a static blog about cheap travel and miles, written by AI agents and approved by people. A portfolio project.

## Stack

- Node 24 · TypeScript (strict)
- Next.js (static export) · React · Tailwind CSS 4
- CI/CD: GitHub Actions → GitHub Pages

## Commands (they mirror CI)

```bash
npm ci
npm run dev
npm run lint
npm run format:check
npm run typecheck
npm test
npm run build
```

## Architecture

- `src/app/…`: Next.js App Router pages; `next build` exports a static site to `out/`.
- `test/…`: Node test runner tests, run with `tsx`.
- No backend: everything is built at deploy time.
- Content agents (`.claude/agents/`) follow `docs/editorial.md`, not this file.

## Conventions

- Branch from `main`, open a pull request, merge only with green CI.
- Commit messages and PR titles follow Conventional Commits (`feat:`, `fix:`, `chore:`…).
- New behaviour comes with tests.
- UI text is Brazilian Portuguese only (pt-BR); code, commits and docs in English.
- New environment variables are documented in `.env.example`.

## Don't

- Commit secrets or a real `.env`.
- Push directly to `main`.
- Add a dependency without a clear need.
