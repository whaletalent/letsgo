// Finds data items whose `checkedAt` is older than maxDays, so the pauteiro
// agent can propose refresh posts. The glossary has no `checkedAt`.
import { fileURLToPath } from "node:url";

export type StaleItem = {
  file: string;
  id: string;
  checkedAt: string;
  ageDays: number;
};

const DAY_MS = 24 * 60 * 60 * 1000;
const day = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

export function staleItems(
  items: { file: string; id: string; checkedAt: string }[],
  todayUTC: string,
  maxDays = 90,
): StaleItem[] {
  return items
    .map((i) => ({
      ...i,
      ageDays: Math.round((day(todayUTC) - day(i.checkedAt)) / DAY_MS),
    }))
    .filter((i) => i.ageDays > maxDays);
}

/** Every dated item from the validated data layer. */
export async function collectDated(): Promise<
  { file: string; id: string; checkedAt: string }[]
> {
  const data = await import("../../src/lib/data");
  return [
    ...data.getCities().map((c) => ({
      file: "cidades.yml",
      id: c.slug,
      checkedAt: c.checkedAt,
    })),
    ...data.getPrograms().map((p) => ({
      file: "programas.yml",
      id: p.slug,
      checkedAt: p.checkedAt,
    })),
    ...data.getDestinations().map((d) => ({
      file: "destinos.yml",
      id: d.slug,
      checkedAt: d.checkedAt,
    })),
    ...data.getPrograms().map((p) => {
      const m = data.getMilheiro(p.slug);
      return { file: "milheiro.yml", id: p.slug, checkedAt: m.checkedAt };
    }),
  ];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const today = new Date().toISOString().slice(0, 10);
  const stale = staleItems(await collectDated(), today);
  console.log(JSON.stringify(stale, null, 2));
}
