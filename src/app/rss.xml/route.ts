import { feedResponse, mainFeed } from "@/lib/rss";

export const dynamic = "force-static";

export function GET() {
  return feedResponse(mainFeed());
}
