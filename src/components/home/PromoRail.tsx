"use client";

import { useEffect, useRef, useState } from "react";
import { isStale } from "@/lib/promo-dates";
import type { Promo } from "@/lib/promos";
import { WRAP } from "./SectionHead";

const shortDate = (iso: string) => {
  const [, m, d] = iso.split("-");
  return `${d}/${m}`;
};

// Pixels per second of the idle drift; slow enough to read a card.
const SPEED = 28;
// Movement before a press counts as a drag (and its click is swallowed).
const DRAG_SLOP = 6;

// The visitor's local day as YYYY-MM-DD (not UTC, so a card ends at their midnight).
const localToday = () => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

function Card({ p, hidden }: { p: Promo; hidden?: boolean }) {
  return (
    <a
      href={p.url}
      target="_blank"
      rel="nofollow noopener noreferrer"
      tabIndex={hidden ? -1 : undefined}
      draggable={false}
      data-valid-until={p.validUntil}
      className="promo-card group relative flex h-full flex-col rounded-[22px] border border-ink/12 bg-white/70 text-ink hover:text-ink"
    >
      <div className="flex flex-1 flex-col gap-3 p-5 pb-4">
        <div className="mono flex items-center justify-between gap-3 text-[11px] text-muted uppercase">
          <span className="truncate">{p.source}</span>
          {p.validUntil ? (
            <span className="shrink-0 rounded-full bg-sun/40 px-2 py-1 text-ink">
              até {shortDate(p.validUntil)}
            </span>
          ) : null}
        </div>
        <h3 className="serif text-[26px] leading-[1.02] break-words">
          {p.title}
        </h3>
        <p className="text-[15px] leading-snug font-semibold break-words text-accent">
          {p.highlight}
        </p>
      </div>
      <div
        aria-hidden="true"
        className="mx-5 border-t border-dashed border-ink/20"
      />
      <span className="mono flex h-[46px] items-center justify-between px-5 text-xs uppercase">
        Ver promoção
        <span className="transition-transform duration-300 ease-[var(--ease-out-expo)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
          ↗
        </span>
      </span>
    </a>
  );
}

export function PromoRail({
  promos: built,
  checkedAt,
}: {
  promos: Promo[];
  checkedAt: string;
}) {
  // The build already dropped what had expired by then; the page may be
  // opened days later, so expiry is checked again on the visitor's day,
  // after mount (state, so both copies stay in step and the drift re-measures).
  // The same goes for the file's age: past 7 days the whole section hides.
  const [promos, setPromos] = useState(built);
  useEffect(() => {
    const today = localToday();
    setPromos(
      isStale(checkedAt, today)
        ? []
        : built.filter((p) => !p.validUntil || p.validUntil >= today),
    );
  }, [built, checkedAt]);
  const track = useRef<HTMLUListElement>(null);

  // The row holds the list twice and drifts left forever: when it has moved
  // by one copy's width it jumps back by that width, which looks seamless.
  // Hover, keyboard focus or a drag pause the drift; a drag moves the row
  // under the pointer. With reduced motion it never drifts, but still drags.
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let offset = 0;
    let half = el.scrollWidth / 2;
    let last = performance.now();
    let raf = 0;
    let hover = false;
    let focus = false;
    let drag: { id: number; x: number; from: number; moved: boolean } | null =
      null;

    const wrap = () => {
      if (half <= 0) return;
      offset = ((offset % half) - half) % half;
    };
    const paint = () => {
      el.style.transform = `translate3d(${offset.toFixed(2)}px,0,0)`;
    };
    const tick = (now: number) => {
      const dt = Math.min(now - last, 64) / 1000;
      last = now;
      if (!hover && !focus && !drag && !reduced.matches) {
        offset -= SPEED * dt;
        wrap();
        paint();
      }
      raf = requestAnimationFrame(tick);
    };

    const down = (e: PointerEvent) => {
      if (e.button !== 0) return;
      drag = { id: e.pointerId, x: e.clientX, from: offset, moved: false };
    };
    const move = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) < DRAG_SLOP) return;
      if (!drag.moved) {
        drag.moved = true;
        el.setPointerCapture(e.pointerId);
        el.dataset.dragging = "";
      }
      offset = drag.from + dx;
      wrap();
      paint();
    };
    const up = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const moved = drag.moved;
      drag = null;
      delete el.dataset.dragging;
      if (moved) {
        // Swallow the click that ends a drag, so a card does not open.
        el.addEventListener("click", (c) => c.preventDefault(), {
          capture: true,
          once: true,
        });
      }
    };
    const enter = (e: PointerEvent) => {
      if (e.pointerType === "mouse") hover = true;
    };
    const leave = () => {
      hover = false;
    };
    const focusIn = () => {
      focus = true;
    };
    const focusOut = () => {
      focus = el.matches(":focus-within");
    };
    const resize = () => {
      half = el.scrollWidth / 2;
      wrap();
      paint();
    };

    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("pointerenter", enter);
    el.addEventListener("pointerleave", leave);
    el.addEventListener("focusin", focusIn);
    el.addEventListener("focusout", focusOut);
    el.addEventListener("dragstart", (e) => e.preventDefault());
    window.addEventListener("resize", resize);
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("pointerenter", enter);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("focusin", focusIn);
      el.removeEventListener("focusout", focusOut);
      window.removeEventListener("resize", resize);
    };
  }, [promos]);

  return (
    <section
      id="promocoes"
      hidden={promos.length === 0}
      aria-labelledby="promocoes-title"
      className="pb-[clamp(56px,7vw,104px)]"
    >
      <div className={`${WRAP} mb-6`}>
        <p className="mono mb-3 text-xs text-muted uppercase">
          Radar de promoções · conferido em {shortDate(checkedAt)}
        </p>
        <h2
          id="promocoes-title"
          className="serif text-[clamp(32px,3.4vw,48px)] leading-none"
        >
          Promoções <em className="text-sea">da semana</em>
        </h2>
      </div>

      <div className="promo-viewport overflow-hidden">
        <ul
          ref={track}
          aria-label="Promoções de passagens e milhas"
          className="promo-track flex w-max list-none gap-3.5 px-[7px] pt-1 pb-4"
        >
          {[...promos, ...promos].map((p, i) => (
            <li
              key={`${i}-${p.url}`}
              aria-hidden={i >= promos.length ? true : undefined}
              className="promo-slot w-[272px] flex-none"
            >
              <Card p={p} hidden={i >= promos.length} />
            </li>
          ))}
        </ul>
      </div>
      <p className={`${WRAP} text-[13px] text-muted`}>
        Links para a página de cada promoção, de preferência o site oficial.
        Confira as regras antes de comprar: promoção muda rápido.
      </p>
    </section>
  );
}
