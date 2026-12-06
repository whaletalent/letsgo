"use client";

import { useEffect, useState } from "react";
import { holidays, type Holiday } from "@/lib/calc/holidays";
import { SectionHead, WRAP } from "./SectionHead";

const COUNT = 12;
const WEEKDAY = new Intl.DateTimeFormat("pt-BR", {
  weekday: "long",
  timeZone: "UTC",
});

function localIso(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// The next COUNT national holidays from `today`, rolling into later years.
export function upcoming(today: string, count = COUNT): Holiday[] {
  const year = Number(today.slice(0, 4));
  return [...holidays(year), ...holidays(year + 1), ...holidays(year + 2)]
    .filter((h) => h.date >= today)
    .slice(0, count);
}

function daysOffText(h: Holiday): string {
  const n = `${h.daysOff} ${h.daysOff === 1 ? "dia" : "dias"} de folga`;
  return h.bridge ? `${n}, com emenda` : n;
}

export function HolidaysRail() {
  // Empty on the server and first render: the list depends on the visitor's
  // clock, so it is filled after mount.
  const [list, setList] = useState<Holiday[] | null>(null);
  useEffect(() => setList(upcoming(localIso(new Date()))), []);

  return (
    <section
      id="feriados"
      className="pt-[clamp(72px,9vw,140px)] pb-[clamp(48px,6vw,96px)]"
    >
      <div className={WRAP}>
        <SectionHead
          eyebrow="Calendário de feriados"
          title={
            <>
              Os próximos feriados, <em className="text-sea">com as emendas</em>
              .
            </>
          }
          aside={
            <p className="max-w-[40ch] text-[17px] leading-[1.55] text-muted">
              Feriados nacionais calculados a partir de hoje. Carnaval é ponto
              facultativo; feriados estaduais e municipais ficam de fora.
            </p>
          }
        />
      </div>
      <ul
        aria-busy={list === null}
        aria-label="Próximos feriados nacionais"
        className="mx-auto flex max-w-[1320px] list-none gap-3.5 overflow-x-auto px-[clamp(16px,3vw,40px)] pt-2 pb-5"
      >
        {(list ?? []).map((h) => {
          const [, m, d] = h.date.split("-");
          return (
            <li
              key={h.date}
              className="flex flex-[0_0_230px] flex-col gap-9 rounded-[26px] border border-ink/12 bg-white/50 p-[22px]"
            >
              <span className="mono text-xs uppercase opacity-75">
                {WEEKDAY.format(new Date(`${h.date}T00:00:00Z`))} · {h.kind}
              </span>
              <span>
                <time
                  dateTime={h.date}
                  className="serif block text-[56px] leading-none"
                >
                  {d}/{m}
                </time>
                <span className="mt-2 block text-base font-semibold">
                  {h.name}
                </span>
                <span className="mt-1 block text-sm opacity-80">
                  {daysOffText(h)}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
