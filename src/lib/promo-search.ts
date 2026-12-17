// Matches the blog search box against the current promo cards. Client-safe:
// no node imports. Case, accents and word order don't matter; every word of
// the query must appear in the card's title, highlight or source.
import type { Promo } from "./promos";

const fold = (text: string) =>
  text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function matchPromos(
  promos: readonly Promo[],
  query: string,
  today: string,
): Promo[] {
  const words = fold(query)
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  if (words.length === 0) return [];
  return promos.filter((p) => {
    if (p.validUntil && p.validUntil < today) return false;
    const text = fold(`${p.title} ${p.highlight} ${p.source}`);
    return words.every((w) => text.includes(w));
  });
}
