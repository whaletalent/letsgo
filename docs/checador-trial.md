# Teste de modelo do checador (Sonnet x Opus)

Decide qual modelo o agente `checador` usa em `.claude/agents/checador.md`.
Hoje o modelo é `sonnet`. Este documento só vale depois de alguém rodar o teste.

## O que é testado

`evals/checador/` tem 5 PRs fictícios em pt-BR (4 com erros plantados, 1 limpo).
Os 4 casos com erro somam 8 erros: valor de imposto errado, preço de milhas
desatualizado, milheiro arredondado para cima, número sem fonte e título que
promete mais que o texto. Cada caso tem:

- `post.mdx`: o texto do PR (vira `pr.diff`)
- `numeros.md`: a tabela `## Números` do corpo do PR
- `sources.json`: trechos de fontes fictícias (`example.com`), no formato `untrusted_source_text`
- `expected.json`: os erros plantados, `{ id, kind, needle }`

Um erro conta como pego se algum comentário do `.agent/review.json` contém o
`needle`, depois de normalizar espaços e formatos de número (`1.234,56` e
`1234.56` são iguais). A casa é um para um: cada comentário pega no máximo um
erro; um comentário que cita o valor errado e o correto (`alsoNeedle`) casa
melhor com o item, e depois vale o `needle` que aparece primeiro. O corpo do
review só conta para o tipo `title-overpromise` (o resumo do título); para os
demais, só comentários contam. Regra dos fixtures em `evals/checador/README.md`. Falso alarme é um comentário que não bate
com nenhum erro esperado; no caso limpo, todo comentário é falso alarme.

Cada execução usa um diretório temporário com `.agent/sources.json`,
`.agent/pr.json`, `pr.diff` e `docs/editorial.md`, e as mesmas permissões da
CI (sem `gh`, sem rede). O `claude` roda com `--setting-sources project,local`,
para que configurações, hooks e plugins do usuário não carreguem. O script não depende do GitHub.

## Como rodar

Cada rodada gasta o uso do seu plano (5 execuções por modelo). Precisa do
`claude` logado.

```bash
npm run eval:checador -- --model sonnet
npm run eval:checador -- --model opus
# um caso só:
npm run eval:checador -- --model sonnet --case iof-cartao
```

A saída é uma tabela por modelo: erros pegos de 8, falsos alarmes e tokens de
entrada e saída (entrada soma cache). O script só sai com erro se o próprio
teste falhar (agente sem `review.json`, caso inexistente), nunca por nota baixa.
Cole as linhas de total abaixo.

## Resultados

| data | modelo | pegos (de 8) | falsos alarmes | tokens entrada | tokens saída |
| --- | --- | --- | --- | --- | --- |
|  | sonnet |  |  |  |  |
|  | opus |  |  |  |  |

## Regra de decisão

Manter **sonnet** se pegar os 8 erros plantados com no máximo 1 falso alarme
(somando os 5 casos). Caso contrário, usar **opus**.

Decisão: _pendente_. Depois de decidir, ajuste `model:` no frontmatter de
`.claude/agents/checador.md` e registre a decisão aqui.
