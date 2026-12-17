"use client";

import { useEffect, useState } from "react";
import { useCity } from "@/components/city/CityProvider";
import { Chip } from "@/components/Chip";
import { cityPhoto } from "@/lib/photos";
import { TRAVELER } from "@/lib/illustrations";
import { formatDate, formatMiles, withBase } from "@/lib/format";
import { estimateLabel } from "@/lib/honesty";
import Link from "next/link";

// Plane from the letsGo logo (public/marca/letsgo.svg), 118×102 box.
const PLANE_BODY =
  "M29.8668 14.1893L22.5614 16.4441L22.5517 16.4625C21.3847 16.8228 20.3508 17.521 19.5806 18.4688C18.8105 19.4167 18.3386 20.5716 18.2248 21.7876C18.111 23.0036 18.3603 24.2261 18.9412 25.3004C19.5221 26.3747 20.4086 27.2527 21.4884 27.8232L50.9606 44.5761L44.1962 70.4678C43.6564 72.5085 43.8257 74.6721 44.6764 76.6041C45.5271 78.536 47.0088 80.1217 48.8787 81.1014L56.8394 85.3069L72.3792 55.891L95.545 67.9679C100.104 70.3765 105.78 68.6247 108.189 64.0653L117.416 46.5996L109.639 42.4913C108.388 41.8308 106.867 42.0851 105.895 43.1237L100.205 49.2653L36.9952 14.851C34.789 13.6855 32.255 13.4521 29.8668 14.1893Z";
const PLANE_WING =
  "M63.0032 22.878L75.4483 8.99922C78.2741 5.86268 82.8727 4.97709 86.656 6.89521L94.8716 11.0605L83.5886 33.3149L63.0032 22.878Z";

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

// The dashed orbit and the plane flying along it. Drawn twice by the hero,
// once behind the photo and once in front, each clipped to its half.
function Orbit({ reduced }: { reduced: boolean }) {
  return (
    <>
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
      <g transform={reduced ? "translate(300 470)" : undefined}>
        {/* Red ring around the plane: it moves (and turns) with it. */}
        <circle r="38" fill="none" stroke="#F2603F" strokeWidth="2.5" />
        {/* The letsGo plane; its nose points up-left in the source,
            so it is turned to face +x, the direction of travel. */}
        <g transform="rotate(150) scale(0.5) translate(-67.5 -45)">
          <path d={PLANE_BODY} fill="#00BCA9" fillRule="evenodd" />
          <path d={PLANE_WING} fill="#00BCA9" />
        </g>
        {reduced ? null : (
          <animateMotion
            dur="16s"
            repeatCount="indefinite"
            rotate="auto"
            path={ORBIT}
          />
        )}
      </g>
    </>
  );
}

export type HeroDestination = {
  slug: string;
  name: string;
  iata?: string;
  milesFrom: Record<string, number>;
  verified: boolean;
  checkedAt: string;
};

// How long each destination stays in the hero before the next one.
export const HERO_ROTATE_MS = 5000;

