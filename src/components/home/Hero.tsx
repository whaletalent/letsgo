"use client";

import { useEffect, useState } from "react";
import { useCity } from "@/components/city/CityProvider";
import { Chip } from "@/components/Chip";
import { Placeholder } from "@/components/Placeholder";
import { formatDate, formatMiles } from "@/lib/format";
import { estimateLabel } from "@/lib/honesty";
import Link from "next/link";

const ORBIT = "M618 300a318 170 0 1 1-636 0a318 170 0 1 1 636 0";

function usePrefersReducedMotion(): boolean {
  // Until mounted, assume reduced: the plane waits parked, then starts.
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);
  return reduced;
}

export function Hero({
  lisbon,
}: {
  lisbon: {
    milesFrom: Record<string, number>;
    verified: boolean;
    checkedAt: string;
  } | null;
}) {
  const { city, cities, setCity } = useCity();
  const reduced = usePrefersReducedMotion();
  const miles = lisbon?.milesFrom[city.iata];

  return (
    <section
      id="topo"
      className="mx-auto flex max-w-[1320px] flex-wrap items-center gap-[clamp(32px,5vw,72px)] px-[clamp(16px,3vw,40px)] pt-[clamp(40px,6vw,84px)] pb-[clamp(48px,6vw,96px)]"
    >
      <div className="flex min-w-0 flex-[1_1_480px] flex-col gap-7">
        <p className="mono rise flex items-center gap-2.5 text-xs uppercase text-muted">
          <span aria-hidden="true" className="size-2 rounded-full bg-accent" />
          Projeto de portfólio · escrito por agentes, aprovado por gente
        </p>
        <h1
          className="serif rise text-[clamp(60px,8.6vw,132px)] leading-[0.9] tracking-[-0.035em]"
          style={{ animationDelay: "80ms" }}
        >
          Viaje mais.
          <br />
          Pague <em className="text-accent">menos</em>.
        </h1>
        <p
          className="rise max-w-[46ch] text-[clamp(17px,1.4vw,20px)] leading-[1.55] text-muted"
          style={{ animationDelay: "160ms" }}
        >
          Aqui você descobre se compensa, quanto custa de verdade e como fazer,
          saindo da sua cidade.
        </p>
        <div
          className="rise flex flex-col gap-3"
          style={{ animationDelay: "240ms" }}
        >
          <span id="hero-origem" className="mono text-xs uppercase text-muted">
            De onde você sai?
          </span>
          <div
            role="group"
            aria-labelledby="hero-origem"
            className="flex flex-wrap gap-2"
          >
            {cities.map((c) => (
              <Chip
                key={c.slug}
                pressed={c.slug === city.slug}
                onClick={() => setCity(c.slug)}
              >
                {c.name}
              </Chip>
            ))}
          </div>
        </div>
        <div
          className="rise flex flex-wrap items-center gap-5"
          style={{ animationDelay: "320ms" }}
        >
          <a
            href="#ferramentas"
            className="btn flex h-14 items-center gap-3 rounded-full bg-ink pr-2 pl-[26px] text-base font-semibold text-paper hover:text-paper"
          >
            Fazer a conta
            <span
              aria-hidden="true"
              className="flex size-10 items-center justify-center rounded-full bg-accent text-ink"
            >
              ↗
            </span>
          </a>
          <Link href="/blog/" className="lnk py-3 text-base font-medium">
            <span className="u">Ler os textos do blog</span> →
          </Link>
        </div>
      </div>

      <div
        className="rise flex min-w-0 flex-[1_1_440px] justify-center"
        style={{ animationDelay: "200ms" }}
      >
        <div className="relative aspect-square w-[min(100%,600px)]">
          <Placeholder
            label="Foto · destino"
            ratio="1/1"
            round
            className="absolute inset-[8%]"
          />
          <svg
            viewBox="0 0 600 600"
            className="absolute inset-0 size-full overflow-visible"
            aria-hidden="true"
          >
            <g transform="rotate(-24 300 300)">
              <ellipse
                cx="300"
                cy="300"
                rx="318"
                ry="170"
                fill="none"
                stroke="#F2603F"
                strokeWidth="1.4"
                strokeDasharray="2 7"
              />
              <g transform={reduced ? "translate(618 300)" : undefined}>
                <circle r="16" fill="#10201F" />
                <path
                  d="M-7 0h14M2-5l5 5-5 5"
                  stroke="#F2603F"
                  strokeWidth="2.2"
                  fill="none"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {reduced ? null : (
                  <animateMotion
                    dur="16s"
                    repeatCount="indefinite"
                    rotate="auto"
                    path={ORBIT}
                  />
                )}
              </g>
            </g>
          </svg>
          {miles ? (
            <div className="glass absolute top-[6%] right-[-2%] min-w-[200px] rounded-[22px] border border-white/60 p-4 shadow-[0_18px_40px_-18px_rgba(16,32,31,0.35)]">
              <div className="mono flex items-center gap-2 text-xs text-muted">
                <span>{city.iata}</span>
                <span aria-hidden="true">→</span>
                <span>LIS</span>
              </div>
              <div className="serif mt-1.5 text-[32px] leading-[1.1]">
                Lisboa
              </div>
              <div className="mt-0.5 text-sm text-muted">
                a partir de{" "}
                <b className="text-ink">{formatMiles(miles)} milhas</b>
              </div>
              <div className="mono mt-1 text-[11px] uppercase text-muted">
                {lisbon
                  ? estimateLabel(lisbon, formatDate)
                  : "estimativa · ainda não conferida"}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
