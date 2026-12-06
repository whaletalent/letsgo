"use client";

import { CopyFeed } from "@/components/city/CopyFeed";
import { useCity } from "@/components/city/CityProvider";
import { updatePanel, usePanel } from "@/lib/panel-client";
import { effectiveFeeds } from "@/lib/panel-store";
import { siteUrl } from "@/lib/site";

export type FeedCity = { slug: string; name: string };

export function useActiveFeeds(cities: readonly FeedCity[]) {
  const { state } = usePanel();
  const { city } = useCity();
  return effectiveFeeds(
    state.feeds,
    cities.map((c) => c.slug),
    city.slug,
  );
}

export function Feeds({ cities }: { cities: readonly FeedCity[] }) {
  const feeds = useActiveFeeds(cities);

  function toggle(to: string) {
    updatePanel((s) => ({
      ...s,
      feeds: feeds.map((f) => (f.to === to ? { ...f, on: !f.on } : f)),
    }));
  }

  return (
    <section
      id="feeds"
      aria-labelledby="painel-feeds"
      className="flex flex-col gap-2 rounded-[28px] bg-white p-[clamp(20px,3vw,32px)]"
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2
          id="painel-feeds"
          className="text-[22px] font-semibold tracking-[-0.02em]"
        >
          Meus feeds
        </h2>
        <span className="mono text-xs text-muted">Um feed RSS por cidade</span>
      </div>
      <ul className="flex flex-col">
        {cities.map((c) => {
          const on = feeds.find((f) => f.to === c.slug)?.on ?? false;
          return (
            <li
              key={c.slug}
              className="flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-ink/[.08] py-4"
            >
              <div
                className={`min-w-0 flex-[1_1_240px] transition-opacity duration-200 ${on ? "opacity-100" : "opacity-60"}`}
              >
                <p id={`feed-${c.slug}`} className="text-base font-semibold">
                  Saindo de {c.name}
                </p>
                <p className="mono mt-0.5 text-[13px] break-all text-muted">
                  {siteUrl(`/rss/${c.slug}.xml`)}
                </p>
              </div>
              {on ? <CopyFeed url={siteUrl(`/rss/${c.slug}.xml`)} /> : null}
              <button
                type="button"
                role="switch"
                aria-checked={on}
                aria-labelledby={`feed-${c.slug}`}
                onClick={() => toggle(c.slug)}
                className={`relative h-8 w-[52px] flex-none cursor-pointer rounded-full border-0 p-0 transition-colors duration-200 active:scale-[0.97] ${on ? "bg-sea" : "bg-ink/20"}`}
              >
                <span
                  aria-hidden="true"
                  className={`absolute top-[3px] left-[3px] size-[26px] rounded-full bg-white shadow-[0_2px_6px_rgba(16,32,31,0.25)] transition-transform duration-[260ms] ease-[cubic-bezier(.23,1,.32,1)] ${on ? "translate-x-5" : "translate-x-0"}`}
                />
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-[13px] text-muted">
        O interruptor guarda sua escolha só neste navegador. Para receber de
        fato, cole o endereço do feed no seu leitor de RSS.
      </p>
    </section>
  );
}
