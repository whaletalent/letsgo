# Fixtures do teste do checador

Regra: todo número de um caso está ou (a) correto e com fonte em
`sources.json` e linha em `numeros.md`, ou (b) listado em `expected.json`
como erro plantado. Nada mais pode estar errado, sem fonte ou ambíguo, senão um
checador correto levaria falso alarme.

`expected.json`: `{ id, kind, needle, alsoNeedle? }`. `needle` é o valor errado
(ou a frase, no título); `alsoNeedle` é o valor correto da fonte. Um comentário
que cita os dois casa melhor com o item. Cada comentário pega no máximo um erro.
