import type { Metadata } from "next";
import { Balances } from "@/components/painel/Balances";
import { EraseButton } from "@/components/painel/EraseButton";
import { Feeds } from "@/components/painel/Feeds";
import { Kpis } from "@/components/painel/Kpis";
import { Saved, type Catalogue } from "@/components/painel/Saved";
import { TOOLS } from "@/components/tools/tools";
import { Button } from "@/components/Button";
import { getPosts } from "@/lib/content";
import {
  getCities,
  getDestinations,
  getMilheiro,
  getPrograms,
} from "@/lib/data";
import { slugify } from "@/lib/format";
import { siteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Meu painel",
  description:
    "Seus saldos de milhas, feeds e itens salvos, guardados só no seu navegador.",
  alternates: { canonical: siteUrl("/painel/") },
  robots: { index: false },
};

const SECTIONS = [
  { href: "#milhas", label: "Minhas milhas" },
  { href: "#feeds", label: "Meus feeds" },
  { href: "#salvos", label: "Salvos" },
];

export default function PainelPage() {
  const programs = getPrograms().map((p) => ({
    slug: p.slug,
    name: p.name,
    ...getMilheiro(p.slug),
  }));
  const cities = getCities().map((c) => ({ slug: c.slug, name: c.name }));
  const catalogue: Catalogue = {
    posts: getPosts().map((p) => ({
      slug: p.slug,
      title: p.title,
      url: p.url,
    })),
    destinos: getDestinations().map((d) => ({ slug: d.slug, name: d.name })),
    // Only tools that are built (they have a link); in-page anchors live on
    // the tools page.
    ferramentas: TOOLS.flatMap((t) =>
      t.href === null
        ? []
        : [
            {
              slug: slugify(t.name),
              title: t.name,
              href: t.href.startsWith("#") ? `/ferramentas/${t.href}` : t.href,
            },
          ],
    ),
  };

  return (
    <div className="mx-auto flex max-w-[1320px] flex-wrap items-start gap-6 px-[clamp(16px,3vw,40px)] pt-[clamp(32px,4vw,56px)] pb-[clamp(72px,9vw,120px)]">
      <aside className="flex max-w-full min-w-0 flex-[1_1_240px] flex-col gap-5 rounded-[28px] bg-white p-5">
        <div>
          <p className="text-base font-semibold">Sem conta, sem senha</p>
          <p className="mono mt-0.5 text-xs text-muted">
            Salvo só no navegador
          </p>
        </div>
        <nav aria-label="Seções do painel" className="flex flex-col gap-1">
          {SECTIONS.map((s) => (
            <a
              key={s.href}
              href={s.href}
              className="chip flex h-12 items-center rounded-[14px] px-3.5 text-[15px] font-medium hover:bg-paper"
            >
              {s.label}
            </a>
          ))}
        </nav>
        <div className="flex flex-col gap-3 rounded-[18px] bg-mint p-4 text-sm leading-normal text-[#3C5652]">
          <span>
            <b className="text-ink">Fica só neste navegador.</b> Nada vai para a
            internet: o letsGo não tem servidor nem banco de dados, e este
            painel não envia nada a ninguém.
          </span>
          <EraseButton />
        </div>
      </aside>

      <main className="flex min-w-0 flex-[999_1_640px] flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-4 pt-2 pb-4">
          <h1 className="serif rise text-[clamp(48px,6vw,88px)] leading-[0.92] tracking-[-0.03em]">
            Meu painel.
          </h1>
          <Button href="/ferramentas/">Abrir ferramentas</Button>
        </div>
        <Kpis programs={programs} cities={cities} catalogue={catalogue} />
        <Balances programs={programs} />
        <Feeds cities={cities} />
        <Saved catalogue={catalogue} />
      </main>
    </div>
  );
}
