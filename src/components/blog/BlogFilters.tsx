"use client";

import { useMemo, useState } from "react";
import { Button } from "../Button";
import { Chip } from "../Chip";
import { PostCard } from "../PostCard";
import { Search } from "../Search";
import {
  filterPosts,
  type PostFilters,
  type PostSummary,
} from "@/lib/filter-posts";
import { FORMATS, FORMAT_SLUGS, type PillarSlug } from "@/lib/taxonomy";
import type { Promo } from "@/lib/promos";

type Pillar = { slug: PillarSlug; name: string };

const INITIAL: PostFilters = {
  pillar: "todos",
  format: "todos",
  q: "",
  sort: "recent",
};

export function BlogFilters({
  posts,
  pillars,
  featured,
  promos = [],
}: {
  posts: PostSummary[];
  pillars: Pillar[];
  featured?: PostSummary;
  promos?: Promo[];
}) {
  const [f, setF] = useState<PostFilters>(INITIAL);
  const set = (patch: Partial<PostFilters>) =>
    setF((s) => ({ ...s, ...patch }));
  const names = useMemo(
    () => Object.fromEntries(pillars.map((p) => [p.slug, p.name])),
    [pillars],
  );
  const list = filterPosts(posts, f);
  const pristine =
    f.pillar === "todos" && f.format === "todos" && f.q.trim() === "";
  const showFeatured = pristine && featured !== undefined;
  const grid = showFeatured
    ? list.filter((p) => p.slug !== featured.slug)
    : list;
  const count = `${list.length} ${list.length === 1 ? "texto" : "textos"}`;

  return (
    <>
      <header className="mx-auto flex max-w-[1320px] flex-col gap-8 px-[clamp(16px,3vw,40px)] pb-10 pt-[clamp(48px,7vw,104px)]">
        <p className="mono rise text-xs uppercase text-muted">
          O blog · {posts.length}{" "}
          {posts.length === 1 ? "texto publicado" : "textos publicados"}
        </p>
        <div className="flex flex-wrap items-end justify-between gap-8">
          <h1
            className="serif rise max-w-[12ch] text-[clamp(56px,8vw,120px)] leading-[0.9] tracking-[-0.035em]"
            style={{ animationDelay: "80ms" }}
          >
            Guias, relatos e <em className="text-accent">contas abertas</em>.
          </h1>
          <div
            className="rise flex min-w-[260px] flex-[0_1_420px] flex-col gap-2"
            style={{ animationDelay: "160ms" }}
          >
            <label htmlFor="blog-q" className="text-sm font-semibold">
              Buscar no blog
            </label>
            <input
              id="blog-q"
              type="search"
              placeholder="Smiles, Jericoacoara, feriado…"
              value={f.q}
              onChange={(e) => set({ q: e.target.value })}
              className="h-14 rounded-full border border-ink/10 bg-white px-5 text-base text-ink outline-none focus-visible:ring-2 focus-visible:ring-sea"
            />
            <Search query={f.q} promos={promos} />
          </div>
        </div>
        <div
          role="group"
          aria-label="Filtrar por pilar"
          className="rise flex flex-wrap gap-2"
          style={{ animationDelay: "220ms" }}
        >
          <Chip
            pressed={f.pillar === "todos"}
            onClick={() => set({ pillar: "todos" })}
          >
            Todos
          </Chip>
          {pillars.map((p) => (
            <Chip
              key={p.slug}
              pressed={f.pillar === p.slug}
              onClick={() => set({ pillar: p.slug })}
            >
              {p.name}
            </Chip>
          ))}
        </div>
      </header>

      {showFeatured && (
        <section className="mx-auto max-w-[1320px] px-[clamp(16px,3vw,40px)] pb-14">
          <PostCard
            post={featured}
            pillarName={names[featured.pillar] ?? featured.pillar}
            feature
          />
        </section>
      )}

      <section className="mx-auto max-w-[1320px] px-[clamp(16px,3vw,40px)] pb-[clamp(72px,9vw,120px)]">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-t border-ink/15 py-5">
          <div
            role="group"
            aria-label="Filtrar por formato"
            className="flex flex-wrap gap-1.5"
          >
            <Chip
              pressed={f.format === "todos"}
              onClick={() => set({ format: "todos" })}
            >
              Todos
            </Chip>
            {FORMAT_SLUGS.map((slug) => (
              <Chip
                key={slug}
                pressed={f.format === slug}
                onClick={() => set({ format: slug })}
              >
                {FORMATS[slug]}
              </Chip>
            ))}
          </div>
          <div className="flex items-center gap-3 text-sm text-muted">
            <span role="status">{count}</span>
            <div role="group" aria-label="Ordenar" className="flex gap-1.5">
              <Chip
                pressed={f.sort === "recent"}
                onClick={() => set({ sort: "recent" })}
              >
                Recentes
              </Chip>
              <Chip
                pressed={f.sort === "read"}
                onClick={() => set({ sort: "read" })}
              >
                Leitura rápida
              </Chip>
            </div>
          </div>
        </div>

        {list.length === 0 ? (
          <div className="flex flex-col items-center gap-4 rounded-[32px] bg-sand px-6 py-20 text-center">
            <p className="serif text-[clamp(32px,4vw,44px)] leading-none">
              Nada por aqui com esses filtros
            </p>
            <p className="max-w-[40ch] text-base text-muted">
              Limpe a busca ou escolha outro pilar: a gente escreve o que os
              leitores perguntam.
            </p>
            <Button onClick={() => setF(INITIAL)}>Limpar filtros</Button>
          </div>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-x-5 gap-y-10">
            {grid.map((p) => (
              <PostCard
                key={p.slug}
                post={p}
                pillarName={names[p.pillar] ?? p.pillar}
              />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
