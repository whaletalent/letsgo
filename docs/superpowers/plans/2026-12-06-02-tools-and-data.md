# letsGo v1 · Plan 2 of 3 — Tools, data and the reader pages

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The interactive part of letsGo: validated data files, the calculators, the home page, tools, destinations, per-city pages, pillar hubs, the local-only panel and the free daily data job.

**Architecture:** All tool logic lives in pure functions under `src/lib/calc/` with unit tests; React client components only wire inputs to them. Data comes from YAML in `data/`, validated by Zod in `src/lib/data.ts` at build. Live-ish data (PTAX, cash fares) is fetched by a scheduled workflow into branch `dados` and read at build with committed fallbacks.

**Tech Stack:** as Plan 1, plus `yaml`. No new runtime services.

**Spec:** `docs/superpowers/specs/2026-12-06-letsgo-v1-design.md`

**Depends on:** Plan 1 merged (`withBase`, `slugify`, `formatBRL`, `formatMiles`, `getPosts`, `PostCard`, `Placeholder`, `Button`, `Chip`, `buildFeed`).

## Global Constraints

- Every number shown from `data/` displays its `checkedAt` near it ("conferido em …"); destination costs are labelled "estimativa".
- Thresholds and formulas exactly as in the spec "Tools" section (24 / 17 R$ per thousand miles, IOF 3.5 %).
- Nothing is sent over the network from tool pages; the panel stores only in `localStorage` key `letsgo-painel`.
- Inputs: `inputmode="numeric"`, labels on every field, results announced with `aria-live="polite"`.

## Review Focus

