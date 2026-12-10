# letsGo editorial manual

The rules every post follows, whoever writes it: the content agents
(`.claude/agents/`) and people. Posts are written in Brazilian Portuguese
(pt-BR); this manual is in English, with pt-BR examples.

## The six rules

1. **Every number has a source and a date.** Prices, miles, fees, exchange
   rates and dates come from a page listed in `sources` (with `checkedAt`), and
   the text says when the number was checked ("em dezembro de 2026, a tabela
   pedia…"). In the PR body's `## Números` table, each row's source cell holds
   the full URL (no aliases) and the `trecho` is copied character-for-character
   from the page itself, never from a summary; if no passage can be copied
   verbatim, use the closest exact sentence and never paraphrase inside quotes.
2. **Never invent a trip, a price or a personal experience.** No made-up
   itineraries, quotes, receipts or "eu fui e…". A first-person `relato` exists
   only with a human `author` and a real `tripDate`; agents never write one.
   Hypothetical examples say so in the first lines.
3. **Say what doesn't pay off.** If miles are worth less than cash, if a card
   fee eats the gain, if a deal only works from one city, write it plainly:
   "Aqui não compensa: pagando em dinheiro sai R$ 300 mais barato."
4. **Write for every origin city.** Readers leave from Belém, Manaus, São Luís,
   not only São Paulo. Use `cidades: [todas]` only when the text really applies
   to everyone; otherwise tag the cities and say how the answer changes for
   each.
5. **Valid frontmatter.** Every post passes `npm run content:check` (Velite
   schema + SEO check) before it is proposed.
6. **Touch only `content/` and `data/`.** Content work never edits code,
   workflows, scripts, settings or `data/generated/`.

## Voice

- pt-BR, for a reader who wants to travel and doesn't want to waste money.
- Short sentences. One idea per sentence.
- Concrete numbers instead of adjectives: "R$ 412 de taxas", not "taxas
  baixas".
- No hype: never "imperdível" or "incrível", no "você não vai acreditar".
- Answer first, explain after: "Compensa, se o milheiro sair abaixo de R$ 20."
- Second person, friendly and direct ("você"), no slang overload.

Good: "Com 60 mil milhas e R$ 412 de taxas, cada milheiro rendeu R$ 42,80."
Bad: "Uma oportunidade incrível e imperdível para voar barato!"

## Frontmatter

Posts live in `content/guias/`, `content/noticias/` or `content/relatos/` as
`<slug>.mdx`. The file name is the slug. Schema: `velite.config.ts`; slugs for
pillar, format and level: `src/lib/taxonomy.ts`.

| Field         | Required | Value                                                                                                                       |
| ------------- | -------- | --------------------------------------------------------------------------------------------------------------------------- |
| `title`       | yes      | 30–60 characters (SEO check; the schema allows 10–90)                                                                       |
| `description` | yes      | 120–160 characters (SEO check; the schema allows 50–160)                                                                    |
| `date`        | yes      | ISO date, `2026-12-06`                                                                                                      |
| `updated`     | no       | ISO date of the last real revision                                                                                          |
| `type`        | yes      | `guia`, `noticia` or `relato`, matching the folder                                                                          |
| `pillar`      | yes      | `milhas`, `cartoes`, `passagens`, `hospedagem`, `destinos`, `datas`, `tendencias`, `noticias`                               |
| `format`      | yes      | `vale-a-pena`, `quanto-custa`, `saindo-de`, `testei`, `erros`, `comparativo`, `guia`                                        |
| `level`       | no       | `iniciante`, `intermediario` or `avancado` (Iniciante / Intermediário / Avançado). Agents always set it.                    |
| `coverAlt`    | no       | 10–160 characters, pt-BR: describes the generated cover for a screen-reader user. Agents always set it, identical to `cover.alt` |
| `cidades`     | yes      | at least one city slug from `data/cidades.yml` (`belem`, `manaus`, `sao-luis`) or `todas`                                   |
| `summary`     | no       | 2–4 items `{ label, value }`, shown as "Resumo em 30 segundos"                                                              |
| `sources`     | yes      | at least one `{ label, url, checkedAt }`; `url` absolute, `checkedAt` ISO date                                              |
| `process`     | no       | `{ issue, pr, corrections }` (integers), shown as the "how this post was made" card. Added after review, not by the redator |
| `draft`       | no       | `true` keeps the post out of the site; default `false`. Agents never set it                                                 |
| `author`      | relato   | human author's name. Only `relato`                                                                                          |
| `tripDate`    | relato   | ISO date of the real trip. Only `relato`                                                                                    |

Don't add fields that aren't in the schema. Example:

```yaml
---
title: "Lisboa com 60 mil milhas saindo de Belém: exemplo de conta"
description: Um exemplo hipotético de resgate BEL-LIS em milhas, com taxas, gasto em sete noites e quanto vale cada milheiro, com a conta aberta.
date: 2026-12-02
type: guia
pillar: destinos
format: quanto-custa
level: intermediario
cidades: [belem]
sources:
  - label: TAP Miles&Go, página do programa
    url: https://www.flytap.com/pt-br/miles-and-go
    checkedAt: 2026-12-06
---
```

Body components: `<Callout>…</Callout>` for an aside, `<Figure label="…" />`
for an image slot (`label` is its alt text). Markdown images need alt text too:
`![Saguão do aeroporto de Belém](…)`.

### Cover brief

The redator also writes `cover { prompt, alt }` in `.agent/pr.json`; the image
is generated outside the agent job. The prompt is English, 10–400 characters,
one line: a still-life or landscape scene about the post's subject (objects,
places, light), never text or letters, logos, brands or people's faces (hands
or distant figures with no face are fine), no URLs and no `@`. Example: `A
still life of a passport, a folded paper map and a cup of coffee on a wooden
table, warm morning light`. The alt is pt-BR, 10–160 characters, and is
written identically to `coverAlt` in the frontmatter and to `cover.alt`.
Example: `Passaporte, mapa dobrado e xícara de café sobre uma mesa de madeira ao
sol da manhã`.

