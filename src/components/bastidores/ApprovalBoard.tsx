"use client";

import { useState } from "react";

export type SeedPitch = { ref: string; title: string };

type Item = { id: string; ref: string; title: string; stage: 0 | 1 | 2 };

type Column = {
  title: string;
  hint: string;
  tag: string;
  tagBg: string;
  note: string;
  by: string;
  action: string;
  actionBg: string;
};

const COLUMNS: Column[] = [
  {
    title: "Pautas propostas",
    hint: "issues do pauteiro",
    tag: "pauta-proposta",
    tagBg: "bg-sun",
    note: "aguarda você",
    by: "pauteiro",
    action: "Aprovar pauta",
    actionBg: "bg-ink",
  },
  {
    title: "Em revisão",
    hint: "PRs do redator",
    tag: "em revisão",
    tagBg: "bg-mint",
    note: "o checador comenta; você decide",
    by: "redator",
    action: "Fazer merge",
    actionBg: "bg-sea",
  },
  {
    title: "Publicados",
    hint: "merge na main",
    tag: "merged",
    tagBg: "bg-ink text-paper",
    note: "no ar",
    by: "whaletalent",
    action: "",
    actionBg: "",
  },
];

// Shown when the build could not read real pitches from GitHub.
export const SAMPLE_PITCHES: SeedPitch[] = [
  { ref: "exemplo 1", title: "Quanto custa uma semana em Bonito" },
  { ref: "exemplo 2", title: "Feriados de 2027 saindo de Manaus" },
  { ref: "exemplo 3", title: "Cartões sem anuidade que pontuam" },
];

const INTRO = "Aprove uma pauta para ver o fluxo. Nada é enviado ao GitHub.";

function start(pitches: SeedPitch[]): Item[] {
  return pitches.map((p, i) => ({ id: `p${i}`, ...p, stage: 0 }));
}

export function ApprovalBoard({
  pitches,
  real,
}: {
  pitches: SeedPitch[];
  real: boolean;
}) {
  const [items, setItems] = useState<Item[]>(() => start(pitches));
  const [log, setLog] = useState<string[]>([INTRO]);

  const advance = (it: Item) => {
    const stage = (it.stage + 1) as 1 | 2;
    setItems((all) =>
      all.map((x) =>
        x.id === it.id
          ? { ...x, stage, ref: stage === 1 ? `PR de demonstração` : x.ref }
          : x,
      ),
    );
    setLog((l) => [
      ...l,
      stage === 1
        ? `Etiqueta aprovada em ${it.ref}. O redator escreve e abre o PR; o checador comenta.`
        : `Merge feito em ${it.ref}. O deploy publica o artigo no GitHub Pages.`,
    ]);
  };

  const reset = () => {
    setItems(start(pitches));
    setLog(["Quadro de volta ao começo."]);
  };

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-[720px]">
          <p className="mono mb-[18px] text-xs uppercase text-muted">
            O fluxo · experimente
          </p>
          <h2 className="serif text-[clamp(44px,5.6vw,84px)] leading-[0.95]">
            Você é <em className="text-sea">o editor</em>. Aprove uma pauta.
          </h2>
        </div>
        <button
          type="button"
          onClick={reset}
          className="btn h-12 rounded-full border border-ink/20 bg-transparent px-5 text-sm font-semibold"
        >
          Recomeçar
        </button>
      </div>
      <p className="-mt-4 max-w-[60ch] text-[15px] leading-normal text-muted">
        {real
          ? "As pautas abaixo são issues abertas do repositório. "
          : "Pautas de exemplo, porque a lista real não estava disponível no build. "}
        É uma demonstração: o estado fica só nesta página.
      </p>
      <div className="flex flex-wrap items-start gap-4">
        {COLUMNS.map((col, stage) => {
          const mine = items.filter((x) => x.stage === stage);
          return (
            <section
              key={col.title}
              aria-label={col.title}
              className="flex min-h-[360px] min-w-0 flex-[1_1_300px] flex-col gap-2.5 rounded-[28px] bg-paper p-4"
            >
              <div className="flex items-center justify-between px-1.5 pb-2 pt-1">
                <h3 className="text-[15px] font-semibold">{col.title}</h3>
                <span className="mono rounded-full bg-sand px-[9px] py-1 text-xs">
                  {mine.length}
                </span>
              </div>
              <p className="mono mx-1.5 mb-1.5 text-[11px] uppercase text-muted">
                {col.hint}
              </p>
              {mine.length === 0 && (
                <p className="mx-1.5 text-sm text-muted">Nada aqui ainda.</p>
              )}
              <ul className="flex flex-col gap-2.5">
                {mine.map((it) => (
                  <li
                    key={it.id}
                    className="pop flex flex-col gap-3 rounded-[18px] bg-white p-4 shadow-[0_10px_24px_-18px_rgba(16,32,31,0.4)]"
                  >
                    <div className="mono flex justify-between gap-2 text-xs text-muted">
                      <span>{it.ref}</span>
                      <span>{col.by}</span>
                    </div>
                    <span className="text-base font-semibold leading-snug">
                      {it.title}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      <span
                        className={`mono rounded-full px-[9px] py-[5px] text-[11px] ${col.tagBg}`}
                      >
                        {col.tag}
                      </span>
                      <span className="mono rounded-full bg-paper px-[9px] py-[5px] text-[11px]">
                        {col.note}
                      </span>
                    </div>
                    {col.action && (
                      <button
                        type="button"
                        onClick={() => advance(it)}
                        className={`btn h-11 rounded-xl text-sm font-semibold text-paper ${col.actionBg}`}
                      >
                        {col.action}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      <div
        role="log"
        aria-live="polite"
        aria-label="Registro do fluxo"
        className="mono flex flex-col gap-1 rounded-[18px] bg-ink px-5 py-4 text-[13px] leading-[1.6] text-paper"
      >
        {log.slice(-6).map((line, i) => (
          <p key={`${log.length - 6 + i}`}>&gt; {line}</p>
        ))}
      </div>
    </div>
  );
}
