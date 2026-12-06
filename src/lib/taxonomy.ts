// The one table of pillar and format slugs and their pt-BR names. Velite's
// schema enums, the content helpers and the blog UI all read from here.
export const PILLARS = {
  milhas: "Milhas e pontos",
  cartoes: "Cartões e banco",
  passagens: "Passagens baratas",
  hospedagem: "Hospedagem e custo",
  destinos: "Destinos e roteiros",
  datas: "Datas e eventos",
  tendencias: "Tendências 2027",
  noticias: "Notícias explicadas",
} as const;

export const FORMATS = {
  "vale-a-pena": "Vale a pena?",
  "quanto-custa": "Quanto custa",
  "saindo-de": "Saindo de",
  testei: "Testei",
  erros: "Erros que custam caro",
  comparativo: "Comparativo",
  guia: "Guia",
} as const;

export type PillarSlug = keyof typeof PILLARS;
export type FormatSlug = keyof typeof FORMATS;

type Slugs<T> = [keyof T & string, ...(keyof T & string)[]];
const slugs = <T extends object>(table: T) => Object.keys(table) as Slugs<T>;

export const PILLAR_SLUGS = slugs(PILLARS);
export const FORMAT_SLUGS = slugs(FORMATS);

export const pillarName = (slug: string): string =>
  PILLARS[slug as PillarSlug] ?? slug;
export const formatName = (slug: string): string =>
  FORMATS[slug as FormatSlug] ?? slug;
