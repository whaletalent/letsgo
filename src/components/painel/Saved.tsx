"use client";

import Link from "next/link";
import { usePanel } from "@/lib/panel-client";
import type { PanelState, SavedKind } from "@/lib/panel-store";

export type Catalogue = {
  posts: { slug: string; title: string; url: string }[];
  destinos: { slug: string; name: string }[];
  ferramentas: { slug: string; title: string; href: string }[];
};

export type ResolvedItem = {
  kind: SavedKind;
  slug: string;
  title: string;
  href: string;
};

// Saved slugs that no longer resolve are skipped silently.
export function resolveSaved(
  saved: PanelState["saved"],
  cat: Catalogue,
): ResolvedItem[] {
  return saved.flatMap((s): ResolvedItem[] => {
    if (s.kind === "post") {
      const p = cat.posts.find((x) => x.slug === s.slug);
      return p ? [{ ...s, title: p.title, href: p.url }] : [];
    }
    if (s.kind === "destino") {
      const d = cat.destinos.find((x) => x.slug === s.slug);
      return d ? [{ ...s, title: d.name, href: "/destinos/" }] : [];
    }
    const t = cat.ferramentas.find((x) => x.slug === s.slug);
    return t ? [{ ...s, title: t.title, href: t.href }] : [];
  });
}

const KIND_LABEL: Record<SavedKind, string> = {
  post: "Artigo",
  destino: "Destino",
  ferramenta: "Ferramenta",
};

export function Saved({ catalogue }: { catalogue: Catalogue }) {
  const { state, toggle } = usePanel();
  const items = resolveSaved(state.saved, catalogue);

  return (
    <section
      id="salvos"
      aria-labelledby="painel-salvos"
      className="rounded-[28px] bg-white p-[clamp(20px,3vw,32px)]"
    >
      <h2
        id="painel-salvos"
        className="mb-4 text-[22px] font-semibold tracking-[-0.02em]"
      >
        Salvos
      </h2>
      {items.length === 0 ? (
        <div className="flex flex-col items-start gap-4 rounded-[20px] bg-sand p-6">
          <p className="serif text-3xl">Nada salvo ainda</p>
          <p className="max-w-[48ch] text-[15px] text-muted">
            Use o botão Salvar nos artigos e nos destinos. O que você salvar
            aparece aqui.
          </p>
          <div className="flex flex-wrap gap-3 text-[15px] font-semibold">
            <Link href="/blog/" className="underline underline-offset-4">
              Ver o blog
            </Link>
            <Link href="/destinos/" className="underline underline-offset-4">
              Ver os destinos
            </Link>
          </div>
        </div>
      ) : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-4">
          {items.map((it) => (
            <li
              key={`${it.kind}:${it.slug}`}
              className="relative flex flex-col gap-2.5 rounded-[20px] bg-paper p-5"
            >
              <span className="mono text-[11px] text-muted uppercase">
                {KIND_LABEL[it.kind]}
              </span>
              <Link
                href={it.href}
                className="serif text-2xl leading-[1.05] after:absolute after:inset-0 after:content-['']"
              >
                {it.title}
              </Link>
              <button
                type="button"
                aria-label={`Remover dos salvos: ${it.title}`}
                onClick={() => toggle({ kind: it.kind, slug: it.slug })}
                className="btn relative z-10 mt-1 h-9 self-start rounded-full border border-ink/15 px-3.5 text-[13px] font-semibold"
              >
                Remover
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
