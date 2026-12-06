import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { WRAP } from "@/components/home/SectionHead";
import { Glossary } from "@/components/pilar/Glossary";
import { LevelTabs, type TrailPost } from "@/components/pilar/LevelTabs";
import { getPillars, getPosts } from "@/lib/content";
import { getGlossary, getPrograms } from "@/lib/data";
import { formatDate } from "@/lib/format";
import { siteUrl } from "@/lib/site";
import { PILLAR_SLUGS, PILLARS, type PillarSlug } from "@/lib/taxonomy";

export const dynamicParams = false;

export const generateStaticParams = () =>
  PILLAR_SLUGS.map((pilar) => ({ pilar }));

const isPillar = (s: string): s is PillarSlug => s in PILLARS;

type Props = { params: Promise<{ pilar: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { pilar } = await params;
  if (!isPillar(pilar)) return {};
  return {
    title: PILLARS[pilar],
    description: `Textos, contas abertas e guias de ${PILLARS[pilar].toLowerCase()} no letsGo, em ordem de leitura.`,
    alternates: { canonical: siteUrl(`/temas/${pilar}/`) },
  };
}

const LOSSES = [
  [
    "Comprar milhas sem promoção",
    "Fora de campanha, o milheiro comprado custa mais do que ele vale no resgate.",
  ],
  [
    "Deixar pontos vencerem",
    "Cada programa tem uma validade. Confira a do seu antes de acumular.",
  ],
  [
    "Pagar anuidade só pelos pontos",
    "Se o gasto mensal é baixo, a anuidade come mais do que os pontos rendem.",
  ],
] as const;

const KIND = { aerea: "Aérea", banco: "Banco", hotel: "Hotel" } as const;

export default async function PilarPage({ params }: Props) {
  const { pilar } = await params;
  if (!isPillar(pilar)) notFound();

  const name = PILLARS[pilar];
  const posts: TrailPost[] = getPosts({ pillar: pilar }).map((p) => ({
    slug: p.slug,
    title: p.title,
    description: p.description,
    pillar: p.pillar,
    format: p.format,
    date: p.date,
    readingMinutes: p.readingMinutes,
    url: p.url,
    level: p.level,
  }));
  const pillars = getPillars();
  const isMilhas = pilar === "milhas";
  const programs = isMilhas ? getPrograms() : [];

  return (
    <main>
      <header
        className={`${WRAP} flex flex-col gap-6 pt-[clamp(48px,7vw,104px)] pb-12`}
      >
        <p className="mono rise text-xs text-muted uppercase">
          Tema {String(PILLAR_SLUGS.indexOf(pilar) + 1).padStart(2, "0")} /{" "}
          {String(PILLAR_SLUGS.length).padStart(2, "0")}
        </p>
        <h1 className="serif rise max-w-[16ch] text-[clamp(56px,8vw,124px)] leading-[0.9] [animation-delay:80ms]">
          {name}
        </h1>
        <p className="rise mono text-[13px] text-muted [animation-delay:160ms]">
          {posts.length} {posts.length === 1 ? "texto" : "textos"} no tema
          {isMilhas ? ` · ${programs.length} programas comparados` : ""}
        </p>
      </header>

      <div className={WRAP}>
        <nav aria-label="Temas" className="flex flex-wrap gap-2 pb-12">
          {pillars.map((p) => (
            <Link
              key={p.slug}
              href={`/temas/${p.slug}/`}
              aria-current={p.slug === pilar ? "page" : undefined}
              className={`chip inline-flex h-10 items-center rounded-full border px-4 text-sm font-medium ${
                p.slug === pilar
                  ? "border-ink bg-ink text-paper hover:text-paper"
                  : "border-ink/15"
              }`}
            >
              {p.name}
            </Link>
          ))}
        </nav>
      </div>

      <section
        aria-labelledby="trilha"
        className={`${WRAP} pb-[clamp(72px,9vw,140px)]`}
      >
        <h2
          id="trilha"
          className="serif mb-8 text-[clamp(36px,4.4vw,64px)] leading-[0.95]"
        >
          A trilha. <em className="text-sea">Marque o que já leu.</em>
        </h2>
        {posts.length === 0 ? (
          <p className="rounded-[28px] bg-sand p-8 text-[17px]">
            Ainda não há textos neste tema. Eles aparecem aqui assim que forem
            publicados; o{" "}
            <Link href="/blog/" className="lnk font-semibold">
              <span className="u">blog</span>
            </Link>{" "}
            mostra o que já saiu.
          </p>
        ) : (
          <LevelTabs posts={posts} pillarName={name} />
        )}
      </section>

      {isMilhas ? (
        <>
          <section
            aria-labelledby="programas"
            className="bg-mint py-[clamp(72px,9vw,140px)]"
          >
            <div className={WRAP}>
              <h2
                id="programas"
                className="serif mb-10 text-[clamp(36px,4.4vw,64px)] leading-[0.95]"
              >
                {programs.length} programas,{" "}
                <em className="text-sea">um para cada perfil</em>.
              </h2>
              <ul className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-4">
                {programs.map((p) => (
                  <li
                    key={p.slug}
                    className="flex flex-col gap-3 rounded-[28px] bg-white p-6"
                  >
                    <p className="mono text-xs text-muted uppercase">
                      {KIND[p.kind]}
                    </p>
                    <h3 className="text-[22px] font-semibold">{p.name}</h3>
                    <p className="text-[15px] leading-relaxed text-muted">
                      {p.bestFor}
                    </p>
                    <p className="mono mt-auto text-xs text-muted">
                      <a href={p.source} className="lnk" rel="noopener">
                        <span className="u">Fonte</span>
                      </a>{" "}
                      · consultada em {formatDate(p.checkedAt)}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className={`${WRAP} py-[clamp(72px,9vw,140px)]`}>
            <h2 className="serif mb-10 text-[clamp(36px,4.4vw,64px)] leading-[0.95]">
              Três jeitos de <em className="text-sea">perder milhas</em>.
            </h2>
            <ol className="grid gap-6 md:grid-cols-3">
              {LOSSES.map(([title, text], i) => (
                <li
                  key={title}
                  className="flex flex-col gap-3 border-t border-ink/15 pt-5"
                >
                  <span className="serif text-5xl">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <h3 className="text-[19px] font-semibold">{title}</h3>
                  <p className="text-[15px] leading-relaxed text-muted">
                    {text}
                  </p>
                </li>
              ))}
            </ol>
          </section>

          <section
            aria-label="Glossário"
            className={`${WRAP} pb-[clamp(72px,9vw,140px)]`}
          >
            <h2 className="serif mb-10 text-[clamp(36px,4.4vw,64px)] leading-[0.95]">
              As palavras que <em className="text-sea">confundem</em>.
            </h2>
            <Glossary terms={getGlossary()} />
          </section>
        </>
      ) : null}
    </main>
  );
}
