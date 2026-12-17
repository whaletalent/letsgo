import { BudgetExplorer } from "@/components/home/BudgetExplorer";
import { postCover } from "@/lib/post-covers";
import { CompensaCard } from "@/components/home/CompensaCard";
import { Hero } from "@/components/home/Hero";
import { HolidaysRail } from "@/components/home/HolidaysRail";
import { Pillars } from "@/components/home/Pillars";
import { PromoRail } from "@/components/home/PromoRail";
import { SAMPLE_PROMOS } from "@/lib/promo-sample";
import { buildDate, generatedDir, readPromos } from "@/lib/promos";
import { Pipeline } from "@/components/home/Pipeline";
import { RssBlock } from "@/components/home/RssBlock";
import { SectionHead, WRAP } from "@/components/home/SectionHead";
import { PostCard } from "@/components/PostCard";
import { getPillars, getPosts } from "@/lib/content";
import { getDestinations } from "@/lib/data";
import { pillarName } from "@/lib/taxonomy";
import Link from "next/link";

export default function Home() {
  const destinations = [...getDestinations()];
  const pillars = getPillars();
  const latest = getPosts().slice(0, 3);
  // Lisboa first (the hero opens on it), then the other destinations.
  const heroDestinations = [
    ...destinations.filter((d) => d.slug === "lisboa"),
    ...destinations.filter((d) => d.slug !== "lisboa"),
  ].map((d) => ({
    slug: d.slug,
    name: d.name,
    iata: d.iata,
    milesFrom: d.milesFrom,
    verified: d.verified,
    checkedAt: d.checkedAt,
  }));
  const data = readPromos(generatedDir(), buildDate());
  const rail =
    data ??
    (process.env.NODE_ENV === "development"
      ? { promos: SAMPLE_PROMOS, updatedAt: "2026-12-07" }
      : null);

  return (
    <main>
      <Hero destinations={heroDestinations} />
      {rail ? (
        <PromoRail promos={rail.promos} checkedAt={rail.updatedAt} />
      ) : null}
      <CompensaCard />
      <BudgetExplorer destinations={destinations} />
      <Pillars pillars={pillars} />
      {latest.length > 0 ? (
        <section id="blog" className={`${WRAP} pb-[clamp(72px,9vw,140px)]`}>
          <SectionHead
            eyebrow="Do blog"
            title={
              <>
                Guias com <em className="text-sea">a conta aberta</em>.
              </>
            }
            aside={
              <Link href="/blog/" className="lnk text-base font-medium">
                <span className="u">Ver todos os textos</span> →
              </Link>
            }
          />
          <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-x-5 gap-y-8">
            {latest.map((p) => (
              <PostCard
                key={p.slug}
                pillarName={pillarName(p.pillar)}
                post={{
                  slug: p.slug,
                  title: p.title,
                  description: p.description,
                  pillar: p.pillar,
                  format: p.format,
                  date: p.date,
                  readingMinutes: p.readingMinutes,
                  url: p.url,
                  cover: postCover(p.slug, p.coverAlt)?.src,
                }}
              />
            ))}
          </div>
        </section>
      ) : null}
      <Pipeline />
      <HolidaysRail />
      <RssBlock />
    </main>
  );
}
