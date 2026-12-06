import { getPosts, type Post } from "./content";
import { getCities, getCity } from "./data";
import { siteUrl } from "./site";

export const CITIES = getCities().map((c) => c.slug);

export type FeedPost = Pick<
  Post,
  "slug" | "title" | "description" | "date" | "url"
> & { draft?: boolean };

// Control characters are illegal in XML 1.0, even escaped.
const escapeXml = (s: string) =>
  s
    // eslint-disable-next-line no-control-regex -- intentional
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

export function buildFeed(opts: {
  title: string;
  link: string;
  description?: string;
  posts: FeedPost[];
}): string {
  const items = opts.posts
    .filter((p) => !p.draft)
    .map((p) => {
      const link = siteUrl(p.url);
      return `    <item>
      <title>${escapeXml(p.title)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${new Date(p.date).toUTCString()}</pubDate>
      <description>${escapeXml(p.description)}</description>
    </item>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${escapeXml(opts.title)}</title>
    <link>${escapeXml(opts.link)}</link>
    <description>${escapeXml(opts.description ?? opts.title)}</description>
    <language>pt-BR</language>
${items}
  </channel>
</rss>
`;
}

export const mainFeed = () =>
  buildFeed({
    title: "letsGo",
    link: siteUrl("/"),
    description: "Viagem barata e milhas, com curadoria humana.",
    posts: getPosts(),
  });

export const cityFeed = (city: string) =>
  buildFeed({
    title: `letsGo: saindo de ${getCity(city)?.name ?? city}`,
    link: siteUrl("/blog/"),
    posts: getPosts({ city }),
  });

export const feedResponse = (xml: string) =>
  new Response(xml, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
  });
