import type { Metadata } from "next";
import { postCover } from "@/lib/post-covers";
import { BlogFilters } from "@/components/blog/BlogFilters";
import type { PostSummary } from "@/lib/filter-posts";
import { getPillars, getPosts } from "@/lib/content";
import { withBase } from "@/lib/format";
import { buildDate, generatedDir, readPromos } from "@/lib/promos";

export const metadata: Metadata = {
  title: "Blog",
  description:
    "Guias, relatos e contas abertas sobre milhas, passagens e viagens baratas.",
};

export default function BlogPage() {
  const posts = getPosts();
  const summaries: PostSummary[] = posts.map((p) => ({
    slug: p.slug,
    title: p.title,
    description: p.description,
    pillar: p.pillar,
    format: p.format,
    date: p.date,
    readingMinutes: p.readingMinutes,
    url: p.url,
    cover: postCover(p.slug, p.coverAlt)?.src,
  }));
  const featured = summaries.find(
    (s) => posts.find((p) => p.slug === s.slug)?.type === "guia",
  );
  const pillars = getPillars().map(({ slug, name }) => ({ slug, name }));
  // The current promo cards, so the search box finds them too.
  const promos = readPromos(generatedDir(), buildDate())?.promos ?? [];

  return (
    <main>
      <BlogFilters
        posts={summaries}
        pillars={pillars}
        featured={featured}
        promos={promos}
      />
      <section className="bg-mint py-[clamp(64px,8vw,112px)]">
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-8 px-[clamp(16px,3vw,40px)]">
          <div className="max-w-[640px]">
            <p className="mono mb-4 text-xs uppercase text-muted">
              RSS · sem cadastro
            </p>
            <h2 className="serif text-[clamp(40px,5vw,72px)] leading-[0.95]">
              Um feed por cidade,{" "}
              <em className="text-muted">sem e-mail nenhum</em>.
            </h2>
          </div>
          <a
            href={withBase("/rss.xml")}
            className="btn inline-flex h-14 items-center rounded-full bg-ink px-6 text-[15px] font-semibold text-paper hover:text-paper"
          >
            Assinar o feed geral
          </a>
        </div>
      </section>
    </main>
  );
}
