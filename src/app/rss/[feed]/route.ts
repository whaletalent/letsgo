import { notFound } from "next/navigation";
import { CITIES, cityFeed, feedResponse } from "@/lib/rss";

// One feed per city at /rss/<cidade>.xml.
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return CITIES.map((cidade) => ({ feed: `${cidade}.xml` }));
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ feed: string }> },
) {
  const { feed } = await params;
  const cidade = feed.endsWith(".xml") ? feed.slice(0, -".xml".length) : "";
  if (!CITIES.includes(cidade)) notFound();
  return feedResponse(cityFeed(cidade));
}
