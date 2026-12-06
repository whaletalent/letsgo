"use client";

import { usePanel } from "@/lib/panel-client";
import type { SavedKind } from "@/lib/panel-store";

// Toggles an item in the local panel. Every SaveButton for the same item stays
// in sync because they all read the one panel store.
export function SaveButton({
  kind,
  slug,
  title,
  corner = false,
}: {
  kind: SavedKind;
  slug: string;
  // Names the item for assistive tech, e.g. "Salvar Lisboa". The visible
  // text stays "Salvar" in both states (WCAG 2.5.3); aria-pressed and the
  // filled icon carry the state.
  title: string;
  // Pin to the top-right corner of the nearest positioned parent.
  corner?: boolean;
}) {
  const { state, toggle } = usePanel();
  const saved = state.saved.some((s) => s.kind === kind && s.slug === slug);
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={`Salvar ${title}`}
      onClick={() => toggle({ kind, slug })}
      className={`btn z-10 inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold ${
        saved ? "bg-ink text-paper" : "bg-paper text-ink"
      } ${corner ? "absolute top-3.5 right-3.5" : "relative"}`}
    >
      <svg
        width="13"
        height="13"
        viewBox="0 0 24 24"
        fill={saved ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M6 3h12v18l-6-4-6 4z" />
      </svg>
      Salvar
    </button>
  );
}
