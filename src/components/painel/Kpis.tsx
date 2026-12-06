"use client";

import { formatBRL, formatMiles } from "@/lib/format";
import { usePanel } from "@/lib/panel-client";
import { worth, type PanelProgram } from "./Balances";
import { useActiveFeeds, type FeedCity } from "./Feeds";
import { resolveSaved, type Catalogue } from "./Saved";

// Every number here comes from the saved state only.
export function Kpis({
  programs,
  cities,
  catalogue,
}: {
  programs: PanelProgram[];
  cities: readonly FeedCity[];
  catalogue: Catalogue;
}) {
  const { state } = usePanel();
  const feeds = useActiveFeeds(cities);
  const known = programs.filter((p) => state.balances[p.slug] !== undefined);
  const miles = known.reduce((a, p) => a + state.balances[p.slug], 0);
  const brl = known.reduce((a, p) => a + worth(state.balances[p.slug], p), 0);
  const savedCount = resolveSaved(state.saved, catalogue).length;
  const activeFeeds = feeds.filter((f) => f.on).length;

  return (
    <div
      aria-label="Resumo"
      role="group"
      className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-3"
    >
      <div className="rounded-3xl bg-ink p-6 text-paper">
        <p className="mono text-[11px] text-[#A9BBB7] uppercase">Saldo total</p>
        <p
          data-testid="kpi-miles"
          className="serif mt-2.5 text-[56px] leading-none"
        >
          {formatMiles(miles)}
        </p>
        <p className="mt-1.5 text-sm text-[#CFDAD7]">milhas informadas</p>
      </div>
      <div className="rounded-3xl bg-sun p-6">
        <p className="mono text-[11px] uppercase">Valor estimado</p>
        <p
          data-testid="kpi-brl"
          className="serif mt-2.5 text-[56px] leading-none"
        >
          {formatBRL(brl)}
        </p>
        <p className="mt-1.5 text-sm font-semibold">
          estimativa pelo milheiro do nosso arquivo
        </p>
      </div>
      <div className="rounded-3xl bg-white p-6">
        <p className="mono text-[11px] text-muted uppercase">Salvos</p>
        <p
          data-testid="kpi-saved"
          className="serif mt-2.5 text-[56px] leading-none"
        >
          {savedCount}
        </p>
        <p className="mt-1.5 text-sm text-muted">
          artigos, destinos e ferramentas
        </p>
      </div>
      <div className="rounded-3xl bg-white p-6">
        <p className="mono text-[11px] text-muted uppercase">Feeds seguidos</p>
        <p
          data-testid="kpi-feeds"
          className="serif mt-2.5 text-[56px] leading-none"
        >
          {activeFeeds}
        </p>
        <p className="mt-1.5 text-sm text-muted">cidades marcadas</p>
      </div>
    </div>
  );
}
