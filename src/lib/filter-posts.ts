import { fold } from "./format";

export type PostSummary = {
  slug: string;
  title: string;
  description: string;
  pillar: string;
  format: string;
  date: string;
  readingMinutes: number;
  url: string;
};

export type PostFilters = {
  pillar: string;
  format: string;
  q: string;
  sort: "recent" | "read";
};

export const FORMAT_NAMES: Record<string, string> = {
  "vale-a-pena": "Vale a pena?",
  "quanto-custa": "Quanto custa",
  "saindo-de": "Saindo de",
  testei: "Testei",
  erros: "Erros que custam caro",
  comparativo: "Comparativo",
  guia: "Guia",
};

export function filterPosts(
  posts: PostSummary[],
  f: PostFilters,
): PostSummary[] {
  const q = fold(f.q.trim());
  const list = posts.filter(
    (p) =>
      (f.pillar === "todos" || p.pillar === f.pillar) &&
      (f.format === "todos" || p.format === f.format) &&
      (!q || fold(`${p.title} ${p.description}`).includes(q)),
  );
  // Array#sort is stable, so ties keep the newest-first order of the input.
  return f.sort === "read"
    ? [...list].sort((a, b) => a.readingMinutes - b.readingMinutes)
    : list;
}
