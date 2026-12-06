import { guias, noticias, relatos } from "#content";

export type Post =
  (typeof guias)[number] | (typeof noticias)[number] | (typeof relatos)[number];

const PILLAR_NAMES: Record<string, string> = {
  milhas: "Milhas e pontos",
  cartoes: "Cartões e banco",
  passagens: "Passagens baratas",
  hospedagem: "Hospedagem e custo",
  destinos: "Destinos e roteiros",
  datas: "Datas e eventos",
  tendencias: "Tendências 2027",
  noticias: "Notícias explicadas",
};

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

export function getPillars(): { slug: string; name: string; count: number }[] {
  return Object.entries(PILLAR_NAMES).map(([slug, name]) => ({
    slug,
    name,
    count: published.filter((p) => p.pillar === slug).length,
  }));
}
