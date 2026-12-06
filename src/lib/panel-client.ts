"use client";

// Browser binding for panel-store: a tiny external store so every component
// (and every SaveButton) sees the same state. The server snapshot is always the
// defaults, so the static HTML and the first client render match.
import { useCallback, useSyncExternalStore } from "react";
import {
  DEFAULT_PANEL,
  PANEL_KEY,
  clearPanel,
  loadPanel,
  savePanel,
  toggleSaved,
  type PanelState,
  type SavedItem,
} from "./panel-store";

const listeners = new Set<() => void>();
// Source of truth after the first write, so a blocked setItem still updates
// the page. Dropped when another tab changes storage.
let current: PanelState | null = null;
let cache: { raw: string | null; state: PanelState } | null = null;

function browserStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function getSnapshot(): PanelState {
  if (current) return current;
  const storage = browserStorage();
  let raw: string | null = null;
  try {
    raw = storage?.getItem(PANEL_KEY) ?? null;
  } catch {
    raw = null;
  }
  if (cache && cache.raw === raw) return cache.state;
  cache = { raw, state: loadPanel({ getItem: () => raw }) };
  return cache.state;
}

const getServerSnapshot = () => DEFAULT_PANEL;

function emit() {
  listeners.forEach((l) => l());
}

// One module-level listener, attached while anyone is subscribed.
function onStorage() {
  current = null;
  emit();
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}

function write(next: PanelState) {
  current = next;
  savePanel(browserStorage(), next);
  emit();
}

export function updatePanel(fn: (state: PanelState) => PanelState) {
  write(fn(getSnapshot()));
}

export function resetPanel() {
  current = DEFAULT_PANEL;
  clearPanel(browserStorage());
  emit();
}

export function usePanel() {
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const toggle = useCallback(
    (item: SavedItem) => updatePanel((s) => toggleSaved(s, item)),
    [],
  );
  return { state, toggle };
}
