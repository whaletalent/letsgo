import type { UsageRow } from "@/lib/usage";

const nf = new Intl.NumberFormat("pt-BR");

export const NO_USAGE =
  "Ainda não medido — os números entram depois das primeiras execuções.";

// "Uso medido por artigo": rows come from docs/usage.md (see src/lib/usage.ts
// for the table format). Without numbers it says so instead of guessing.
export function CostTable({ rows }: { rows: UsageRow[] }) {
  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-lg font-semibold">Uso medido por artigo</h3>
      {rows.length === 0 ? (
        <p className="text-[15px] leading-normal text-[#3C5652]">{NO_USAGE}</p>
      ) : (
        <div className="overflow-x-auto rounded-[20px] bg-white">
          <table className="w-full min-w-[520px] border-collapse text-left text-sm">
            <thead>
              <tr className="mono text-[11px] uppercase text-muted">
                <th scope="col" className="px-4 py-3 font-normal">
                  Agente
                </th>
                <th scope="col" className="px-4 py-3 text-right font-normal">
                  Execuções
                </th>
                <th scope="col" className="px-4 py-3 text-right font-normal">
                  Tokens de entrada
                </th>
                <th scope="col" className="px-4 py-3 text-right font-normal">
                  Tokens de saída
                </th>
                <th scope="col" className="px-4 py-3 text-right font-normal">
                  Por artigo
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.agent} className="border-t border-ink/10">
                  <th scope="row" className="px-4 py-3 font-semibold">
                    {r.agent}
                  </th>
                  <td className="mono px-4 py-3 text-right">
                    {nf.format(r.runs)}
                  </td>
                  <td className="mono px-4 py-3 text-right">
                    {nf.format(r.inputTokens)}
                  </td>
                  <td className="mono px-4 py-3 text-right">
                    {nf.format(r.outputTokens)}
                  </td>
                  <td className="mono px-4 py-3 text-right">
                    {nf.format(r.perArticle)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
