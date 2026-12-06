import type { Metadata } from "next";
import { Button } from "@/components/Button";
import { withBase } from "@/lib/format";

export const metadata: Metadata = {
  title: "Página não encontrada",
};

// Exported as `404.html`, which GitHub Pages serves for unknown paths.
export default function NotFound() {
  return (
    <main className="mx-auto flex max-w-[1320px] flex-col gap-7 px-[clamp(16px,3vw,40px)] pb-[clamp(72px,9vw,130px)] pt-[clamp(48px,7vw,104px)]">
      <p className="mono rise text-xs uppercase text-muted">Erro 404</p>
      <h1
        className="serif rise max-w-[14ch] text-[clamp(56px,8vw,120px)] leading-[0.9] tracking-[-0.035em]"
        style={{ animationDelay: "80ms" }}
      >
        Essa página <em className="text-accent">não existe</em>.
      </h1>
      <p
        className="rise max-w-[48ch] text-[clamp(17px,1.4vw,20px)] leading-normal text-muted"
        style={{ animationDelay: "160ms" }}
      >
        O endereço pode ter mudado ou ainda não foi publicado. Os textos estão
        todos no blog, e o feed RSS avisa quando sai um novo.
      </p>
      <div
        className="rise flex flex-wrap gap-3"
        style={{ animationDelay: "220ms" }}
      >
        <Button href="/blog/">Ir para o blog</Button>
        <a
          href={withBase("/rss.xml")}
          className="btn inline-flex h-11 items-center gap-2 rounded-full border border-ink/15 bg-paper px-5 text-sm font-semibold text-ink"
        >
          Assinar o feed RSS
        </a>
      </div>
    </main>
  );
}
