// Validated data layer: reads data/*.yml (and ptax.json) once per process.
// Server-only: uses node:fs, so never import it from a client component.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse as parseYaml } from "yaml";
import { z } from "zod";

const source = z
  .string()
  .regex(/^https:\/\/\S+$/, "source must be an https URL");
const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "must be YYYY-MM-DD")
  .refine((v) => {
    const d = new Date(`${v}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v);
  }, "must be a real calendar date");
const base = { source, checkedAt: isoDate };
const iata = z.string().regex(/^[A-Z]{3}$/);

const citySchema = z
  .object({
    slug: z.string().min(1),
    name: z.string().min(1),
    iata,
    region: z.string().min(1),
    ...base,
  })
  .strict();

const programSchema = z
  .object({
    slug: z.string().min(1),
    name: z.string().min(1),
    kind: z.enum(["aerea", "banco", "hotel"]),
    bestFor: z.string().min(1),
    ...base,
  })
  .strict();

const milheiroSchema = z
  .object({
    program: z.string().min(1),
    valueBRL: z.number().positive(),
    verified: z.boolean().default(false),
    ...base,
  })
  .strict();

const destinationSchema = z
  .object({
    slug: z.string().min(1),
    iata: iata.optional(),
    name: z.string().min(1),
    region: z.enum(["Brasil", "América do Sul", "Europa", "América do Norte"]),
    style: z.array(z.enum(["praia", "natureza", "cidade", "cultura"])).min(1),
    days: z.number().int().positive(),
    milesFrom: z.record(iata, z.number().positive()),
    cashFrom: z.number().positive(),
    verified: z.boolean().default(false),
    ...base,
  })
  .strict();

const termSchema = z
  .object({
    term: z.string().min(1),
    definition: z.string().min(1),
    ...base,
  })
  .strict();

const ptaxSchema = z
  .object({
    rate: z.number().positive(),
    date: isoDate,
    source,
    note: z.string().optional(),
    verified: z.boolean().default(false),
  })
  .strict();

export type City = z.infer<typeof citySchema>;
export type Program = z.infer<typeof programSchema>;
export type Destination = z.infer<typeof destinationSchema>;
export type Term = z.infer<typeof termSchema>;
export type Milheiro = {
  valueBRL: number;
  checkedAt: string;
  verified: boolean;
  source: string;
};
export type Ptax = {
  rate: number;
  date: string;
  fallback: boolean;
  source: string;
  verified: boolean;
  note?: string;
};

export type Dataset = {
  cities: readonly City[];
  programs: readonly Program[];
  milheiro: readonly z.infer<typeof milheiroSchema>[];
  destinations: readonly Destination[];
  glossary: readonly Term[];
  ptax: Ptax;
};

const readIn = (dir: string, file: string) =>
  readFileSync(join(dir, file), "utf8");

function parseFile<T extends z.ZodType>(
  dir: string,
  file: string,
  item: T,
): z.infer<T>[] {
  try {
    return z.array(item).parse(parseYaml(readIn(dir, file)));
  } catch (error) {
    throw new Error(`${file}: ${(error as Error).message}`, { cause: error });
  }
}

function readPtax(dir: string, file: string) {
  try {
    return ptaxSchema.parse(JSON.parse(readIn(dir, file)));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw new Error(`${file}: ${(error as Error).message}`, { cause: error });
  }
}

function assertUnique(what: string, values: string[]) {
  const seen = new Set<string>();
  for (const v of values) {
    if (seen.has(v)) throw new Error(`Duplicate ${what}: "${v}"`);
    seen.add(v);
  }
}

const freeze = <T>(list: T[]): readonly T[] =>
  Object.freeze(list.map((item) => Object.freeze(item)));

/** Reads and cross-checks a data directory. Exported so tests can inject one. */
export function loadDataset(dir: string): Dataset {
  const cities = parseFile(dir, "cidades.yml", citySchema);
  const programs = parseFile(dir, "programas.yml", programSchema);
  const milheiro = parseFile(dir, "milheiro.yml", milheiroSchema);
  const destinations = parseFile(dir, "destinos.yml", destinationSchema);
  const glossary = parseFile(dir, "glossario.yml", termSchema);

  assertUnique(
    "city slug",
    cities.map((c) => c.slug),
  );
  assertUnique(
    "city iata",
    cities.map((c) => c.iata),
  );
  assertUnique(
    "program slug",
    programs.map((p) => p.slug),
  );
  assertUnique(
    "milheiro program",
    milheiro.map((m) => m.program),
  );
  assertUnique(
    "destination slug",
    destinations.map((d) => d.slug),
  );
  assertUnique(
    "glossary term",
    glossary.map((t) => t.term),
  );

  const programSlugs = new Set(programs.map((p) => p.slug));
  for (const m of milheiro) {
    if (!programSlugs.has(m.program)) {
      throw new Error(`milheiro.yml: unknown program "${m.program}"`);
    }
  }
  const iatas = new Set(cities.map((c) => c.iata));
  for (const d of destinations) {
    for (const key of Object.keys(d.milesFrom)) {
      if (!iatas.has(key)) {
        throw new Error(
          `destinos.yml: ${d.slug} milesFrom has unknown IATA "${key}"`,
        );
      }
    }
  }

  const generated = readPtax(dir, "generated/ptax.json");
  const fallback = generated ? undefined : readPtax(dir, "fallback/ptax.json");
  const chosen = generated ?? fallback;
  if (!chosen) throw new Error("fallback/ptax.json is missing");

  return {
    cities: freeze(cities),
    programs: freeze(programs),
    milheiro: freeze(milheiro),
    destinations: freeze(destinations),
    glossary: freeze(glossary),
    ptax: Object.freeze({ ...chosen, fallback: !generated }),
  };
}

let cached: Dataset | undefined;
const dataset = () => (cached ??= loadDataset(join(process.cwd(), "data")));

export const getCities = (): readonly City[] => dataset().cities;

export const getCity = (slug: string): City | undefined =>
  getCities().find((c) => c.slug === slug);

export const getPrograms = (): readonly Program[] => dataset().programs;

export const getDestinations = (): readonly Destination[] =>
  dataset().destinations;

export const getGlossary = (): readonly Term[] => dataset().glossary;

export function getMilheiro(program: string): Milheiro {
  const entry = dataset().milheiro.find((m) => m.program === program);
  if (!entry) throw new Error(`No milheiro value for program "${program}"`);
  const { valueBRL, checkedAt, verified, source } = entry;
  return { valueBRL, checkedAt, verified, source };
}

export const getPtax = (): Ptax => dataset().ptax;
