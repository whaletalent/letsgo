import type { Metadata } from "next";
import { DestinationExplorer } from "@/components/destinos/DestinationExplorer";
import { WRAP } from "@/components/home/SectionHead";
import { getDestinations } from "@/lib/data";
import { siteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Destinos",
  description:
    "Para onde ir: destinos com custo estimado por pessoa e preço em milhas saindo da sua cidade.",
  alternates: { canonical: siteUrl("/destinos/") },
};

export default function DestinosPage() {
  return (
    <main>
      <header
        className={`${WRAP} flex flex-wrap items-end justify-between gap-8 pt-[clamp(48px,7vw,104px)] pb-12`}
      >
        <div className="flex flex-col gap-8">
          <p className="mono rise text-xs text-muted uppercase">
            Destinos · custo estimado por pessoa
          </p>
          <h1 className="serif rise text-[clamp(56px,8vw,124px)] leading-[0.9] [animation-delay:80ms]">
            Para onde <em className="text-sea">ir</em>.
          </h1>
        </div>
        <p className="rise max-w-[420px] text-[17px] leading-relaxed text-muted [animation-delay:160ms]">
          Cada destino com o custo estimado do dia a dia e o preço em milhas.
          Sem a passagem em dinheiro, que muda com a sua cidade.
        </p>
      </header>
      <DestinationExplorer destinations={[...getDestinations()]} />
    </main>
  );
}
