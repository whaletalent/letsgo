import type { Metadata } from "next";
import { SectionHead, WRAP } from "@/components/home/SectionHead";
import { FxCalculator } from "@/components/tools/FxCalculator";
import { ToolGrid } from "@/components/tools/ToolGrid";
import { TransferSimulator } from "@/components/tools/TransferSimulator";
import { getMilheiro, getPrograms, getPtax } from "@/lib/data";
import { siteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Ferramentas",
  description:
    "Calculadoras grátis e sem cadastro: transferência bonificada, câmbio e IOF, destinos por milhas.",
  alternates: { canonical: siteUrl("/ferramentas/") },
};

export default function FerramentasPage() {
  const programs = getPrograms()
    .filter((p) => p.kind === "aerea")
    .map((p) => ({ slug: p.slug, name: p.name, ...getMilheiro(p.slug) }));
  const ptax = getPtax();

  return (
    <main>
      <header
        className={`${WRAP} flex flex-col gap-8 pt-[clamp(48px,7vw,104px)] pb-12`}
      >
        <p className="mono rise text-xs text-muted uppercase">
          Ferramentas · grátis, sem cadastro
        </p>
        <h1 className="serif rise max-w-[14ch] text-[clamp(56px,8vw,124px)] leading-[0.9] [animation-delay:80ms]">
          Ferramentas que respondem: <em className="text-sea">compensa?</em>
        </h1>
      </header>
      <section className={`${WRAP} pb-[clamp(72px,9vw,120px)]`}>
        <ToolGrid />
      </section>
      <section id="simulador" className="bg-mint py-[clamp(72px,9vw,140px)]">
        <div className={WRAP}>
          <SectionHead
            eyebrow="Simulador"
            title={
              <>
                Transferência <em className="text-sea">bonificada</em>.
              </>
            }
            aside={
              <p className="max-w-[360px] text-[17px] text-muted">
                Quantas milhas seus pontos do cartão viram com o bônus da
                campanha.
              </p>
            }
          />
          <TransferSimulator programs={programs} />
          <ol className="mt-16 grid gap-6 md:grid-cols-3">
            <li className="text-[15px] leading-relaxed">
              <b>Pontos × milhas por ponto.</b> Cada cartão define quantas
              milhas um ponto vira.
            </li>
            <li className="text-[15px] leading-relaxed">
              <b>Mais o bônus.</b> Uma campanha de 80% transforma 10 mil milhas
              em 18 mil.
            </li>
            <li className="text-[15px] leading-relaxed">
              <b>Vezes o milheiro.</b> Usamos o valor guardado em{" "}
              <code className="mono">data/milheiro.yml</code>, com fonte e data,
              para dizer quanto isso vale em reais.
            </li>
          </ol>
        </div>
      </section>
      <section id="cambio" className="py-[clamp(72px,9vw,140px)]">
        <div className={WRAP}>
          <SectionHead
            eyebrow="Câmbio"
            title={
              <>
                Câmbio e <em className="text-sea">IOF</em>.
              </>
            }
            aside={
              <p className="max-w-[360px] text-[17px] text-muted">
                O que uma compra em dólar custa de verdade na fatura do cartão.
              </p>
            }
          />
          <FxCalculator ptax={ptax} />
        </div>
      </section>
    </main>
  );
}