1. **Corrupt or blocked localStorage** (Safari private mode, old schema, hand-edited JSON): the panel must load defaults, never crash → test in Task 7.
2. **Zero and negative inputs** in calculators (0 miles, taxes > price, empty field): show "Confira os números", never `NaN`/`Infinity` → tests in Task 2.
3. **PTAX on weekends/holidays:** BCB returns no quote for that day; the job must walk back up to 7 days → test in Task 8.
4. **Travelpayouts token missing or API down:** job still succeeds, build uses fallback, UI shows fallback date → test in Task 8.
5. **Origin without destination data** (a city in `cidades.yml` missing from a destination's `milesFrom`): destination is excluded, not shown with 0 miles → test in Task 3.

---

### Task 1: Data files and loader

**Files:**
- Create: `data/cidades.yml`, `data/programas.yml`, `data/milheiro.yml`, `data/destinos.yml`, `data/glossario.yml`, `data/fallback/ptax.json`, `src/lib/data.ts`, `test/data.test.ts`
- Modify: `src/lib/rss.ts` (replace the temporary city list with `getCities()`)

**Interfaces:**
- Produces: `getCities(): City[]`, `getCity(slug: string): City | undefined`, `getPrograms(): Program[]`, `getMilheiro(program: string): { valueBRL: number; checkedAt: string }`, `getDestinations(): Destination[]`, `getGlossary(): Term[]`, `getPtax(): { rate: number; date: string; fallback: boolean }`. Types mirror the spec's "Data files" section.

- [ ] **Step 1: Failing tests:** every YAML file parses against its schema; `getCities()` has 12 entries with unique `slug` and 3-letter `iata`; every `milesFrom` key is an IATA present in `cidades.yml`; every `source` is an `https://` URL; `getPtax()` with no `data/generated/ptax.json` returns `fallback: true`.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Write the YAML from the canvas data (12 cities from the Origem artboard; 6 programs from Pilar; 12 destinations from Main/Destinos). Values not verified by a real source get `source` of the official program page and a `# TODO verify` comment; the checador (Plan 3) will open issues for them.
- [ ] **Step 4:** Implement the loader (`fs.readFileSync` + `yaml.parse` + Zod `parse`, cached per process). → PASS.
- [ ] **Step 5:** Commit `feat: add validated data files`.

### Task 2: Calculators

**Files:**
- Create: `src/lib/calc/compensa.ts`, `src/lib/calc/transfer.ts`, `src/lib/calc/budget.ts`, `src/lib/calc/fx.ts`, `test/calc.test.ts`

**Interfaces:**
- Produces:
  - `compensa(i: { cashPrice: number; miles: number; taxes: number }): { valuePerThousand: number | null; verdict: 'Compensa muito' | 'Compensa' | 'Pague em dinheiro' | 'Confira os números' }`
  - `transfer(i: { points: number; ratio: number; bonusPct: number; milheiroBRL: number }): { miles: number; valueBRL: number }`
  - `reachable(dests: Destination[], originIata: string, budget: number): { list: (Destination & { miles: number })[]; best: (Destination & { miles: number }) | null }`
  - `cardSpendBRL(amountUSD: number, ptax: number): number`

- [ ] **Step 1: Failing tests**

```ts
assert.deepEqual(compensa({ cashPrice: 1450, miles: 52000, taxes: 120 }), { valuePerThousand: 25.58, verdict: 'Compensa muito' });
assert.equal(compensa({ cashPrice: 1000, miles: 50000, taxes: 100 }).verdict, 'Compensa');   // 18.00
assert.equal(compensa({ cashPrice: 500, miles: 40000, taxes: 100 }).verdict, 'Pague em dinheiro'); // 10.00
assert.equal(compensa({ cashPrice: 300, miles: 0, taxes: 50 }).verdict, 'Confira os números');
assert.equal(compensa({ cashPrice: 100, miles: 10000, taxes: 150 }).valuePerThousand, null);
assert.deepEqual(transfer({ points: 20000, ratio: 1, bonusPct: 90, milheiroBRL: 20 }), { miles: 38000, valueBRL: 760 });
assert.equal(cardSpendBRL(100, 5.2), 538.2);
// reachable: destination without milesFrom.BEL is excluded; list sorted asc; best = first; budget below all → best null
```

- [ ] **Step 2:** FAIL → implement (round money to 2 decimals with `Math.round(x * 100) / 100`) → PASS.
- [ ] **Step 3:** Commit `feat: add travel calculators`.

### Task 3: Holidays

**Files:**
- Create: `src/lib/calc/holidays.ts`, `test/holidays.test.ts`

**Interfaces:**
- Produces: `easter(year: number): string` (ISO), `holidays(year: number): { date: string; name: string; weekday: number; bridge: 0 | 1; daysOff: number }[]` (national holidays only; `bridge` 1 when Tue/Thu; `daysOff` = consecutive days off including weekend and bridge).

- [ ] **Step 1: Failing tests:** `easter(2027) === '2027-03-28'`; 2027 Carnaval Tuesday `2027-02-09`, Sexta-feira Santa `2027-03-26`, Corpus Christi `2027-05-27`; 2027 list has 12 entries sorted by date; Tiradentes 2027 (Wednesday) has `bridge: 0`; Corpus Christi 2027 (Thursday) has `bridge: 1, daysOff: 4`.
- [ ] **Step 2:** FAIL → implement (anonymous Gregorian algorithm for Easter; dates in UTC) → PASS.
- [ ] **Step 3:** Commit `feat: compute national holidays and bridges`.

### Task 4: Origin city context and per-city pages

**Files:**
- Create: `src/components/city/CityProvider.tsx` (client context, persisted in `localStorage` key `letsgo-cidade`), `src/components/city/CityPicker.tsx` (popover from the nav), `src/app/saindo-de/[cidade]/page.tsx`, `src/components/city/RoutesTable.tsx`
- Modify: `src/components/Nav.tsx` (city chip), `src/app/layout.tsx` (provider)

**Interfaces:**
- Consumes: `getCities`, `getCity`, `getPosts({ city })`, `getRoutes(iata)` (Task 8, returns `[]` until then).
- Produces: `useCity(): { city: City; setCity(slug: string): void }` (default `belem`).

- [ ] **Step 1:** e2e: pick "Manaus" in the nav popover → chip reads "Saindo de Manaus", reload keeps it, "Seguir por RSS" now links `/saindo-de/manaus/#rss`; `/saindo-de/sao-luis/` renders h1 "Passagens baratas saindo de São Luís", the giant IATA `SLZ`, the feed address ending `rss/sao-luis.xml` with a copy button (clipboard; button label becomes "Link copiado" for 2 s), and related posts.
- [ ] **Step 2:** FAIL → implement (popover origin-aware from the chip, closes on Escape and outside click; routes table shows "Sem dados de preço ainda" when `getRoutes` is empty) → PASS.
- [ ] **Step 3:** Commit `feat: add origin city context and city pages`.

### Task 5: Home page

**Files:**
- Create: `src/app/page.tsx` (replace placeholder), `src/components/home/Hero.tsx`, `src/components/home/CompensaCard.tsx`, `src/components/home/BudgetExplorer.tsx`, `src/components/home/Pillars.tsx`, `src/components/home/Pipeline.tsx`, `src/components/home/HolidaysRail.tsx`, `src/components/home/RssBlock.tsx`

**Interfaces:**
- Consumes: `compensa`, `reachable`, `holidays`, `useCity`, `getPosts`, `getPillars`, `getDestinations`.

- [ ] **Step 1:** e2e on `/`: hero chips change the city everywhere on the page; Compensa sliders 1450 / 52.000 / 120 show "R$ 25,58" and "Compensa muito" in an `aria-live` region; budget slider at 30.000 shows "N de 12 destinos" consistent with `reachable`; Pipeline's 6 step buttons switch the detail card (step 6 shows "merged"); holidays rail lists 2027 holidays from `holidays(2027)`.
- [ ] **Step 2:** FAIL → build each section from the Main artboard of the v1 canvas (gauge needle rotates with `transform`, orbit plane SMIL animation removed under reduced motion) → PASS.
- [ ] **Step 3:** Commit `feat: build the home page`.

### Task 6: Tools, destinations and pillar pages

**Files:**
- Create: `src/app/ferramentas/page.tsx`, `src/components/tools/ToolGrid.tsx`, `src/components/tools/TransferSimulator.tsx`, `src/components/tools/FxCalculator.tsx`, `src/app/destinos/page.tsx`, `src/components/destinos/DestinationExplorer.tsx`, `src/app/temas/[pilar]/page.tsx`, `src/components/pilar/LevelTabs.tsx`, `src/components/pilar/Glossary.tsx`

**Interfaces:**
- Consumes: `transfer`, `cardSpendBRL`, `getPtax`, `getMilheiro`, `reachable`, `getDestinations`, `getPrograms`, `getGlossary`, `getPosts({ pillar })`.

- [ ] **Step 1:** e2e: `/ferramentas/` persona "Família" filters the grid; simulator 20.000 points, 1:1, 90 % → "38.000 milhas"; FX calculator shows the PTAX date and "valor de referência" when `fallback`; `/destinos/` region + budget filters update the count and the empty state appears with impossible filters; `/temas/milhas/` level tabs switch lists and "marcar como lido" survives reload (key `letsgo-trilha`).
- [ ] **Step 2:** FAIL → implement from the Ferramentas, Destinos and Pilar artboards. Tools without an implementation in v1 (comparador de cartões, quiz, checklist) render as cards with "em breve" and no link → PASS.
- [ ] **Step 3:** Commit `feat: add tools, destinations and pillar pages`.

### Task 7: Meu painel (local only)

**Files:**
- Create: `src/lib/panel-store.ts`, `test/panel-store.test.ts`, `src/app/painel/page.tsx`, `src/components/painel/Balances.tsx`, `src/components/painel/Feeds.tsx`, `src/components/painel/Saved.tsx`, `src/components/SaveButton.tsx`

**Interfaces:**
- Produces: `type PanelState = { v: 1; balances: Record<string, number>; feeds: { to: string; on: boolean }[]; saved: { kind: 'post' | 'destino' | 'ferramenta'; slug: string }[] }`; `loadPanel(storage: Pick<Storage, 'getItem'> | null): PanelState`; `savePanel(storage, state): void`; `clearPanel(storage): void`; `DEFAULT_PANEL: PanelState`; `<SaveButton kind slug />` (used on PostCard, destination cards).

- [ ] **Step 1: Failing tests:** `loadPanel(null)` → `DEFAULT_PANEL`; storage returning `'{oops'` → default; storage returning `{"v":0}` → default; a valid state round-trips through `savePanel`/`loadPanel`; `savePanel` on a storage whose `setItem` throws does not throw.
- [ ] **Step 2:** FAIL → implement with Zod `safeParse` → PASS.
- [ ] **Step 3:** Page from the Painel artboard: KPIs, editable balances with expiry bars, feed list with `role="switch"` toggles and per-route feed URLs, saved grid, "Apagar meus dados" two-step confirm (second click within 5 s). e2e: add a balance, reload, value kept; erase → defaults.
- [ ] **Step 4:** Commit `feat: add local-only reader panel`.

### Task 8: Daily data job (free sources)

**Files:**
- Create: `scripts/fetch-ptax.ts`, `scripts/fetch-routes.ts`, `scripts/lib/http.ts`, `test/fetch-ptax.test.ts`, `test/fetch-routes.test.ts`, `.github/workflows/data.yml`, `src/lib/routes.ts`
- Modify: `.github/workflows/deploy.yml` (step `git fetch origin dados && git checkout origin/dados -- data/generated || true` before build; add `schedule` is **not** needed, `data.yml` dispatches deploy)

**Interfaces:**
- Produces: `fetchPtax(today: string, get: (url: string) => Promise<unknown>): Promise<{ rate: number; date: string }>`; `fetchRoutes(iata: string, token: string | undefined, get): Promise<RouteQuote[] | null>` (null when no token or error); `getRoutes(iata: string): RouteQuote[]` reading `data/generated/rotas/<iata>.json`, `[]` when absent. `RouteQuote = { to: string; priceBRL: number; departDate: string; fetchedAt: string }`.

- [ ] **Step 1: Failing tests** with a fake `get`: for Saturday `2026-12-05` the fake returns `{ value: [] }` and for Friday a quote, so the result is `{ date: '2026-12-04', rate: <Friday cotacaoVenda> }` (walks back day by day, max 7 days, then throws `No PTAX in 7 days`); the BCB URL uses `CotacaoDolarDia(dataCotacao=@dataCotacao)?@dataCotacao='12-04-2026'` (MM-DD-YYYY); `fetchRoutes` with `token: undefined` returns `null` without calling `get`; with a 500 response returns `null`.
- [ ] **Step 2:** FAIL → implement → PASS.
- [ ] **Step 3:** `data.yml`: cron `0 9 * * *` + dispatch; checks out branch `dados` (creates it orphan on first run); runs both scripts for every city in `cidades.yml`; appends today's quotes to `data/generated/rotas/<iata>.json` (keep 400 days); commits as `github-actions[bot]` only when files changed; then `gh workflow run deploy.yml`. Permissions: `contents: write`, `actions: write`. `TRAVELPAYOUTS_TOKEN` is optional.
- [ ] **Step 4:** Routes table (Task 4) now shows average, lowest and a 12-month sparkline from `getRoutes`.
- [ ] **Step 5:** Commit `feat: add daily free data job`; after merge, run `data.yml` once by hand and confirm the deploy shows today's PTAX date.
