"use client";

import { useEffect, useState } from "react";

export type TocItem = { id: string; title: string };

// A heading is "current" once it has crossed the 30% line of the viewport.
const LINE = 0.3;

export function Toc({ items }: { items: TocItem[] }) {
  const [active, setActive] = useState(0);

  useEffect(() => {
    const headings = items
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => el !== null);
    const pick = () => {
      let current = 0;
      headings.forEach((el, i) => {
        if (el.getBoundingClientRect().top <= window.innerHeight * LINE) {
          current = i;
        }
      });
      setActive(current);
    };
    const observer = new IntersectionObserver(pick, {
      rootMargin: `0px 0px -${100 - LINE * 100}% 0px`,
    });
    headings.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [items]);

  return (
    <nav aria-label="Índice" className="flex flex-col border-l border-ink/15">
      {items.map((item, i) => (
        <a
          key={item.id}
          href={`#${item.id}`}
          aria-current={active === i ? "true" : undefined}
          className="-ml-px border-l-2 border-transparent py-2 pl-4 text-sm leading-snug text-muted transition-colors aria-[current=true]:border-ink aria-[current=true]:font-semibold aria-[current=true]:text-ink"
        >
          {item.title}
        </a>
      ))}
    </nav>
  );
}
