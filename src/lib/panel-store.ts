// The local-only reader panel: balances, feed choices and saved items live in
// this browser's localStorage and never go over the network. Pure functions
// here (testable under node:test); the React binding is in panel-client.ts.
import { z } from "zod";

export const PANEL_KEY = "letsgo-painel";

export const SAVED_KINDS = ["post", "destino", "ferramenta"] as const;
export type SavedKind = (typeof SAVED_KINDS)[number];
export type SavedItem = { kind: SavedKind; slug: string };

const panelSchema = z.object({
  v: z.literal(1),
  balances: z.record(z.string(), z.number().int().nonnegative()),
  feeds: z.array(z.object({ to: z.string(), on: z.boolean() })),
  saved: z.array(
    z.object({ kind: z.enum(SAVED_KINDS), slug: z.string().min(1) }),
  ),
});

export type PanelState = z.infer<typeof panelSchema>;

export const DEFAULT_PANEL: PanelState = {
  v: 1,
  balances: {},
  feeds: [],
  saved: [],
};

// Blocked storage, corrupt JSON and the wrong version all give the defaults.
export function loadPanel(
  storage: Pick<Storage, "getItem"> | null,
): PanelState {
  if (!storage) return DEFAULT_PANEL;
  try {
    const raw = storage.getItem(PANEL_KEY);
    if (raw === null) return DEFAULT_PANEL;
    const parsed = panelSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : DEFAULT_PANEL;
  } catch {
    return DEFAULT_PANEL;
  }
}

export function savePanel(
  storage: Pick<Storage, "setItem"> | null,
  state: PanelState,
): void {
  try {
    storage?.setItem(PANEL_KEY, JSON.stringify(state));
  } catch {
    // Storage blocked or full: the panel still works for this visit.
  }
}

export function clearPanel(storage: Pick<Storage, "removeItem"> | null): void {
  try {
    storage?.removeItem(PANEL_KEY);
  } catch {
    // Nothing to clear if storage is blocked.
  }
}

export const isSaved = (state: PanelState, item: SavedItem): boolean =>
  state.saved.some((s) => s.kind === item.kind && s.slug === item.slug);

export function toggleSaved(state: PanelState, item: SavedItem): PanelState {
  const saved = isSaved(state, item)
    ? state.saved.filter((s) => !(s.kind === item.kind && s.slug === item.slug))
    : [...state.saved, { kind: item.kind, slug: item.slug }];
  return { ...state, saved };
}

// One feed per city. With no stored choice only the chosen city is on; with
// stored choices, cities that are missing from them are off and stored
// entries for cities that no longer exist are dropped.
export function effectiveFeeds(
  stored: PanelState["feeds"],
  citySlugs: readonly string[],
  chosen: string,
): PanelState["feeds"] {
  if (stored.length === 0) {
    return citySlugs.map((to) => ({ to, on: to === chosen }));
  }
  return citySlugs.map((to) => ({
    to,
    on: stored.find((f) => f.to === to)?.on ?? false,
  }));
}
