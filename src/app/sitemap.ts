import type { MetadataRoute } from "next";
import { getPosts } from "@/lib/content";
import { siteUrl } from "@/lib/site";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: siteUrl("/") },
    { url: siteUrl("/blog/") },
    { url: siteUrl("/sobre/") },
    ...getPosts().map((p) => ({
      url: siteUrl(p.url),
      lastModified: p.updated ?? p.date,
    })),
  ];
}
