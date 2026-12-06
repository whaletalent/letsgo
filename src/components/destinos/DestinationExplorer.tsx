"use client";

import { useState } from "react";
import { useCity } from "@/components/city/CityProvider";
import { Chip } from "@/components/Chip";
import { Placeholder } from "@/components/Placeholder";
import { Button } from "@/components/Button";
import { SaveButton } from "@/components/SaveButton";
import { reachable } from "@/lib/calc/budget";
import type { Destination } from "@/lib/data";
import { verifiedLabel } from "@/components/tools/fields";
import {
  formatBRL,
  formatDate,
  formatMiles,
  parseBRNumber,
} from "@/lib/format";

const ALL = "Todos";
const STYLE_LABEL = {
  praia: "Praia",
  natureza: "Natureza",
  cidade: "Cidade",
  cultura: "Cultura",
} as const;

function Filter({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly string[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="mono w-16 text-xs text-muted uppercase">{label}</span>
      <div role="group" aria-label={label} className="flex flex-wrap gap-2">
        {options.map((o) => (
          <Chip key={o} pressed={value === o} onClick={() => onChange(o)}>
            {o}
          </Chip>
        ))}
      </div>
    </div>
  );
}

export function DestinationExplorer({
  destinations,
}: {
  destinations: Destination[];
}) {
  const { city } = useCity();
  const [region, setRegion] = useState(ALL);
  const [style, setStyle] = useState(ALL);
  const [budgetText, setBudgetText] = useState("");

  const regions = [ALL, ...new Set(destinations.map((d) => d.region))];
  const styles = [ALL, ...Object.values(STYLE_LABEL)];

  const pool = destinations.filter(
    (d) =>
      (region === ALL || d.region === region) &&
      (style === ALL || d.style.some((s) => STYLE_LABEL[s] === style)),
  );
  const hasBudget = budgetText.trim() !== "";
  const budget = hasBudget ? parseBRNumber(budgetText) : NaN;
  const badBudget = hasBudget && !Number.isInteger(budget);
  // With a budget, destinations that have no price from this origin drop out
  // (never treated as 0 miles); without one, cheapest cash estimate first.
  const shown =
    hasBudget && !badBudget
      ? reachable(pool, city.iata, budget).list
      : [...pool]
          .sort((a, b) => a.cashFrom - b.cashFrom)
          .map((d) => ({ ...d, miles: d.milesFrom[city.iata] }));

  const reset = () => {
    setRegion(ALL);
    setStyle(ALL);
    setBudgetText("");
  };

  return (
    <section className="mx-auto max-w-[1320px] px-[clamp(16px,3vw,40px)] pb-[clamp(72px,9vw,140px)]">
      <div className="flex flex-col gap-4 rounded-[28px] bg-white p-6">
        <Filter
          label="Região"
          options={regions}
          value={region}
          onChange={setRegion}
        />
        <Filter
          label="Estilo"
          options={styles}
          value={style}
          onChange={setStyle}
        />
        <div className="flex max-w-[420px] flex-col gap-2">
          <label htmlFor="d-budget" className="text-[15px] font-semibold">
            Milhas que você tem
          </label>
          <input
            id="d-budget"
            inputMode="numeric"
            autoComplete="off"
            placeholder="Sem limite"
            value={budgetText}
            onChange={(e) => setBudgetText(e.target.value)}
            className="h-12 w-full rounded-2xl border border-ink/15 bg-paper px-4 text-[17px]"
          />
          <p className="text-[13px] text-muted">
            Preços em milhas saindo de {city.name}, a cidade escolhida no topo.
          </p>
        </div>
      </div>

      <div aria-live="polite" className="my-8 text-[17px]">
        {badBudget ? (
          <p className="font-semibold text-accent">Confira os números</p>
        ) : null}
        <p data-testid="dest-count">
          <b>{shown.length}</b> {shown.length === 1 ? "destino" : "destinos"}
        </p>
      </div>

      {shown.length === 0 ? (
        <div className="flex flex-col items-start gap-5 rounded-[28px] bg-sand p-8">
          <p className="serif text-3xl">Nenhum destino cabe nesse filtro.</p>
          <Button variant="ink" onClick={reset}>
            Limpar filtros
          </Button>
        </div>
      ) : (
        <ul
          aria-label="Destinos"
          className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-x-4 gap-y-8"
        >
          {shown.map((d) => (
            <li key={d.slug} className="flex flex-col gap-3.5">
              <div className="relative">
                <Placeholder label={`Foto · ${d.name}`} decorative />
                <SaveButton
                  kind="destino"
                  slug={d.slug}
                  title={d.name}
                  corner
                />
              </div>
              <div>
                <h2 className="text-[19px] font-semibold tracking-[-0.01em]">
                  {d.name}
                </h2>
                <p className="mt-1 text-sm text-muted">
                  {d.region} · {d.style.map((s) => STYLE_LABEL[s]).join(", ")}
                </p>
              </div>
              <p className="mono text-[13px]">
                {d.miles === undefined
                  ? `sem preço em milhas saindo de ${city.name}`
                  : `${formatMiles(d.miles)} milhas`}
              </p>
              <p className="text-sm text-muted">
                Estimativa: a partir de {formatBRL(d.cashFrom)} por pessoa em{" "}
                {d.days} dias, sem a passagem.
              </p>
              <p className="mono text-[11px] text-muted uppercase">
                {verifiedLabel(d, formatDate)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
