# Plan usage per agent

The agents run on the owner's Claude plan, not on API billing, so the cost is
plan usage, not money. This file holds the measured numbers. The Bastidores page
(`/bastidores`) reads the table below through `src/lib/usage.ts`, so keep its
columns exactly as they are, with whole numbers only.

**Not measured yet.** The owner fills this in after the dry run, following
steps 3 and 5 of section 4 of [`runbook.md`](runbook.md). Until a row with numbers exists,
Bastidores shows "Ainda não medido".

| Agente | Execuções | Tokens de entrada | Tokens de saída | Por artigo |
| --- | --- | --- | --- | --- |

## Plan-limit measurement (fill in after the dry run)

| Article | Weekly % before | Weekly % after | Weekly % used |
| --- | --- | --- | --- |
|  |  |  |  |

- Mean weekly % per article: _pending_
- Projected monthly weekly-limit use (12 articles + 4 pauteiro runs + 1
  manutenção run): _pending_
- Decision (if the projection is above 15 %: one article per night, weekdays
  only): _pending_
