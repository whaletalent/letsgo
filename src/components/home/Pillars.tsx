import Link from "next/link";
import { SectionHead, WRAP } from "./SectionHead";

export function Pillars({
  pillars,
}: {
  pillars: { slug: string; name: string; count: number }[];
}) {
  return (
    <section id="pilares" className={`${WRAP} py-[clamp(72px,9vw,140px)]`}>
      <SectionHead
        eyebrow={`${pillars.length} pilares, do zero ao avançado`}
        title={
          <>
            Tudo o que pesa no <em className="text-sea">preço da viagem</em>.
          </>
        }
      />
      <ol className="border-t border-ink/15">
        {pillars.map((p, i) => {
          const row = (
            <>
              <span className="mono w-7 text-[13px] text-muted">
                {String(i + 1).padStart(2, "0")}
              </span>
              <span className="serif flex-1 text-[clamp(30px,4vw,56px)] leading-none">
                {p.name}
              </span>
              <span className="mono hidden text-[13px] text-muted sm:block">
                {p.count > 0 ? `${p.count} no blog` : "em breve"}
              </span>
              <span
                aria-hidden="true"
                className="flex size-12 flex-none items-center justify-center rounded-full bg-sand"
              >
                →
              </span>
            </>
          );
          const cls =
            "flex items-center gap-[clamp(16px,3vw,40px)] border-b border-ink/15 py-[clamp(18px,2.2vw,28px)]";
          return (
            <li key={p.slug}>
              {p.count > 0 ? (
                <Link href="/blog/" className={`${cls} card`}>
                  {row}
                </Link>
              ) : (
                <div className={`${cls} opacity-60`}>{row}</div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
