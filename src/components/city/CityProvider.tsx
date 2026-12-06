"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

// Minimal shape passed from the server layout (`getCities()` is server-only).
export type CityOption = { slug: string; name: string; iata: string };

export const CITY_STORAGE_KEY = "letsgo-cidade";
const DEFAULT_SLUG = "belem";

type CityContextValue = {
  city: CityOption;
  cities: readonly CityOption[];
  setCity: (slug: string) => void;
};

const CityContext = createContext<CityContextValue | null>(null);

export function CityProvider({
  cities,
  children,
}: {
  cities: readonly CityOption[];
  children: ReactNode;
}) {
  const fallback = cities.find((c) => c.slug === DEFAULT_SLUG) ?? cities[0];
  const [slug, setSlug] = useState(fallback.slug);

  // After mount only: the static HTML always renders the default city.
  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(CITY_STORAGE_KEY);
      if (stored && cities.some((c) => c.slug === stored)) setSlug(stored);
    } catch {
      // Storage blocked: keep the default.
    }
  }, [cities]);

  const setCity = useCallback(
    (next: string) => {
      if (!cities.some((c) => c.slug === next)) return;
      setSlug(next);
      try {
        window.localStorage.setItem(CITY_STORAGE_KEY, next);
      } catch {
        // Not persisted, still applied for this visit.
      }
    },
    [cities],
  );

  const value = useMemo(
    () => ({
      city: cities.find((c) => c.slug === slug) ?? fallback,
      cities,
      setCity,
    }),
    [cities, slug, fallback, setCity],
  );

  return <CityContext.Provider value={value}>{children}</CityContext.Provider>;
}

export function useCity(): CityContextValue {
  const ctx = useContext(CityContext);
  if (!ctx) throw new Error("useCity must be used inside <CityProvider>");
  return ctx;
}
