import { CITIES, cityFeed, feedResponse } from "@/lib/rss";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return CITIES.map((cidade) => ({ cidade }));
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ cidade: string }> },
) {
  const { cidade } = await params;
  return feedResponse(cityFeed(cidade));
}
