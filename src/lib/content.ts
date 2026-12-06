import { guias, noticias, relatos } from "#content";
import { PILLARS, PILLAR_SLUGS, type PillarSlug } from "./taxonomy";

export type Post =
  (typeof guias)[number] | (typeof noticias)[number] | (typeof relatos)[number];

const published: Post[] = [...guias, ...noticias, ...relatos]
  .filter((p) => !p.draft)
  .sort((a, b) => b.date.localeCompare(a.date));

// Posts for a city: those tagged `todas` plus those tagged with the city.
export function filterByCity<T extends { cidades: readonly string[] }>(
  posts: T[],
  city: string,
): T[] {
  return posts.filter(
    (p) => p.cidades.includes("todas") || p.cidades.includes(city),
  );
}

export function getPosts(
  opts: { pillar?: string; format?: string; city?: string } = {},
): Post[] {
  const matches = published.filter(
    (p) =>
      (!opts.pillar || p.pillar === opts.pillar) &&
      (!opts.format || p.format === opts.format),
  );
  return opts.city ? filterByCity(matches, opts.city) : matches;
}

export function getPost(slug: string): Post | undefined {
  return published.find((p) => p.slug === slug);
}

export function getPillars(): {
  slug: PillarSlug;
  name: string;
  count: number;
}[] {
  return PILLAR_SLUGS.map((slug) => ({
    slug,
    name: PILLARS[slug],
    count: published.filter((p) => p.pillar === slug).length,
  }));
}
