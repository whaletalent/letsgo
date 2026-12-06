"use client";

import { useEffect, useRef } from "react";

export function ReadingProgress() {
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const update = () => {
      const el = document.documentElement;
      const p = el.scrollTop / Math.max(1, el.scrollHeight - el.clientHeight);
      if (bar.current) {
        bar.current.style.transform = `scaleX(${Math.min(1, p).toFixed(4)})`;
      }
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  return (
    <div
      ref={bar}
      data-testid="reading-progress"
      aria-hidden="true"
      className="reading-progress fixed inset-x-0 top-0 z-[80] h-[3px] origin-left bg-accent"
      style={{ transform: "scaleX(0)" }}
    />
  );
}
