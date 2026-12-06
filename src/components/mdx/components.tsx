import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { slugify } from "@/lib/format";
import { Placeholder } from "../Placeholder";

// Plain text of a heading, so ids and the TOC both come from `slugify`.
export function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (node && typeof node === "object" && "props" in node) {
    return textOf((node.props as { children?: ReactNode }).children);
  }
  return "";
}

// Heading ids for one document: `slugify`, never empty, and repeated titles
// get -2, -3… suffixes. The MDX headings and the TOC each walk the document's
// headings in order with their own slugger, so both get the same ids.
export function headingSlugger(): (text: string) => string {
  const seen = new Set<string>();
  return (text) => {
    const base = slugify(text) || "secao";
    let id = base;
    for (let n = 2; seen.has(id); n++) id = `${base}-${n}`;
    seen.add(id);
    return id;
  };
}

export type TocEntry = { title: string; url: string; items: TocEntry[] };

// Top-level TOC items with the ids their headings render with. Every level is
// slugged (in document order) so nested repeats shift the ids as in the body.
export function tocItems(toc: TocEntry[]): { id: string; title: string }[] {
  const slug = headingSlugger();
  const top: { id: string; title: string }[] = [];
  const walk = (entries: TocEntry[], depth: number) => {
    for (const e of entries) {
      const id = slug(e.title);
      if (depth === 0) top.push({ id, title: e.title });
      walk(e.items, depth + 1);
    }
  };
  walk(toc, 0);
  return top;
}

export function Summary({
  items,
}: {
  items: { label: string; value: string }[];
}) {
  return (
    <section className="rounded-[28px] bg-ink p-[clamp(24px,3vw,36px)] text-paper">
      <h2 className="mono text-xs uppercase text-[#A9BBB7]">
        Resumo em 30 segundos
      </h2>
      <ul className="mt-6 grid list-none grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-6 p-0">
        {items.map((item, i) => (
          <li key={item.label}>
            <div
              className={`serif text-[44px] leading-none ${i === items.length - 1 ? "text-teal" : ""}`}
            >
              {item.value}
            </div>
            <div className="mt-1.5 text-sm text-[#CFDAD7]">{item.label}</div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Callout({ children }: { children: ReactNode }) {
  return (
    <aside className="my-8 rounded-[18px] border border-ink/15 px-[22px] py-5 text-[15px] leading-relaxed text-muted">
      {children}
    </aside>
  );
}

export function Figure({
  label,
  ratio = "16/10",
}: {
  label: string;
  ratio?: string;
}) {
  return (
    <figure className="my-8">
      <Placeholder label={label} ratio={ratio} className="!rounded-3xl" />
    </figure>
  );
}

const H2 =
  "serif mb-[18px] mt-16 scroll-mt-28 text-[44px] leading-none text-ink first:mt-0";
const H3 = "serif mb-3 mt-10 scroll-mt-28 text-[30px] leading-[1.05] text-ink";
const H4 = "mb-3 mt-8 scroll-mt-28 text-[22px] font-semibold text-ink";

const EXTERNAL = /^https?:\/\//i;

function MdxLink({ href = "", className, ...props }: ComponentProps<"a">) {
  const cls = `font-semibold text-sea underline ${className ?? ""}`.trim();
  // Site paths go through next/link so the export gets the base path.
  if (href.startsWith("/") && !href.startsWith("//")) {
    return <Link href={href} className={cls} {...props} />;
  }
  if (EXTERNAL.test(href)) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={cls}
        {...props}
      />
    );
  }
  return <a href={href} className={cls} {...props} />;
}

// Components for one MDX document. Built per render: the headings share a
// slugger so repeated titles get unique ids, matching `tocItems`.
export function createMdxComponents() {
  const slug = headingSlugger();
  const heading =
    (Tag: "h2" | "h3" | "h4" | "h5" | "h6", className: string) =>
    ({ children }: ComponentProps<"h2">) => (
      <Tag id={slug(textOf(children))} className={className}>
        {children}
      </Tag>
    );
  const h2 = heading("h2", H2);
  return {
    // The page title is the only h1, so an authored `#` renders as an h2.
    h1: h2,
    h2,
    h3: heading("h3", H3),
    // Deeper headings are in the TOC tree too, so they take a slug as well.
    h4: heading("h4", H4),
    h5: heading("h5", H4),
    h6: heading("h6", H4),
    p: (props: ComponentProps<"p">) => <p className="mb-5" {...props} />,
    ul: (props: ComponentProps<"ul">) => (
      <ul className="mb-5 list-disc space-y-2 pl-6" {...props} />
    ),
    ol: (props: ComponentProps<"ol">) => (
      <ol className="mb-5 list-decimal space-y-2 pl-6" {...props} />
    ),
    blockquote: (props: ComponentProps<"blockquote">) => (
      <blockquote
        className="mb-8 rounded-[18px] border border-ink/15 px-[22px] py-4 text-[15px] leading-relaxed text-muted [&_p]:mb-0"
        {...props}
      />
    ),
    a: MdxLink,
    Callout,
    Figure,
  };
}
