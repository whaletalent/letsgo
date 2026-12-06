import Link from "next/link";
import type { PostSummary } from "@/lib/filter-posts";
import { formatName } from "@/lib/taxonomy";
import { Placeholder } from "./Placeholder";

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
      <Link
        href={post.url}
        className="card flex flex-wrap overflow-hidden rounded-[32px] bg-ink text-paper hover:text-paper"
      >
        <Placeholder
          label={`Foto · ${post.title}`}
          decorative
          ratio="4/3"
          className="min-h-[320px] flex-[1_1_560px] !rounded-none"
        />
        <div className="flex flex-[1_1_400px] flex-col justify-between gap-8 p-[clamp(28px,4vw,56px)]">
          <p className="mono text-xs uppercase text-paper/70">
            Em destaque · {format} · {post.readingMinutes} min
          </p>
          <div>
            <h2 className="serif text-[clamp(36px,4.4vw,68px)] leading-[0.98]">
              {post.title}
            </h2>
            <p className="mt-4 max-w-[44ch] text-[17px] leading-relaxed text-paper/80">
              {post.description}
            </p>
          </div>
          <span className="flex items-center gap-3 text-[15px] font-semibold">
            Ler o guia
            <span
              aria-hidden="true"
              className="flex size-10 items-center justify-center rounded-full bg-accent text-ink"
            >
              →
            </span>
          </span>
        </div>
      </Link>
    );
  }
  return (
    <Link href={post.url} className="card flex flex-col gap-3.5 text-ink">
      <div className="relative">
        <Placeholder label={`Foto · ${post.title}`} decorative ratio="4/3" />
        <span className="mono absolute left-3.5 top-3.5 rounded-full bg-paper px-3 py-1.5 text-[11px] uppercase">
          {format}
        </span>
      </div>
      <p className="mono text-xs uppercase text-muted">
        {pillarName} · {post.readingMinutes} min
      </p>
      <h3 className="serif text-[30px] leading-[1.02]">{post.title}</h3>
      <p className="text-[15px] leading-relaxed text-muted">
        {post.description}
      </p>
    </Link>
  );
}
