import type { MetadataRoute } from "next";
import { getPosts } from "@/lib/content";
import { getCities } from "@/lib/data";
import { siteUrl } from "@/lib/site";
import { PILLARS } from "@/lib/taxonomy";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: siteUrl("/") },
    { url: siteUrl("/blog/") },
    { url: siteUrl("/ferramentas/") },
    { url: siteUrl("/destinos/") },
    { url: siteUrl("/bastidores/") },
    { url: siteUrl("/sobre/") },
    ...Object.keys(PILLARS).map((slug) => ({
      url: siteUrl(`/temas/${slug}/`),
    })),
    ...getCities().map((c) => ({ url: siteUrl(`/saindo-de/${c.slug}/`) })),
    ...getPosts().map((p) => ({
      url: siteUrl(p.url),
      lastModified: p.updated ?? p.date,
    })),
  ];
}
