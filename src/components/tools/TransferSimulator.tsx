"use client";

import { useState } from "react";
import { transfer } from "@/lib/calc/transfer";
import { MAX_MILES } from "@/lib/calc/limits";
import { formatBRL, formatDate, INT, parseBRNumber } from "@/lib/format";
import { verifiedLabel } from "@/lib/honesty";
import { Field, INPUT } from "./fields";

export type AirlineProgram = {
  slug: string;
  name: string;
  valueBRL: number;
  verified: boolean;
  checkedAt: string;
};

export function TransferSimulator({
  programs,
}: {
  programs: AirlineProgram[];
}) {
  const [points, setPoints] = useState("20.000");
  const [ratio, setRatio] = useState("1");
  const [bonus, setBonus] = useState("0");
  const [slug, setSlug] = useState(programs[0].slug);
  const program = programs.find((p) => p.slug === slug) ?? programs[0];

  const p = parseBRNumber(points);
  const r = parseBRNumber(ratio);
  const b = parseBRNumber(bonus);
  const valid =
    Number.isInteger(p) &&
    p <= MAX_MILES &&
    r > 0 &&
    r <= 1000 &&
    b >= 0 &&
    b <= 10000;
  const result = valid
    ? transfer({
        points: p,
        ratio: r,
        bonusPct: b,
        milheiroBRL: program.valueBRL,
      })
    : null;

  return (
    <div className="grid gap-8 md:grid-cols-2">
      <div className="flex flex-col gap-5">
        <Field id="t-pts" label="Pontos no cartão">
          <input
            id="t-pts"
            className={INPUT}
            inputMode="numeric"
            autoComplete="off"
            value={points}
            onChange={(e) => setPoints(e.target.value)}
          />
        </Field>
        <Field
          id="t-ratio"
          label="Milhas por ponto"
          hint="1 para 1:1; 2 se cada ponto vira duas milhas."
        >
          <input
            id="t-ratio"
            className={INPUT}
            inputMode="decimal"
            autoComplete="off"
            value={ratio}
            onChange={(e) => setRatio(e.target.value)}
          />
        </Field>
        <Field id="t-bonus" label="Bônus da campanha (%)">
          <input
            id="t-bonus"
            className={INPUT}
            inputMode="decimal"
            autoComplete="off"
            value={bonus}
            onChange={(e) => setBonus(e.target.value)}
          />
        </Field>
        <Field id="t-prog" label="Programa de destino">
          <select
            id="t-prog"
            className={INPUT}
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
          >
            {programs.map((x) => (
              <option key={x.slug} value={x.slug}>
                {x.name}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <div
        aria-live="polite"
        className="flex flex-col justify-between gap-6 rounded-[28px] bg-ink p-8 text-paper"
      >
        {result ? (
          <>
            <div>
              <p className="mono text-xs text-paper/70 uppercase">
                Você recebe
              </p>
              <p className="serif text-[clamp(48px,6vw,88px)] leading-none">
                {INT.format(result.miles)} milhas
              </p>
            </div>
            <p className="text-[15px] leading-relaxed text-paper/80">
              Equivalem a {formatBRL(result.valueBRL)} no {program.name}, a{" "}
              {formatBRL(program.valueBRL)} por milheiro.
              <br />
              <span className="mono text-xs">
                milheiro: {verifiedLabel(program, formatDate)}
              </span>
            </p>
          </>
        ) : (
          <p className="serif text-3xl">Confira os números</p>
        )}
      </div>
    </div>
  );
}
