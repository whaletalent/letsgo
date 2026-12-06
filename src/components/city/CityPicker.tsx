"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { useCity } from "./CityProvider";

export function CityPicker() {
  const { city, cities, setCity } = useCity();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const chipRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        chipRef.current?.focus();
      }
    };
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={chipRef}
        type="button"
        className="chip flex h-11 items-center gap-2 rounded-full border border-ink/[.16] px-4 text-sm font-medium"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z" />
          <circle cx="12" cy="10" r="2.5" />
        </svg>
        Saindo de {city.name}
      </button>
      <div
        id={panelId}
        hidden={!open}
        className="pop pop-chip glass absolute top-[calc(100%+8px)] left-0 z-10 flex w-60 flex-col gap-1 rounded-[24px] border border-ink/10 p-2 shadow-[0_20px_44px_-20px_rgba(16,32,31,0.35)]"
      >
        <p className="mono px-3 pt-2 pb-1 text-xs text-muted uppercase">
          De onde você sai?
        </p>
        {cities.map((c) => (
          <button
            key={c.slug}
            type="button"
            aria-pressed={c.slug === city.slug}
            className={`chip flex h-11 items-center justify-between rounded-full px-3 text-left text-[15px] font-medium ${
              c.slug === city.slug ? "bg-ink text-paper" : "text-ink"
            }`}
            onClick={() => {
              setCity(c.slug);
              setOpen(false);
              chipRef.current?.focus();
            }}
          >
            {c.name}
            <span className="mono text-xs opacity-70">{c.iata}</span>
          </button>
        ))}
        <Link
          href={`/saindo-de/${city.slug}/`}
          className="mt-1 border-t border-ink/10 px-3 pt-3 pb-2 text-sm font-semibold"
          onClick={() => setOpen(false)}
        >
          Ver passagens saindo de {city.name} →
        </Link>
      </div>
    </div>
  );
}
