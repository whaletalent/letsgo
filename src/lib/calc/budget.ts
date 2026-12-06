import type { Destination } from "../data";

export type Reachable = {
  list: (Destination & { miles: number })[];
  best: (Destination & { miles: number }) | null;
};

// Destinations reachable from the origin within a miles budget, cheapest first.
// A destination with no milesFrom entry for the origin is excluded, never treated as 0.
export function reachable(
  dests: Destination[],
  originIata: string,
  budget: number,
): Reachable {
  if (!Number.isFinite(budget) || budget <= 0) return { list: [], best: null };
  const list: (Destination & { miles: number })[] = [];
  for (const d of dests) {
    const miles = d.milesFrom[originIata];
    if (
      typeof miles === "number" &&
      Number.isFinite(miles) &&
      miles <= budget
    ) {
      list.push({ ...d, miles });
    }
  }
  list.sort((a, b) => a.miles - b.miles);
  return { list, best: list[0] ?? null };
}
