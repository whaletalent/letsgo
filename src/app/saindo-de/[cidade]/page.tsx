import type { Metadata } from "next";
import { postCover } from "@/lib/post-covers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CityImage } from "@/components/CityImage";
import { CopyFeed } from "@/components/city/CopyFeed";
import { RoutesTable } from "@/components/city/RoutesTable";
import { WRAP } from "@/components/home/SectionHead";
import { PostCard } from "@/components/PostCard";
import { getPosts } from "@/lib/content";
import { getCities, getCity, getDestinations } from "@/lib/data";
import { siteUrl } from "@/lib/site";
import { pillarName } from "@/lib/taxonomy";
import { getRoutes } from "@/lib/routes";

export const dynamicParams = false;

type Props = { params: Promise<{ cidade: string }> };

export function generateStaticParams() {
  return getCities().map((c) => ({ cidade: c.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const city = getCity((await params).cidade);
  if (!city) return {};
  const title = `Passagens baratas saindo de ${city.name}`;
  return {
    title,
    description: `Passagens baratas, milhas e notícias aprovadas para quem sai de ${city.name}.`,
    alternates: { canonical: siteUrl(`/saindo-de/${city.slug}/`) },
  };
}

const eyebrow = "mono mb-4 text-xs uppercase text-muted";
const h2 = "serif text-[clamp(44px,5.6vw,84px)] leading-[0.95]";

export default async function CityPage({ params }: Props) {
  const city = getCity((await params).cidade);
  if (!city) notFound();
  const routes = getRoutes(city.iata);
  const destinationNames = Object.fromEntries(
    getDestinations().flatMap((d) => (d.iata ? [[d.iata, d.name]] : [])),
  );
  const posts = getPosts({ city: city.slug });
  const others = getCities().filter((c) => c.slug !== city.slug);

  return (
    <main>
      <header className={`${WRAP} relative pt-[clamp(40px,6vw,88px)] pb-6`}>
        <div
          aria-hidden="true"
          className="serif rise text-[clamp(160px,30vw,440px)] leading-[0.78] tracking-[-0.05em] text-mint select-none"
        >
          {city.iata}
        </div>
        <div className="relative mt-[clamp(-120px,-8vw,-40px)] max-w-[760px]">
          <h1 className="serif rise text-[clamp(52px,7vw,108px)] leading-[0.92] tracking-[-0.035em] [animation-delay:140ms]">
            Passagens baratas saindo de{" "}
            <em className="text-accent">{city.name}</em>.
          </h1>
        </div>
      </header>

      <div className={`${WRAP} rise [animation-delay:220ms]`}>
        <CityImage
          slug={city.slug}
          name={city.name}
          ratio="21/9"
          eager
          className="!rounded-[28px]"
        />
      </div>

      <section className={`${WRAP} py-[clamp(56px,7vw,96px)]`}>
        <p className={eyebrow}>Rotas · preço ida e volta</p>
        <h2 className={`${h2} mb-8`}>
          Quanto custa <em className="text-sea">voar daqui</em>.
        </h2>
        <RoutesTable
          originIata={city.iata}
          routes={routes}
          names={destinationNames}
          today={new Date().toISOString().slice(0, 10)}
        />
      </section>

      <section
        id="rss"
        className="scroll-mt-28 bg-mint py-[clamp(64px,8vw,112px)]"
      >
        <div className={WRAP}>
          <p className={eyebrow}>RSS · sem cadastro</p>
          <h2 className="serif mb-8 text-[clamp(40px,5vw,72px)] leading-[0.95]">
            O feed de <em className="text-sea">{city.name}</em>.
          </h2>
          <p className="mb-6 max-w-[56ch] text-[17px] leading-relaxed text-muted">
            Cole este endereço no seu leitor de feeds para receber só o que vale
            para quem sai de {city.name}.
          </p>
          <CopyFeed url={siteUrl(`/rss/${city.slug}.xml`)} />
        </div>
      </section>

      <section className={`${WRAP} py-[clamp(72px,9vw,130px)]`}>
        <p className={eyebrow}>Para quem sai de {city.name}</p>
        <h2 className={`${h2} mb-10`}>
          Leituras <em className="text-sea">da sua cidade</em>.
        </h2>
        {posts.length === 0 ? (
          <p className="text-[17px] text-muted">
            Nenhum texto para {city.name} ainda.
          </p>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-x-6 gap-y-12">
            {posts.map((p) => (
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
        )}
      </section>

      <section className={`${WRAP} pb-[clamp(72px,9vw,130px)]`}>
        <p className={eyebrow}>Outras cidades</p>
        <div className="flex flex-wrap gap-2">
          {others.map((c) => (
            <Link
              key={c.slug}
              href={`/saindo-de/${c.slug}/`}
              className="chip flex h-10 items-center rounded-full border border-ink/15 px-4 text-sm font-medium"
            >
              {c.name}
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
