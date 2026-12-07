import { fold } from "./format";
import type { FormatSlug, PillarSlug } from "./taxonomy";

export type PostSummary = {
  slug: string;
  title: string;
  description: string;
  pillar: PillarSlug;
  format: FormatSlug;
  date: string;
  readingMinutes: number;
  url: string;
  // Cover image path, resolved on the server (see post-covers.ts).
  cover?: string;
};

export type PostFilters = {
  pillar: PillarSlug | "todos";
  format: FormatSlug | "todos";
  q: string;
  sort: "recent" | "read";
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
