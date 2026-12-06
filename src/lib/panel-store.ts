// The local-only reader panel: balances, feed choices and saved items live in
// this browser's localStorage and never go over the network. Pure functions
// here (testable under node:test); the React binding is in panel-client.ts.
import { z } from "zod";

export const PANEL_KEY = "letsgo-painel";

export const SAVED_KINDS = ["post", "destino", "ferramenta"] as const;
export type SavedKind = (typeof SAVED_KINDS)[number];
export type SavedItem = { kind: SavedKind; slug: string };

export const MAX_BALANCE = 100_000_000;

const balanceSchema = z.number().int().min(0).max(MAX_BALANCE);
const feedSchema = z.object({ to: z.string().min(1), on: z.boolean() });
const savedSchema = z.object({
  kind: z.enum(SAVED_KINDS),
  slug: z.string().min(1),
});

export type PanelState = {
  v: 1;
  balances: Record<string, number>;
  feeds: z.infer<typeof feedSchema>[];
  saved: SavedItem[];
};

export const DEFAULT_PANEL: PanelState = {
  v: 1,
  balances: {},
  feeds: [],
  saved: [],
};

const isRecord = (x: unknown): x is Record<string, unknown> =>
  typeof x === "object" && x !== null && !Array.isArray(x);

// Keeps the entries that validate and drops the rest.
function valid<T>(list: unknown, schema: z.ZodType<T>): T[] {
  if (!Array.isArray(list)) return [];
  return list.flatMap((entry) => {
    const r = schema.safeParse(entry);
    return r.success ? [r.data] : [];
  });
}

// Blocked storage, corrupt JSON and the wrong version give the defaults. Bad
// individual entries are dropped so one of them never wipes the whole panel.
export function loadPanel(
  storage: Pick<Storage, "getItem"> | null,
): PanelState {
  if (!storage) return DEFAULT_PANEL;
  try {
    const raw = storage.getItem(PANEL_KEY);
    if (raw === null) return DEFAULT_PANEL;
    const data: unknown = JSON.parse(raw);
    if (!isRecord(data) || data.v !== 1) return DEFAULT_PANEL;
    const balances = isRecord(data.balances)
      ? Object.fromEntries(
          Object.entries(data.balances).filter(
            ([, n]) => balanceSchema.safeParse(n).success,
          ),
        )
      : {};
    return {
      v: 1,
      balances: balances as Record<string, number>,
      feeds: valid(data.feeds, feedSchema),
      saved: valid(data.saved, savedSchema),
    };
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