Agents never set `draft` in frontmatter. When `content:check` still fails
after 3 tries, they open a draft pull request listing the failures instead.

## SEO

- **One main query per post**, in the title and in the first paragraph.
- **Title 30–60 characters**, no clickbait; the promise must match the text.
- **Description 120–160 characters** that answers the question.
- **Slug**: short, ascii kebab-case (`lisboa-60-mil-milhas`).
- **H2s phrased as the reader's questions** ("## Quanto custa a taxa de
  embarque?").
- **At least 2 links** to existing posts or tools, with descriptive anchor text
  ("[como juntar milhas sem viajar](/blog/como-juntar-milhas-sem-viajar/)",
  never "clique aqui").
- **Every image slot has alt text** (`<Figure label="…" />`, `![alt](…)`).

### What `npm run content:check` enforces

`scripts/seo-check.ts` fails the build on any of these:

- `title` has 30–60 characters.
- `description` has 120–160 characters.
- The slug is ascii kebab-case (`[a-z0-9]` words joined by `-`), at most 60
  characters.
- No `# ` H1 in the body: the page title is the only H1, use `##`.
- At least 2 distinct internal links, each to an existing route: `/`, `/blog/`,
  `/sobre/`, `/ferramentas/`, `/destinos/`, `/painel/`, `/bastidores/`,
  `/blog/<slug>/` of a published post, `/temas/<pillar>/`,
  `/saindo-de/<city>/`.
- Internal links are absolute and root-relative (`/blog/x/`, not `../x` or
  `x/`).
- The first paragraph (ignoring headings, `>` quotes, imports) contains at
  least one word of 4+ letters from the title. So start the body with a text
  paragraph: no JSX or component (`<Callout>`, `<Figure>`) before it.

## Promoções

The home page shows a rail of current promotions. The pauteiro collects them
every 2 days (`.github/workflows/promocoes.yml`); a later job validates every
item, opens every link and publishes only the ones that pass.

### What counts

- Current airline fares from or to Brazil (a route at a low price in reais or
  in miles).
- Miles transfer bonuses (bank or card points to an airline program).
- Discounts on buying points or miles.
- Award sales: reduced miles prices on a route or season.

All of them must matter to Brazilian travellers. Nothing older than the
current week: an offer announced earlier and still open counts only if its
page shows it is still running. When in doubt, leave it out; 4 solid items
beat 12 weak ones.

### Where to look

Official airline and program pages mostly don't work from the runner: tested
on 2026-12-10, LATAM, LATAM Pass, Gol, Azul and Azul Fidelidade answer 403,
Livelo's `/promocoes` doesn't exist, and Smiles' and Esfera's promo pages
render their offers with JavaScript, so a fetch sees no offer. The publish
job's link check runs from the same kind of server, so a link to a page that
answers 403 is dropped anyway. Work in this order:

1. The news pages that opened with current offers: `pontospravoar.com`,
   `melhoresdestinos.com.br` and `passageirodeprimeira.com`. Open each home
   page, pick the posts of the current week about a fare, a transfer bonus, a
   points sale or an award sale, and open each post you use.
2. The program pages that opened: `livelo.com.br/ofertas` (transfer bonuses
   and points offers) and `smiles.com.br/home` (its banners carry the current
   campaigns). Use an offer only when the page you link states the number.
3. WebSearch for an offer you saw in steps 1 or 2, to find a page with its rules.

Before writing an empty list, open all three news home pages, both program
pages and at least 5 posts. An empty list is right only when none of them shows a current offer
with its number.

### Links

- Link the page the number comes from. An official page (airline, program,
  bank) is best when it opens and shows the number; otherwise the news post
  of the current week that states the number and the offer's dates.
- Never an affiliate link, a tracking link or a shortened link (`bit.ly` and
  the like). `https` only.
- One promotion per item; don't list the same offer twice.

### Card text (pt-BR)

- `title`: 3–40 characters, what the offer is. "Transferência bonificada na
  Azul", "Passagem para Miami por 17000 milhas".
- `highlight`: 3–40 characters, the number that matters. "até 100% de bônus".
- Every number comes from the page you link. Never invent a price, a bonus or
  a date, and never round a number up.
- `validUntil`: an ISO date (`2026-12-15`), only when the page states the end
  date. Otherwise leave it out.

### Output

Write one JSON object to `.agent/promos.json`, with at most 12 items and no
other keys (no `source`, no `checkedAt`: the publish job sets those):

```json
{
  "items": [
    {
      "title": "Transferência bonificada na Azul",
      "highlight": "até 100% de bônus",
      "url": "https://www.voeazul.com.br/…",
      "validUntil": "2026-12-15"
    }
  ]
}
```

The publish job drops any item whose link fails, redirects to `http`, repeats
another item's final URL or has a `validUntil` in the past, and keeps at most 8.
A file that doesn't match this shape publishes nothing.
