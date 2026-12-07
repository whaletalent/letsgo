import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MDXContent } from "@/components/mdx/MDXContent";
import { Summary, tocItems } from "@/components/mdx/components";
import { Picture } from "@/components/Picture";
import { postCover } from "@/lib/post-covers";
import { PostCard } from "@/components/PostCard";
import { ProcessCard } from "@/components/post/ProcessCard";
import { ReadingProgress } from "@/components/post/ReadingProgress";
import { Sources } from "@/components/post/Sources";
import { Toc } from "@/components/post/Toc";
import { getPost, getPosts } from "@/lib/content";
import { formatDate } from "@/lib/format";
import { siteUrl } from "@/lib/site";
import { formatName, pillarName as nameOfPillar } from "@/lib/taxonomy";

export const dynamicParams = false;

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return getPosts().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) return {};
  const url = siteUrl(post.url);
  return {
    title: post.title,
    description: post.description,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      locale: "pt_BR",
      siteName: "letsGo",
      title: post.title,
      description: post.description,
      url,
      publishedTime: post.date,
      modifiedTime: post.updated ?? post.date,
    },
  };
}

export default async function PostPage({ params }: Props) {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) notFound();

  const pillarName = nameOfPillar(post.pillar);
  const format = formatName(post.format);
  const toc = tocItems(post.toc);
  const related = getPosts()
    .filter((p) => p.slug !== post.slug)
    .slice(0, 3);
  const author = "author" in post ? post.author : "Agentes do letsGo";
  const shown = post.updated ?? post.date;
  const cover = postCover(post.slug, post.coverAlt);

  return (
    <main>
      <ReadingProgress />
      <header className="mx-auto flex max-w-[1100px] flex-col gap-7 px-[clamp(16px,3vw,40px)] pb-10 pt-[clamp(40px,6vw,88px)]">
        <nav
          aria-label="Você está em"
          className="mono rise flex flex-wrap gap-2 text-xs uppercase text-muted"
        >
          <Link href="/blog/">Blog</Link>
          <span aria-hidden="true">/</span>
          <span>{pillarName}</span>
          <span aria-hidden="true">/</span>
          <span>{format}</span>
        </nav>
        <div className="rise flex flex-wrap gap-2 [animation-delay:60ms]">
          <span className="rounded-full bg-sand px-3 py-2 text-xs font-semibold">
            {pillarName}
          </span>
          <span className="rounded-full bg-sand px-3 py-2 text-xs font-semibold">
            {format}
          </span>
        </div>
        <h1
          data-pagefind-meta="title"
          className="serif rise text-[clamp(44px,6.4vw,96px)] leading-[0.94] [animation-delay:120ms]"
        >
          {post.title}
        </h1>
        <p className="rise max-w-[52ch] text-[clamp(18px,1.6vw,22px)] leading-normal text-muted [animation-delay:180ms]">
          {post.description}
        </p>
        <div className="rise flex flex-wrap items-center gap-3.5 border-t border-ink/15 pt-6 [animation-delay:240ms]">
          <Picture
            src={"author" in post ? undefined : "/marca/agentes.svg"}
            alt=""
            label={`Foto · ${author}`}
            decorative
            ratio="1/1"
            round
            className="size-12"
          />
          <div>
            <div className="text-[15px] font-semibold">Por {author}</div>
            <div className="mono mt-0.5 text-xs text-muted">
              {post.updated ? "Atualizado em" : "Publicado em"}{" "}
              {formatDate(shown)} · {post.readingMinutes} min de leitura
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1320px] px-[clamp(16px,3vw,40px)]">
        <Picture
          src={cover?.src}
          alt={cover?.alt || post.title}
          label={`Foto · ${post.title}`}
          eager
          ratio="21/9"
          className="rise !rounded-[32px] [animation-delay:280ms]"
        />
      </div>

      {post.summary && (
        <div className="mx-auto max-w-[1100px] px-[clamp(16px,3vw,40px)] pt-12">
          <Summary items={post.summary} />
        </div>
      )}

      <div className="mx-auto flex max-w-[1100px] flex-wrap items-start gap-14 px-[clamp(16px,3vw,40px)] py-[clamp(48px,6vw,80px)]">
        {toc.length > 0 && (
          <aside className="desk sticky top-28 flex-[0_0_220px]">
            <p className="mono mb-3.5 text-xs uppercase text-muted">
              Neste texto
            </p>
            <Toc items={toc} />
          </aside>
        )}
        <article
          data-pagefind-body
          className="min-w-0 max-w-[720px] flex-[1_1_560px] text-[19px] leading-[1.7] text-[#22302E]"
        >
          <MDXContent code={post.body} />
          {post.process && <ProcessCard process={post.process} />}
          <Sources sources={post.sources} />
        </article>
      </div>

      {related.length > 0 && (
        <section className="mx-auto max-w-[1320px] px-[clamp(16px,3vw,40px)] pb-[clamp(64px,8vw,112px)]">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <h2 className="serif text-[clamp(40px,4.4vw,64px)] leading-none">
              Leia depois
            </h2>
            <Link href="/blog/" className="py-2.5 text-base font-semibold">
              Todos os textos →
            </Link>
          </div>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-x-5 gap-y-8">
            {related.map((p) => (
              <PostCard
                key={p.slug}
                post={{ ...p, cover: postCover(p.slug, p.coverAlt)?.src }}
                pillarName={nameOfPillar(p.pillar)}
              />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
