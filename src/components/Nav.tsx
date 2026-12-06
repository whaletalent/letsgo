"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { CityPicker } from "@/components/city/CityPicker";
import { useCity } from "@/components/city/CityProvider";

const links = [
  { href: "/blog/", label: "Blog" },
  { href: "/ferramentas/", label: "Ferramentas" },
  { href: "/destinos/", label: "Destinos" },
  { href: "/temas/milhas/", label: "Milhas" },
  { href: "/bastidores/", label: "Bastidores" },
  { href: "/sobre/", label: "Sobre" },
];

const PAINEL = { href: "/painel/", label: "Meu painel" };

const mobileLinks = [
  ...links.filter((l) => l.label !== "Milhas" && l.label !== "Sobre"),
  { href: "/temas/milhas/", label: "Milhas e pontos" },
  { href: "/sobre/", label: "Sobre" },
  PAINEL,
];

export function Nav() {
  const [open, setOpen] = useState(false);
  const { city } = useCity();
  const rssHref = `/saindo-de/${city.slug}/#rss`;
  const panelId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="sticky top-0 z-[60] px-[clamp(14px,3vw,40px)] pt-3.5">
      <nav
        aria-label="Principal"
        className="glass mx-auto flex max-w-[1320px] items-center gap-3 rounded-full border border-ink/[.08] py-2 pr-2 pl-[18px] shadow-[0_10px_34px_-14px_rgba(16,32,31,0.22)]"
      >
        <Link
          href="/"
          aria-label="letsGo, início"
          className="flex items-center gap-2.5"
        >
          <span className="flex size-[34px] items-center justify-center rounded-full bg-ink">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#F2603F"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M7 17 17 7" />
              <path d="M8 7h9v9" />
            </svg>
          </span>
          <span className="text-[22px] font-semibold tracking-[-0.03em]">
            lets
            <span className="serif text-[26px] font-normal italic">Go</span>
          </span>
        </Link>
        <div className="desk ml-7 flex gap-1 text-[15px] font-medium">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="lnk px-3 py-2.5">
              <span className="u">{l.label}</span>
            </Link>
          ))}
        </div>
        <div className="flex-1" />
        <div className="desk">
          <CityPicker />
        </div>
        <Link
          href={PAINEL.href}
          aria-label={PAINEL.label}
          className="btn desk flex size-11 items-center justify-center rounded-full bg-sand"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="8" r="4" />
            <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
          </svg>
        </Link>
        <Link
          href={rssHref}
          className="btn desk flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-paper hover:text-paper"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M5 19h.01M5 12a7 7 0 0 1 7 7M5 5a14 14 0 0 1 14 14" />
          </svg>
          Seguir por RSS
        </Link>
        <button
          ref={buttonRef}
          type="button"
          className="btn mob flex size-11 items-center justify-center rounded-full border-0 bg-ink text-paper"
          aria-label="Abrir menu"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((o) => !o)}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M4 8h16M4 16h16" />
          </svg>
        </button>
      </nav>
      <nav
        aria-label="Menu móvel"
        id={panelId}
        hidden={!open}
        className="pop glass mob mt-2 flex flex-col rounded-[28px] border border-ink/10 p-3 text-xl"
      >
        <div className="px-3 py-2">
          <CityPicker />
        </div>
        {mobileLinks.map((l) => (
          <Link
            key={l.label}
            href={l.href}
            className="px-3 py-3.5"
            onClick={() => setOpen(false)}
          >
            {l.label}
          </Link>
        ))}
        <Link
          href={rssHref}
          className="px-3 py-3.5"
          onClick={() => setOpen(false)}
        >
          Seguir por RSS
        </Link>
      </nav>
    </div>
  );
}
