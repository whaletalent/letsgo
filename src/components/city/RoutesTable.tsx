import { formatBRL, formatDate } from "@/lib/format";
import { summarizeRoutes, type MonthMin } from "@/lib/route-summary";
import type { RouteQuote } from "@/lib/routes";

const W = 96;
const H = 28;
const MONTH = new Intl.DateTimeFormat("pt-BR", {
  month: "short",
  year: "2-digit",
  timeZone: "UTC",
});

const monthLabel = (key: string) => MONTH.format(new Date(`${key}-01`));

function Sparkline({ series }: { series: readonly MonthMin[] }) {
  const values = series.flatMap((m) => (m.min === null ? [] : [m.min]));
  const lo = Math.min(...values);
  const span = Math.max(...values) - lo;
  const x = (i: number) => (i / (series.length - 1)) * W;
  const y = (v: number) =>
    span === 0 ? H / 2 : H - 2 - ((v - lo) / span) * (H - 4);
  // Months without data break the line; they are never drawn as zero.
  const runs: { x: number; y: number }[][] = [];
  series.forEach((m, i) => {
    if (m.min === null) {
      runs.push([]);
      return;
    }
    if (runs.length === 0) runs.push([]);
    runs[runs.length - 1].push({ x: x(i), y: y(m.min) });
  });
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${W} ${H}`}
      width={W}
      height={H}
      className="text-sea"
    >
      {runs
        .filter((r) => r.length > 0)
        .map((run) =>
          run.length === 1 ? (
            <circle
              key={run[0].x}
              cx={run[0].x}
              cy={run[0].y}
              r="2"
              fill="currentColor"
            />
          ) : (
            <polyline
              key={run[0].x}
              points={run.map((p) => `${p.x},${p.y}`).join(" ")}
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ),
        )}
    </svg>
  );
}

export function RoutesTable({
  originIata,
  routes,
  names = {},
  today,
}: {
  originIata: string;
  routes: readonly RouteQuote[];
  /** Destination name by IATA code. */
  names?: Readonly<Record<string, string>>;
  /** YYYY-MM-DD; anchors the 12-month window. */
  today: string;
}) {
  const rows = summarizeRoutes(routes, today);
  if (rows.length === 0) {
    return (
      <p className="rounded-[28px] bg-white p-8 text-[17px] text-muted">
        Sem dados de preço ainda. Os preços aparecem aqui assim que as cotações
        forem gravadas.
      </p>
    );
  }
  const updatedAt = rows
    .map((r) => r.updatedAt)
    .reduce((a, b) => (a > b ? a : b));
  return (
    <div className="overflow-x-auto rounded-[28px] bg-white">
      <table className="w-full min-w-[640px] border-collapse text-[15px]">
        <thead>
          <tr className="mono text-left text-[11px] text-muted uppercase">
            <th className="px-6 py-5 font-medium">Destino</th>
            <th className="px-3 py-5 font-medium">Média</th>
            <th className="px-3 py-5 font-medium">Menor</th>
            <th className="px-6 py-5 font-medium">Menor por mês, 12 meses</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.to} className="border-t border-ink/[.08]">
              <td className="px-6 py-4">
                {names[r.to] ? <div>{names[r.to]}</div> : null}
                <span className="mono text-[13px] text-muted">
                  {originIata} → {r.to}
                </span>
              </td>
              <td className="mono px-3 py-4">{formatBRL(r.average)}</td>
              <td className="mono px-3 py-4">{formatBRL(r.lowest)}</td>
              <td className="px-6 py-4">
                <Sparkline series={r.series} />
                <span className="sr-only">
                  {r.series
                    .filter((m) => m.min !== null)
                    .map((m) => `${monthLabel(m.month)}: ${formatBRL(m.min!)}`)
                    .join("; ")}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mono border-t border-ink/[.08] px-6 py-4 text-[11px] text-muted">
        Preço ida e volta, atualizado em {formatDate(updatedAt)}.
        <br />
        fonte: Aviasales/Travelpayouts (preços em cache)
      </p>
    </div>
  );
}
