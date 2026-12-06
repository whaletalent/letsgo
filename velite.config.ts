import { defineCollection, defineConfig, s } from "velite";

const pillars = [
  "milhas",
  "cartoes",
  "passagens",
  "hospedagem",
  "destinos",
  "datas",
  "tendencias",
  "noticias",
] as const;

const formats = [
  "vale-a-pena",
  "quanto-custa",
  "saindo-de",
  "testei",
  "erros",
  "comparativo",
  "guia",
] as const;

const fields = {
  title: s.string().min(10).max(90),
  description: s.string().min(50).max(160),
  date: s.isodate(),
  updated: s.isodate().optional(),
  pillar: s.enum(pillars),
  format: s.enum(formats),
  cidades: s.array(s.string()).min(1),
  summary: s
    .array(s.object({ label: s.string(), value: s.string() }))
    .min(2)
    .max(4)
    .optional(),
  sources: s
    .array(
      s.object({
        label: s.string(),
        url: s.string().url(),
        checkedAt: s.isodate(),
      }),
    )
    .min(1),
  process: s
    .object({
      issue: s.number().int(),
      pr: s.number().int(),
      corrections: s.number().int(),
    })
    .optional(),
  draft: s.boolean().default(false),
  slug: s.path().transform((p) => p.split("/").pop() as string),
  metadata: s.metadata(),
  toc: s.toc(),
  body: s.mdx(),
};

const withDerived = <
  T extends { slug: string; metadata: { readingTime: number } },
>(
  data: T,
) => ({
  ...data,
  url: `/blog/${data.slug}/`,
  readingMinutes: Math.max(1, Math.ceil(data.metadata.readingTime)),
});

const guias = defineCollection({
  name: "Guia",
  pattern: "guias/**/*.mdx",
  schema: s
    .object({ ...fields, type: s.literal("guia") })
    .transform(withDerived),
});

const noticias = defineCollection({
  name: "Noticia",
  pattern: "noticias/**/*.mdx",
  schema: s
    .object({ ...fields, type: s.literal("noticia") })
    .transform(withDerived),
});

const relatos = defineCollection({
  name: "Relato",
  pattern: "relatos/**/*.mdx",
  schema: s
    .object({
      ...fields,
      type: s.literal("relato"),
      author: s.string().min(1),
      tripDate: s.isodate(),
    })
    .transform(withDerived),
});

export default defineConfig({
  root: process.env.VELITE_ROOT ?? "content",
  output: {
    data: process.env.VELITE_OUT ?? ".velite",
    assets: `${process.env.VELITE_OUT ?? ".velite"}/static`,
    clean: true,
  },
  collections: { guias, noticias, relatos },
});
