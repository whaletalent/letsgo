"use client";

import { useState } from "react";
import { countWord } from "@/lib/format";
import { REPO_URL } from "@/lib/site";
import { SectionHead, WRAP } from "./SectionHead";

type Step = {
  who: string;
  what: string;
  detail: string;
  tag: string;
  tagBg: string;
  title: string;
  log: string;
};

// Named in the intro copy; the count in the heading comes from this list.
const AGENTS = ["pauteiro", "redator", "checador", "manutenção"];

const TEAL = "#4FB3A9";
const SUN = "#F6C453";
const CORAL = "#F2603F";

// Illustrative flow: the log lines show the kind of output each step produces,
// with no real numbers from a published article.
const STEPS: Step[] = [
  {
    who: "Pauteiro",
    what: "Abre a pauta",
    detail:
      "Agente que lê feriados, câmbio e o que mudou nos programas e propõe pautas, cada uma com a pergunta que o artigo responde.",
    tag: "issue",
    tagBg: SUN,
    title: "Pauta proposta",
    log: "+ pergunta que o artigo responde\n+ fontes sugeridas\n+ etiqueta: pauta-proposta",
  },
  {
    who: "Você",
    what: "Aprova com uma etiqueta",
    detail:
      "Pauta boa ganha a etiqueta de aprovada. É o único jeito de acordar o redator, e só quem cuida do repositório pode pôr etiqueta.",
    tag: "aprovada",
    tagBg: TEAL,
    title: "Etiqueta adicionada por você",
    log: "~ pauta-proposta → aprovada\n> workflow do redator disparado",
  },
  {
    who: "Redator",
    what: "Escreve e abre o pull request",
    detail:
      "A etiqueta põe a pauta na fila e o agente escreve, com título, descrição e links já pensados para busca: o SEO é dele. Segue o manual editorial: uma fonte por número, nenhuma viagem inventada.",
    tag: "pull request",
    tagBg: SUN,
    title: "guia: texto novo",
    log: "+ content/guias/<slug>.mdx\n+ fontes listadas no fim do texto\n+ frontmatter válido no schema",
  },
  {
    who: "Checador",
    what: "Confere cada número",
    detail:
      "Outro agente lê o diff do pull request, a tabela de números e os trechos das fontes. Só pode comentar e pedir mudanças, nunca edita o texto.",
    tag: "revisão",
    tagBg: CORAL,
    title: "Correções pedidas",
    log: "! número que não bate com a fonte\n! valor arredondado para cima\n✓ números conferidos",
  },
  {
    who: "Script",
    what: "SEO conferido por script",
    detail:
      "Um script no CI mede título e descrição, confere o slug e testa cada link interno. Se algo falha, o redator corrige antes de o pull request seguir.",
    tag: "CI · seo",
    tagBg: TEAL,
    title: "content:check passou",
    log: "✓ título dentro do limite\n✓ descrição dentro do limite\n✓ links internos existem",
  },
  {
    who: "Você",
    what: "Lê a prévia e faz o merge",
    detail:
      "O CI passa, a prévia abre no navegador e você lê como leitor. O merge publica; fechar o pull request descarta.",
    tag: "merged",
    tagBg: TEAL,
    title: "Publicado no GitHub Pages",
    log: "✓ lint · schema · links · build\n✓ prévia lida\n→ main · deploy",
  },
];

export function Pipeline() {
  const [index, setIndex] = useState(0);
  const cur = STEPS[index];

  return (
    <section
      id="bastidores"
      className="bg-ink py-[clamp(72px,9vw,140px)] text-paper"
    >
      <div className={WRAP}>
        <SectionHead
          tone="dark"
          eyebrow="Como este site é feito"
          title={
            <>
              {countWord(AGENTS.length)} agentes escrevem.{" "}
              <em className="text-accent">Uma pessoa aprova.</em>
            </>
          }
          aside={
            <a
              href={REPO_URL}
              className="btn flex h-[52px] items-center gap-2.5 rounded-full bg-paper px-6 text-[15px] font-semibold text-ink hover:text-ink"
            >
              Ver o repositório →
            </a>
          }
        />
        <p className="-mt-6 mb-12 max-w-[60ch] text-[17px] leading-[1.6] text-[#CFDAD7]">
          Pauteiro, redator (que também cuida do SEO), checador e manutenção.
          Cada pauta é uma issue e cada artigo é um pull request, tudo num
          repositório aberto. Nada vai ao ar sem uma etiqueta e um merge feitos
          à mão.
        </p>
        <ol
          role="list"
          className="mb-12 grid list-none grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-2 p-0"
        >
          {STEPS.map((s, i) => (
            <li key={i}>
              <button
                type="button"
                aria-pressed={i === index}
                onClick={() => setIndex(i)}
                className={`chip flex min-h-28 w-full flex-col justify-between gap-4 rounded-[22px] border p-4 text-left ${
                  i === index
                    ? "border-paper bg-paper text-ink"
                    : "border-paper/20 bg-transparent text-paper"
                }`}
              >
                <span className="mono text-xs opacity-75">
                  {String(i + 1).padStart(2, "0")} · {s.who}
                </span>
                <span className="text-base font-semibold leading-[1.3]">
                  {s.what}
                </span>
              </button>
            </li>
          ))}
        </ol>
        <div
          key={index}
          data-testid="pipeline-detail"
          aria-live="polite"
          className="pop flex flex-wrap items-stretch gap-6"
        >
          <div className="flex min-w-0 flex-[1_1_380px] flex-col justify-center gap-3.5">
            <p className="mono text-xs uppercase text-[#A9BBB7]">
              {String(index + 1).padStart(2, "0")} · {cur.who}
            </p>
            <p className="serif text-[clamp(32px,3.4vw,48px)] leading-[1.05]">
              {cur.what}
            </p>
            <p className="max-w-[46ch] text-base leading-[1.6] text-[#CFDAD7]">
              {cur.detail}
            </p>
          </div>
          <div className="mono flex min-w-0 flex-[1_1_520px] flex-col gap-3.5 rounded-3xl bg-paper p-6 text-[13px] text-ink">
            <div className="flex flex-wrap items-center justify-between gap-3 text-muted">
              <span>whaletalent/letsgo</span>
              <span>exemplo ilustrativo</span>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className="rounded-full px-2.5 py-1.5 font-semibold"
                style={{ background: cur.tagBg }}
              >
                {cur.tag}
              </span>
              <span className="font-sans text-lg font-semibold">
                {cur.title}
              </span>
            </div>
            <div className="whitespace-pre-line border-t border-ink/10 pt-3.5 leading-[1.7] text-[#22302E]">
              {cur.log}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
