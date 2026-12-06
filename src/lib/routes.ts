// Price quotes per route. Filled in by the prices task; empty until then.
export type RouteQuote = {
  to: string;
  priceBRL: number;
  departDate: string;
  fetchedAt: string;
};

export function getRoutes(iata: string): RouteQuote[] {
  void iata;
  return [];
}
