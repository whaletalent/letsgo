import { formatBRL, formatDate } from "@/lib/format";
import type { RouteQuote } from "@/lib/routes";

export function RoutesTable({
  originIata,
  routes,
}: {
  originIata: string;
  routes: readonly RouteQuote[];
}) {
  if (routes.length === 0) {
    return (
      <p className="rounded-[28px] bg-white p-8 text-[17px] text-muted">
        Sem dados de preço ainda. Os preços aparecem aqui assim que as cotações
        forem gravadas.
      </p>
    );
  }
  return (
    <div className="overflow-x-auto rounded-[28px] bg-white">
      <table className="w-full min-w-[560px] border-collapse text-[15px]">
        <thead>
          <tr className="mono text-left text-[11px] text-muted uppercase">
            <th className="px-6 py-5 font-medium">Destino</th>
            <th className="px-3 py-5 font-medium">Preço ida e volta</th>
            <th className="px-3 py-5 font-medium">Saída</th>
            <th className="px-6 py-5 font-medium">Cotado em</th>
          </tr>
        </thead>
        <tbody>
          {routes.map((r) => (
            <tr key={r.to} className="border-t border-ink/[.08]">
              <td className="px-6 py-4">
                <span className="mono">
                  {originIata} → {r.to}
                </span>
              </td>
              <td className="mono px-3 py-4">{formatBRL(r.priceBRL)}</td>
              <td className="px-3 py-4">{formatDate(r.departDate)}</td>
              <td className="px-6 py-4">{formatDate(r.fetchedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
