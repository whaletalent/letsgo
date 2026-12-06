"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { PostCard } from "@/components/PostCard";
import type { PostSummary } from "@/lib/filter-posts";
import { LEVELS, type LevelSlug } from "@/lib/taxonomy";

export const TRILHA_KEY = "letsgo-trilha";

export type TrailPost = PostSummary & { level?: LevelSlug };

const TABS = [
  { id: "todos", label: "Todos" },
  ...(Object.entries(LEVELS) as [LevelSlug, string][]).map(([id, label]) => ({
    id,
    label,
  })),
] as const;

type TabId = (typeof TABS)[number]["id"];

// Tolerates blocked, missing or corrupt storage: anything odd means "nothing read".
function loadRead(): string[] {
  try {
    const parsed: unknown = JSON.parse(
      window.localStorage.getItem(TRILHA_KEY) ?? "[]",
    );
    return Array.isArray(parsed)
      ? parsed.filter((s): s is string => typeof s === "string")
      : [];
  } catch {
    return [];
  }
}

export function LevelTabs({
  posts,
  pillarName,
}: {
  posts: TrailPost[];
  pillarName: string;
}) {
  const [tab, setTab] = useState<TabId>("todos");
  const [read, setRead] = useState<string[]>([]);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // After mount only: the static HTML always renders nothing as read.
  useEffect(() => setRead(loadRead()), []);

  const toggle = (slug: string) => {
    const next = read.includes(slug)
      ? read.filter((s) => s !== slug)
      : [...read, slug];
    setRead(next);
    try {
      window.localStorage.setItem(TRILHA_KEY, JSON.stringify(next));
    } catch {
      // Not persisted, still applied for this visit.
    }
  };

  const onKeyDown = (e: KeyboardEvent, index: number) => {
    const last = TABS.length - 1;
    const target =
      e.key === "ArrowRight"
        ? index === last
          ? 0
          : index + 1
        : e.key === "ArrowLeft"
          ? index === 0
            ? last
            : index - 1
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? last
              : null;
    if (target === null) return;
    e.preventDefault();
    setTab(TABS[target].id);
    tabRefs.current[target]?.focus();
  };

  const shown = posts.filter((p) => tab === "todos" || p.level === tab);
  const doneInTab = shown.filter((p) => read.includes(p.slug)).length;

  return (
    <div>
      <div role="tablist" aria-label="Nível" className="flex flex-wrap gap-2">
        {TABS.map((t, i) => (
          <button
            key={t.id}
            ref={(el) => {
              tabRefs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls="trilha-panel"
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => setTab(t.id)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={`chip h-11 rounded-full border px-5 text-[15px] font-medium ${
              tab === t.id
                ? "border-ink bg-ink text-paper"
                : "border-ink/15 text-ink"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div
        role="tabpanel"
        id="trilha-panel"
        aria-labelledby={`tab-${tab}`}
        className="mt-10"
      >
        {shown.length === 0 ? (
          <p className="rounded-[28px] bg-sand p-8 text-[17px]">
            Ainda não há textos neste nível. Volte em breve ou veja todos os
            textos de {pillarName}.
          </p>
        ) : (
          <>
            <p aria-live="polite" className="mono mb-6 text-[13px] text-muted">
              {doneInTab} de {shown.length} lidos neste nível
            </p>
            <ol className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-x-5 gap-y-10">
              {shown.map((p) => {
                const done = read.includes(p.slug);
                return (
                  <li key={p.slug} className="flex flex-col gap-3">
                    <PostCard post={p} pillarName={pillarName} />
                    <button
                      type="button"
                      aria-pressed={done}
                      aria-label={`Marcar como lido: ${p.title}`}
                      onClick={() => toggle(p.slug)}
                      className={`chip flex h-10 w-fit items-center gap-2 rounded-full border px-4 text-sm font-medium ${
                        done
                          ? "border-sea bg-sea text-white"
                          : "border-ink/15 text-ink"
                      }`}
                    >
                      <span aria-hidden="true">{done ? "✓" : "○"}</span>
                      {done ? "Lido" : "Marcar como lido"}
                    </button>
                  </li>
                );
              })}
            </ol>
          </>
        )}
      </div>
    </div>
  );
}
