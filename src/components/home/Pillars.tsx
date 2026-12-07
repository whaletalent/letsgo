"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { pillarImage } from "@/lib/illustrations";
import { withBase } from "@/lib/format";
import { SectionHead, WRAP } from "./SectionHead";

const PREVIEW = 260;

export function Pillars({
  pillars,
}: {
  pillars: { slug: string; name: string; count: number }[];
}) {
  const list = useRef<HTMLDivElement>(null);
  const preview = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<string | null>(null);

  // The round picture trails the pointer over the list (v2 canvas): the
  // target moves with the mouse, the picture eases toward it each frame.
  useEffect(() => {
    const el = list.current;
    const pic = preview.current;
    if (!el || !pic) return;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let tx = 0;
    let ty = 0;
    let cx = 0;
    let cy = 0;
    let raf = 0;
    const paint = () => {
      pic.style.transform = `translate3d(${cx.toFixed(1)}px,${cy.toFixed(1)}px,0)`;
    };
    const loop = () => {
      cx += (tx - cx) * 0.16;
      cy += (ty - cy) * 0.16;
      paint();
      raf =
        Math.abs(tx - cx) + Math.abs(ty - cy) > 0.5
          ? requestAnimationFrame(loop)
          : 0;
    };
    const move = (e: PointerEvent) => {
      if (!fine.matches) return;
      const box = el.getBoundingClientRect();
      tx = e.clientX - box.left - PREVIEW / 2;
      ty = e.clientY - box.top - PREVIEW / 2;
      if (reduced.matches) {
        cx = tx;
        cy = ty;
        paint();
      } else if (!raf) raf = requestAnimationFrame(loop);
    };
    const enter = (e: PointerEvent) => {
      // Start under the pointer instead of flying in from the corner.
      const box = el.getBoundingClientRect();
      cx = tx = e.clientX - box.left - PREVIEW / 2;
      cy = ty = e.clientY - box.top - PREVIEW / 2;
      paint();
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerenter", enter);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerenter", enter);
    };
  }, []);

  return (
    <section id="pilares" className={`${WRAP} py-[clamp(72px,9vw,140px)]`}>
      <SectionHead
        eyebrow={`${pillars.length} pilares, do zero ao avançado`}
        title={
          <>
            Tudo o que pesa no <em className="text-sea">preço da viagem</em>.
          </>
        }
      />
      <div
        ref={list}
        onPointerLeave={() => setActive(null)}
        className="relative"
      >
        <div
          ref={preview}
          aria-hidden="true"
          data-on={active ? "" : undefined}
          className="pillar-preview desk pointer-events-none absolute top-0 left-0 z-[3]"
        >
          {pillars.map((p) => {
            const img = pillarImage(p.slug);
            return img ? (
              <img
                key={p.slug}
                src={withBase(img.src)}
                alt=""
                loading="lazy"
                data-on={active === p.slug ? "" : undefined}
                className="absolute inset-0 size-full rounded-full object-cover"
              />
            ) : null;
          })}
        </div>
        <ol className="border-t border-ink/15">
          {pillars.map((p, i) => (
            <li key={p.slug} className="relative z-[2]">
              <Link
                href={`/temas/${p.slug}/`}
                onPointerEnter={() => setActive(p.slug)}
                className="pillar-row flex items-center gap-[clamp(16px,3vw,40px)] border-b border-ink/15 py-[clamp(18px,2.2vw,28px)] text-ink hover:text-ink"
              >
                <span className="mono w-7 text-[13px] text-muted">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="pillar-title serif flex-1 text-[clamp(30px,4vw,56px)] leading-none">
                  {p.name}
                </span>
                <span className="mono hidden text-[13px] text-muted sm:block">
                  {p.count > 0 ? `${p.count} no blog` : "sem textos ainda"}
                </span>
                <span
                  aria-hidden="true"
                  className="pillar-arrow flex size-12 flex-none items-center justify-center rounded-full bg-sand"
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M5 12h14M13 6l6 6-6 6" />
                  </svg>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
