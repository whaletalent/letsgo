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

export function headingId(text: string): string {
  return slugify(text);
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

const h2 = ({ children }: ComponentProps<"h2">) => (
  <h2
    id={headingId(textOf(children))}
    className="serif mb-[18px] mt-16 scroll-mt-28 text-[44px] leading-none text-ink first:mt-0"
  >
    {children}
  </h2>
);

const h3 = ({ children }: ComponentProps<"h3">) => (
  <h3
    id={headingId(textOf(children))}
    className="serif mb-3 mt-10 scroll-mt-28 text-[30px] leading-[1.05] text-ink"
  >
    {children}
  </h3>
);

export const mdxComponents = {
  // The page title is the only h1, so an authored `#` renders as an h2.
  h1: h2,
  h2,
  h3,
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
  a: (props: ComponentProps<"a">) => (
    <a className="font-semibold text-sea underline" {...props} />
  ),
  Callout,
  Figure,
};
