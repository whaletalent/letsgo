"use client";

import { useRef, useState, type KeyboardEvent } from "react";

export type AgentView = {
  slug: string;
  name: string;
  job: string;
  trigger: string;
  can: string[];
  model: string;
  cannot: { text: string; tag: string }[];
};

export function AgentTabs({ agents }: { agents: AgentView[] }) {
  const [index, setIndex] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const cur = agents[index];

  const go = (next: number) => {
    setIndex(next);
    tabs.current[next]?.focus();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const last = agents.length - 1;
    const keys: Record<string, number> = {
      ArrowDown: index === last ? 0 : index + 1,
      ArrowRight: index === last ? 0 : index + 1,
      ArrowUp: index === 0 ? last : index - 1,
      ArrowLeft: index === 0 ? last : index - 1,
      Home: 0,
      End: last,
    };
    if (e.key in keys) {
      e.preventDefault();
      go(keys[e.key]);
    }
  };

  return (
    <div className="flex flex-wrap items-stretch gap-6">
      <div
        role="tablist"
        aria-label="Agentes"
        aria-orientation="vertical"
        onKeyDown={onKeyDown}
        className="flex min-w-0 flex-[1_1_320px] flex-col gap-2"
      >
        {agents.map((a, i) => (
          <button
            key={a.slug}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`agente-tab-${a.slug}`}
            aria-selected={i === index}
            aria-controls="agente-panel"
            tabIndex={i === index ? 0 : -1}
            onClick={() => setIndex(i)}
            className={`chip flex min-h-16 items-center justify-between gap-3 rounded-[18px] border px-[18px] py-3 text-left ${
              i === index
                ? "border-ink bg-ink text-paper"
                : "border-ink/10 bg-white text-ink"
            }`}
          >
            <span className="flex flex-col gap-0.5">
              <span className="text-[17px] font-semibold">{a.name}</span>
              <span className="text-[13px] opacity-75">{a.job}</span>
            </span>
            <span className="mono text-[11px] opacity-80">{a.model}</span>
          </button>
        ))}
      </div>
      <div
        key={cur.slug}
        role="tabpanel"
        id="agente-panel"
        aria-labelledby={`agente-tab-${cur.slug}`}
        tabIndex={0}
        className="pop flex min-w-0 flex-[999_1_560px] flex-col gap-6 rounded-[28px] bg-ink p-[clamp(24px,3.4vw,40px)] text-paper"
      >
        <div className="flex flex-wrap justify-between gap-3">
          <span className="mono text-[13px] text-[#A9BBB7]">
            .claude/agents/{cur.slug}.md
          </span>
          <span className="mono text-xs text-accent">{cur.trigger}</span>
        </div>
        <p className="serif text-[clamp(30px,3vw,44px)] leading-[1.05]">
          {cur.job}
        </p>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-3">
          <div className="rounded-[18px] bg-teal/10 p-[18px]">
            <h3 className="mono mb-2.5 text-[11px] font-normal uppercase text-teal">
              Pode
            </h3>
            <ul className="flex flex-col gap-1.5 text-[15px] leading-normal text-[#DCEDE8]">
              {cur.can.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-[18px] bg-accent/15 p-[18px]">
            <h3 className="mono mb-2.5 text-[11px] font-normal uppercase text-[#F7A08B]">
              Não pode
            </h3>
            <ul
              data-testid="agent-cannot"
              className="flex flex-col gap-2 text-[15px] leading-normal text-[#F7CFC4]"
            >
              {cur.cannot.map((c) => (
                <li key={c.text}>
                  {c.text}
                  {c.tag && (
                    <span className="mono mt-0.5 block text-[11px] text-[#A9BBB7]">
                      {c.tag}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <p className="mono text-xs text-[#A9BBB7]">
          Modelo: <span data-testid="agent-model">{cur.model}</span> · roda no
          GitHub Actions, com token só de leitura
        </p>
      </div>
    </div>
  );
}
