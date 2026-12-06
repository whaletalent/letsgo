"use client";

import { useState } from "react";
import { INPUT, verifiedLabel } from "@/components/tools/fields";
import {
  formatBRL,
  formatDate,
  formatMiles,
  parseBRNumber,
} from "@/lib/format";
import { updatePanel, usePanel } from "@/lib/panel-client";
import { MAX_BALANCE } from "@/lib/panel-store";

export type PanelProgram = {
  slug: string;
  name: string;
  valueBRL: number;
  verified: boolean;
  checkedAt: string;
};

const validBalance = (n: number) =>
  Number.isInteger(n) && n >= 0 && n <= MAX_BALANCE;

const INT = new Intl.NumberFormat("pt-BR");

// Estimated value of a balance at the program's milheiro (R$ per 1.000 miles).
export const worth = (miles: number, p: Pick<PanelProgram, "valueBRL">) =>
  (miles / 1000) * p.valueBRL;

export function Balances({ programs }: { programs: PanelProgram[] }) {
  const { state } = usePanel();
  // What the reader is typing, per program, until the field loses focus.
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  function change(slug: string, text: string) {
    setDrafts((d) => ({ ...d, [slug]: text }));
    if (text.trim() === "") {
      updatePanel((s) => ({
        ...s,
        balances: Object.fromEntries(
          Object.entries(s.balances).filter(([k]) => k !== slug),
        ),
      }));
      return;
    }
    const n = parseBRNumber(text);
    if (!validBalance(n)) return; // invalid input is never saved
    updatePanel((s) => ({ ...s, balances: { ...s.balances, [slug]: n } }));
  }

  function blur(slug: string) {
    setDrafts((d) =>
      Object.fromEntries(Object.entries(d).filter(([k]) => k !== slug)),
    );
  }

  return (
    <section
      id="milhas"
      aria-labelledby="painel-milhas"
      className="flex flex-col gap-2 rounded-[28px] bg-white p-[clamp(20px,3vw,32px)]"
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2
          id="painel-milhas"
          className="text-[22px] font-semibold tracking-[-0.02em]"
        >
          Minhas milhas
        </h2>
        <span className="mono text-xs text-muted">
          Edite o saldo direto na linha
        </span>
      </div>
      <ul className="flex flex-col">
        {programs.map((p) => {
          const saved = state.balances[p.slug];
          const draft = drafts[p.slug];
          const value = draft ?? (saved === undefined ? "" : INT.format(saved));
          const bad =
            draft !== undefined &&
            draft.trim() !== "" &&
            !validBalance(parseBRNumber(draft));
          const id = `saldo-${p.slug}`;
          return (
            <li
              key={p.slug}
              className="flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-ink/[.08] py-4"
            >
              <div className="min-w-0 flex-[1_1_200px]">
                <p className="text-base font-semibold">{p.name}</p>
                <p className="mt-0.5 text-[13px] text-muted">
                  {saved === undefined
                    ? "Sem saldo informado"
                    : `≈ ${formatBRL(worth(saved, p))} a ${formatBRL(p.valueBRL)} por milheiro`}
                </p>
                <p className="mono mt-0.5 text-[11px] text-muted uppercase">
                  {verifiedLabel(p, formatDate)}
                </p>
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor={id} className="text-[13px] font-semibold">
                  Saldo em {p.name}
                </label>
                <input
                  id={id}
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="0"
                  value={value}
                  aria-invalid={bad}
                  aria-describedby={bad ? `${id}-erro` : undefined}
                  onChange={(e) => change(p.slug, e.target.value)}
                  onBlur={() => blur(p.slug)}
                  className={`${INPUT} mono !h-11 !w-[150px] text-right !text-[15px]`}
                />
                {bad ? (
                  <p
                    id={`${id}-erro`}
                    className="text-[13px] font-semibold text-accent"
                  >
                    Confira os números
                  </p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-[13px] text-muted">
        Valores em reais são estimativas pelo milheiro do nosso arquivo de
        dados, não uma oferta de compra ou venda. Não guardamos datas de
        validade: confira no site do programa. Total de milhas:{" "}
        <b>
          {formatMiles(
            programs.reduce((a, p) => a + (state.balances[p.slug] ?? 0), 0),
          )}
        </b>
        .
      </p>
    </section>
  );
}
