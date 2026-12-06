"use client";

import { useState } from "react";
import { useCity } from "@/components/city/CityProvider";
import { Placeholder } from "@/components/Placeholder";
import { reachable } from "@/lib/calc/budget";
import type { Destination } from "@/lib/data";
import { formatDate, formatMiles } from "@/lib/format";
import { SectionHead, WRAP } from "./SectionHead";

export function BudgetExplorer({
  destinations,
}: {
  destinations: Destination[];
}) {
  const { city } = useCity();
  const [budget, setBudget] = useState(30000);
  const { list } = reachable(destinations, city.iata, budget);
  const reachSlugs = new Set(list.map((d) => d.slug));
  // Cheapest first; destinations with no price from this origin go last.
  const ordered = [...destinations].sort(
    (a, b) =>
      (a.milesFrom[city.iata] ?? Infinity) -
      (b.milesFrom[city.iata] ?? Infinity),
  );
  // The most expensive destination still inside the budget.
  const top = list.at(-1);

  return (
    <section id="destinos" className="bg-mint py-[clamp(72px,9vw,140px)]">
      <div className={WRAP}>
        <SectionHead
          eyebrow="Para onde vou com X milhas?"
          title={
            <>
              Com <em className="text-sea">{formatMiles(budget)}</em> milhas,
              saindo de {city.name}.
            </>
          }
          aside={
            <div className="flex min-w-[260px] flex-[0_1_400px] flex-col gap-2.5">
              <label htmlFor="f-budget" className="text-[15px] font-medium">
                Quantas milhas você tem?
              </label>
              <input
                id="f-budget"
                type="range"
                min={5000}
                max={90000}
                step={1000}
                value={budget}
                onChange={(e) => setBudget(Number(e.target.value))}
                className="accent-sea"
              />
              <p
                aria-live="polite"
                className="text-[15px] text-[#3C5652]"
                data-testid="reach-count"
              >
                <b className="text-ink">
                  {list.length} de {destinations.length} destinos
                </b>{" "}
                cabem no seu saldo.
              </p>
            </div>
          }
        />
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-x-4 gap-y-5">
          {ordered.map((d) => {
            const miles = d.milesFrom[city.iata];
            const ok = reachSlugs.has(d.slug);
            const isTop = top?.slug === d.slug;
            return (
              <li
                key={d.slug}
                className={`flex flex-col gap-3.5 rounded-[22px] p-3 pb-[18px] transition-[background-color,opacity,transform] duration-300 ${
                  isTop
                    ? "bg-white shadow-[0_30px_50px_-24px_rgba(16,32,31,0.45)]"
                    : ok
                      ? "bg-white/45"
                      : "opacity-55"
                }`}
              >
                <div className="relative">
                  <Placeholder
                    label={`Foto · ${d.name}`}
                    decorative
                    className="!rounded-[14px]"
                  />
                  {isTop ? (
                    <span className="absolute top-2.5 left-2.5 rounded-full bg-accent px-3 py-[7px] text-xs font-semibold text-ink">
                      Melhor uso do saldo
                    </span>
                  ) : null}
                </div>
                <div className="flex items-start justify-between gap-3 px-1">
                  <div>
                    <h3 className="text-[19px] font-semibold tracking-[-0.01em]">
                      {d.name}
                    </h3>
                    <p className="mt-1 text-sm text-[#3C5652]">{d.region}</p>
                  </div>
                  <div className="text-right">
                    {miles === undefined ? (
                      <p className="text-[13px] text-[#3C5652]">
                        sem preço daqui
                      </p>
                    ) : (
                      <>
                        <p className="mono text-[13px]">
                          {formatMiles(miles)} milhas
                        </p>
                        <p
                          className={`mt-1 text-[13px] font-semibold ${ok ? "text-sea" : "text-[#7A4A3C]"}`}
                        >
                          {ok
                            ? "Dá pra ir"
                            : `Faltam ${formatMiles(miles - budget)}`}
                        </p>
                      </>
                    )}
                  </div>
                </div>
                <p className="mono px-1 text-[11px] uppercase text-[#3C5652]">
                  {d.verified
                    ? `conferido em ${formatDate(d.checkedAt)}`
                    : "estimativa · ainda não conferida"}
                </p>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
