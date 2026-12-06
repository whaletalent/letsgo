// Validated data layer: reads data/*.yml (and ptax.json) once per process.
// Server-only: uses node:fs, so never import it from a client component.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse as parseYaml } from "yaml";
import { z } from "zod";

const source = z
  .string()
  .regex(/^https:\/\/\S+$/, "source must be an https URL");
const checkedAt = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "checkedAt must be YYYY-MM-DD");
const base = { source, checkedAt };

const citySchema = z.object({
  slug: z.string().min(1),
  name: z.string().min(1),
  iata: z.string().regex(/^[A-Z]{3}$/),
  region: z.string().min(1),
  ...base,
});

const programSchema = z.object({
  slug: z.string().min(1),
  name: z.string().min(1),
  kind: z.enum(["aerea", "banco", "hotel"]),
  bestFor: z.string().min(1),
  ...base,
});

const milheiroSchema = z.object({
  program: z.string().min(1),
  valueBRL: z.number().positive(),
  verified: z.boolean().default(false),
  ...base,
});

const destinationSchema = z.object({
  slug: z.string().min(1),
  name: z.string().min(1),
  region: z.enum(["Brasil", "América do Sul", "Europa", "América do Norte"]),
  style: z.array(z.enum(["praia", "natureza", "cidade", "cultura"])).min(1),
  days: z.number().int().positive(),
  milesFrom: z.record(z.string().regex(/^[A-Z]{3}$/), z.number().positive()),
  cashFrom: z.number().positive(),
  verified: z.boolean().default(false),
  ...base,
});

const termSchema = z.object({
  term: z.string().min(1),
  definition: z.string().min(1),
  ...base,
});

const ptaxSchema = z.object({
  rate: z.number().positive(),
  date: checkedAt,
});

export type City = z.infer<typeof citySchema>;
export type Program = z.infer<typeof programSchema>;
export type Destination = z.infer<typeof destinationSchema>;
export type Term = z.infer<typeof termSchema>;
export type Milheiro = {
  valueBRL: number;
  checkedAt: string;
  verified: boolean;
};
export type Ptax = { rate: number; date: string; fallback: boolean };

const cache = new Map<string, unknown>();

function load<T>(key: string, read: () => T): T {
  if (!cache.has(key)) cache.set(key, read());
  return cache.get(key) as T;
}

const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8");

const yamlList = <T extends z.ZodType>(file: string, item: T) =>
  load(file, () => {
    try {
      return z.array(item).parse(parseYaml(read(`data/${file}`)));
    } catch (error) {
      throw new Error(`data/${file}: ${(error as Error).message}`, {
        cause: error,
      });
    }
  }) as z.infer<T>[];

export const getCities = (): City[] => yamlList("cidades.yml", citySchema);

export const getCity = (slug: string): City | undefined =>
  getCities().find((c) => c.slug === slug);

export const getPrograms = (): Program[] =>
  yamlList("programas.yml", programSchema);

export const getDestinations = (): Destination[] =>
  yamlList("destinos.yml", destinationSchema);

export const getGlossary = (): Term[] => yamlList("glossario.yml", termSchema);

export function getMilheiro(program: string): Milheiro {
  const entry = yamlList("milheiro.yml", milheiroSchema).find(
    (m) => m.program === program,
  );
  if (!entry) throw new Error(`No milheiro value for program "${program}"`);
  const { valueBRL, checkedAt, verified } = entry;
  return { valueBRL, checkedAt, verified };
}

function readPtax(file: string): z.infer<typeof ptaxSchema> | undefined {
  try {
    return ptaxSchema.parse(JSON.parse(read(file)));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw new Error(`${file}: ${(error as Error).message}`, { cause: error });
  }
}

export function getPtax(): Ptax {
  return load("ptax", () => {
    const generated = readPtax("data/generated/ptax.json");
    if (generated) return { ...generated, fallback: false };
    const fallback = readPtax("data/fallback/ptax.json");
    if (!fallback) throw new Error("data/fallback/ptax.json is missing");
    return { ...fallback, fallback: true };
  });
}
