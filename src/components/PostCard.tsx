import Link from "next/link";
import type { PostSummary } from "@/lib/filter-posts";
import { formatName } from "@/lib/taxonomy";
import { Picture } from "./Picture";
import { postCover } from "@/lib/illustrations";
import { SaveButton } from "./SaveButton";

export function PostCard({
  post,
  pillarName,
  feature = false,
}: {
  post: PostSummary;
  pillarName: string;
  feature?: boolean;
}) {
  const format = formatName(post.format);
  if (feature) {
    return (
      <article className="card relative flex flex-wrap overflow-hidden rounded-[32px] bg-ink text-paper">
        <div className="relative flex min-h-[320px] flex-[1_1_560px] flex-col">
          <Picture
            src={postCover(post.slug)?.src}
            alt=""
            label={`Foto · ${post.title}`}
            decorative
            ratio="4/3"
            className="min-h-[320px] flex-1 !rounded-none"
          />
          <SaveButton kind="post" slug={post.slug} title={post.title} corner />
        </div>
        <div className="flex flex-[1_1_400px] flex-col justify-between gap-8 p-[clamp(28px,4vw,56px)]">
          <p className="mono text-xs uppercase text-paper/70">
            Em destaque · {format} · {post.readingMinutes} min
          </p>
          <div>
            <h2 className="serif text-[clamp(36px,4.4vw,68px)] leading-[0.98]">
              <Link
                href={post.url}
                className="text-paper after:absolute after:inset-0 after:content-[''] hover:text-paper"
              >
                {post.title}
              </Link>
            </h2>
            <p className="mt-4 max-w-[44ch] text-[17px] leading-relaxed text-paper/80">
              {post.description}
            </p>
          </div>
          <span
            aria-hidden="true"
            className="flex items-center gap-3 text-[15px] font-semibold"
          >
            Ler o guia
            <span className="flex size-10 items-center justify-center rounded-full bg-accent text-ink">
              →
            </span>
          </span>
        </div>
      </article>
    );
  }
  return (
    <article className="card relative flex flex-col gap-3.5 text-ink">
      <div className="relative">
        <Picture
          src={postCover(post.slug)?.src}
          alt=""
          label={`Foto · ${post.title}`}
          decorative
          ratio="4/3"
        />
        <span className="mono absolute left-3.5 top-3.5 rounded-full bg-paper px-3 py-1.5 text-[11px] uppercase">
          {format}
        </span>
        <SaveButton kind="post" slug={post.slug} title={post.title} corner />
      </div>
      <p className="mono text-xs uppercase text-muted">
        {pillarName} · {post.readingMinutes} min
      </p>
      <h3 className="serif text-[30px] leading-[1.02]">
        <Link
          href={post.url}
          className="after:absolute after:inset-0 after:content-['']"
        >
          {post.title}
        </Link>
      </h3>
      <p className="text-[15px] leading-relaxed text-muted">
        {post.description}
      </p>
    </article>
  );
}