export function Hero({ destinations }: { destinations: HeroDestination[] }) {
  const { city, cities, setCity } = useCity();
  const reduced = usePrefersReducedMotion();
  // Only destinations with a price from this origin and a photo; the first
  // one (Lisboa, put first by the page) is what a reader sees on load.
  const shown = destinations.filter(
    (d) => d.milesFrom[city.iata] && cityPhoto(d.slug),
  );
  const [index, setIndex] = useState(0);
  const [previous, setPrevious] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);
  const current = shown.length > 0 ? shown[index % shown.length] : undefined;

  // A new origin may have a different list: start again from the first.
  useEffect(() => {
    setIndex(0);
    setPrevious(null);
  }, [city.iata]);

  // Every 5 s the next destination, unless the reader prefers less motion or
  // is pointing at / focused inside the picture (WCAG 2.2.2: pause on demand).
  useEffect(() => {
    if (reduced || paused || shown.length < 2) return;
    const timer = setTimeout(() => {
      setPrevious(current?.slug ?? null);
      setIndex((i) => (i + 1) % shown.length);
    }, HERO_ROTATE_MS);
    return () => clearTimeout(timer);
  }, [reduced, paused, shown.length, index, current?.slug]);

  const miles = current?.milesFrom[city.iata];
  const photo = cityPhoto(current?.slug ?? "lisboa");
  const previousPhoto = previous ? cityPhoto(previous) : undefined;

  return (
    <section
      id="topo"
      className="mx-auto flex max-w-[1320px] flex-wrap items-center gap-[clamp(32px,5vw,72px)] px-[clamp(16px,3vw,40px)] pt-[clamp(40px,6vw,84px)] pb-[clamp(48px,6vw,96px)]"
    >
      <div className="flex min-w-0 flex-[1_1_480px] flex-col gap-7">
        <p className="mono rise flex items-center gap-2.5 text-xs uppercase text-muted">
          <span aria-hidden="true" className="size-2 rounded-full bg-accent" />
          Projeto de portfólio · escrito por agentes, revisado por quem ama
          viajar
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
        onPointerEnter={() => setPaused(true)}
        onPointerLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
      >
        <div className="relative aspect-square w-[min(100%,600px)]">
          {/* Photo and orbit share one SVG, so the plane can pass behind
              the photo on the far half of the orbit and in front of it on
              the near half, like a moon around a planet. Both halves run
              the same animateMotion on one timeline, so they stay in step. */}
          <svg
            viewBox="0 0 600 600"
            role="img"
            aria-label={photo?.alt ?? current?.name ?? "Lisboa"}
            className="absolute inset-0 size-full overflow-visible"
          >
            <defs>
              <clipPath id="hero-photo">
                <circle cx="300" cy="300" r="252" />
              </clipPath>
              {/* In the orbit's own (tilted) frame: y < 300 is the far half. */}
              <clipPath id="orbit-far">
                <rect x="-200" y="-200" width="1000" height="500" />
              </clipPath>
              <clipPath id="orbit-near">
                <rect x="-200" y="300" width="1000" height="500" />
              </clipPath>
            </defs>
            <g transform="rotate(-24 300 300)" clipPath="url(#orbit-far)">
              <Orbit reduced={reduced} />
            </g>
            <circle cx="300" cy="300" r="252" fill="#E2ECE8" />
            {/* The outgoing photo stays under the incoming one while it
                fades in, so the swap is a crossfade, never a flash. */}
            {previousPhoto && previousPhoto.src !== photo?.src ? (
              <image
                key={`prev-${previousPhoto.src}`}
                href={withBase(previousPhoto.src)}
                x="48"
                y="48"
                width="504"
                height="504"
                preserveAspectRatio="xMidYMid slice"
                clipPath="url(#hero-photo)"
              />
            ) : null}
            {photo ? (
              <image
                key={photo.src}
                href={withBase(photo.src)}
                x="48"
                y="48"
                width="504"
                height="504"
                preserveAspectRatio="xMidYMid slice"
                clipPath="url(#hero-photo)"
                className={previous ? "fade-in" : undefined}
              />
            ) : null}
            <g transform="rotate(-24 300 300)" clipPath="url(#orbit-near)">
              <Orbit reduced={reduced} />
            </g>
          </svg>
          <div className="absolute bottom-[2%] left-[-2%] aspect-square w-[32%] overflow-hidden rounded-full border-[6px] border-paper bg-mint shadow-[0_18px_40px_-18px_rgba(16,32,31,0.35)]">
            <img
              src={withBase(TRAVELER.src)}
              alt={TRAVELER.alt}
              className="size-full object-cover"
            />
          </div>
          {current && miles ? (
            <div
              key={`${current.slug}-${city.iata}`}
              className={`glass-accent absolute top-[6%] right-[-2%] min-w-[200px] rounded-[22px] border border-white/40 p-4 text-ink shadow-[0_18px_40px_-18px_rgba(16,32,31,0.35)] ${previous ? "swap-in" : ""}`}
            >
              <div className="mono flex items-center gap-2 text-xs text-ink/75">
                <span>{city.iata}</span>
                <span aria-hidden="true">→</span>
                <span>{current.iata ?? current.name}</span>
              </div>
              <div className="serif mt-1.5 text-[32px] leading-[1.1]">
                {current.name}
              </div>
              <div className="mt-0.5 text-sm text-ink/80">
                a partir de <b>{formatMiles(miles)} milhas</b>
              </div>
              <div className="mono mt-1 text-[11px] uppercase text-ink/75">
                {estimateLabel(current, formatDate)}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
