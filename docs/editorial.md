# letsGo editorial manual

The rules every post follows, whoever writes it: the content agents
(`.claude/agents/`) and people. Posts are written in Brazilian Portuguese
(pt-BR); this manual is in English, with pt-BR examples.

## The six rules

1. **Every number has a source and a date.** Prices, miles, fees, exchange
   rates and dates come from a page listed in `sources` (with `checkedAt`), and
   the text says when the number was checked ("em dezembro de 2026, a tabela
   pedia…").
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
