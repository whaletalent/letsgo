"use client";

import { useState } from "react";
import { compensa, type Verdict } from "@/lib/calc/compensa";
import { formatBRL } from "@/lib/format";
import { SectionHead, WRAP } from "./SectionHead";

type Field = {
  id: string;
  label: string;
  min: number;
  max: number;
  step: number;
};

const FIELDS = {
  cashPrice: {
    id: "f-price",
    label: "Preço em dinheiro (R$)",
    min: 200,
    max: 5000,
    step: 50,
  },
  miles: {
    id: "f-miles",
    label: "Milhas pedidas",
    min: 5000,
    max: 200000,
    step: 1000,
  },
  taxes: {
    id: "f-tax",
    label: "Taxa de embarque (R$)",
    min: 0,
    max: 900,
    step: 10,
  },
} satisfies Record<string, Field>;

type Key = keyof typeof FIELDS;

const VERDICT_STYLE: Record<Verdict, { bg: string; text: string }> = {
  "Compensa muito": {
    bg: "#4FB3A9",
    text: "Nesse resgate cada milha rende bem acima do que o dinheiro compraria. Use as milhas e guarde o dinheiro.",
  },
  Compensa: {
    bg: "#F6C453",
    text: "Está perto do ponto de equilíbrio. Desempate pela validade das suas milhas e pela flexibilidade da tarifa.",
  },
  "Pague em dinheiro": {
    bg: "#F2603F",
    text: "Suas milhas valem mais do que isso. Pague a passagem e guarde o saldo para um resgate melhor.",
  },
  "Confira os números": {
    bg: "#E9E4DB",
    text: "Preencha preço, milhas e taxa. A taxa precisa ser menor que o preço.",
  },
};

// Digits only ("52.000" -> 52000); empty stays NaN so the calc flags it.
function parse(raw: string): number {
  const digits = raw.replace(/\D/g, "");
  return digits === "" ? NaN : Number(digits);
}

const GAUGE_MAX = 40;

export function CompensaCard() {
  const [raw, setRaw] = useState<Record<Key, string>>({
    cashPrice: "1450",
    miles: "52000",
    taxes: "120",
  });
  const set = (key: Key, value: string) =>
    setRaw((prev) => ({ ...prev, [key]: value }));

  const result = compensa({
    cashPrice: parse(raw.cashPrice),
    miles: parse(raw.miles),
    taxes: parse(raw.taxes),
  });
  const value = result.valuePerThousand;
  const style = VERDICT_STYLE[result.verdict];
  const needle =
    value === null
      ? -90
      : Math.max(-90, Math.min(90, (value / GAUGE_MAX) * 180 - 90));

  return (
    <section id="ferramentas" className={`${WRAP} py-[clamp(72px,9vw,140px)]`}>
      <SectionHead
        eyebrow="Ferramenta"
        title={
          <>
            Compensa em milhas <em className="text-sea">ou em dinheiro?</em>
          </>
        }
        aside={
          <p className="max-w-[38ch] text-[17px] leading-[1.55] text-muted">
            Digite ou arraste o preço da passagem, as milhas pedidas e a taxa. A
            conta aparece na hora, com o veredito.
          </p>
        }
      />
      <div className="flex flex-wrap gap-4">
        <div className="flex min-w-0 flex-[1_1_420px] flex-col gap-[30px] rounded-[32px] bg-white p-[clamp(24px,3vw,40px)]">
          {(Object.keys(FIELDS) as Key[]).map((key) => {
            const f = FIELDS[key];
            const n = parse(raw[key]);
            return (
              <div key={key} className="flex flex-col gap-2">
                <div className="flex items-baseline justify-between gap-4">
                  <label htmlFor={f.id} className="text-[15px] font-medium">
                    {f.label}
                  </label>
                  <input
                    id={f.id}
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    value={raw[key]}
                    onChange={(e) => set(key, e.target.value)}
                    className="mono h-11 w-32 rounded-xl border border-ink/15 px-3 text-right text-lg"
                  />
                </div>
                <input
                  type="range"
                  aria-label={`${f.label}, controle deslizante`}
                  min={f.min}
                  max={f.max}
                  step={f.step}
                  value={
                    Number.isFinite(n)
                      ? Math.min(f.max, Math.max(f.min, n))
                      : f.min
                  }
                  onChange={(e) => set(key, e.target.value)}
                  className="accent-sea"
                />
              </div>
            );
          })}
          <p className="border-t border-dashed border-ink/20 pt-5 text-sm leading-relaxed text-muted">
            A conta: (preço − taxa) ÷ milhas × 1.000. Acima de R$ 24 por
            milheiro compensa muito; de R$ 17 a R$ 24, compensa; abaixo disso,
            pague em dinheiro.
          </p>
        </div>

        <div className="flex min-w-0 flex-[1_1_420px] flex-col justify-between gap-6 rounded-[32px] bg-ink p-[clamp(24px,3vw,40px)] text-paper">
          <div aria-live="polite" aria-atomic="true">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="mono text-xs uppercase text-[#A9BBB7]">
                  Cada mil milhas vale
                </p>
                <p className="serif mt-1.5 text-[clamp(64px,7vw,104px)] leading-[0.95]">
                  {value === null ? "—" : formatBRL(value)}
                </p>
              </div>
              <span
                className="rounded-full px-4 py-2.5 text-sm font-semibold text-ink transition-colors duration-300"
                style={{ background: style.bg }}
              >
                {result.verdict}
              </span>
            </div>
            <p className="mt-6 max-w-[44ch] text-base leading-[1.55] text-[#CFDAD7]">
              {style.text}
            </p>
          </div>
          <svg
            viewBox="0 0 220 124"
            className="w-[min(100%,420px)] self-center"
            role="img"
            aria-label="Medidor do valor do milheiro"
          >
            <path
              d="M20 110a90 90 0 0 1 180 0"
              fill="none"
              stroke="#F2603F"
              strokeWidth="14"
              strokeDasharray="118 400"
            />
            <path
              d="M20 110a90 90 0 0 1 180 0"
              fill="none"
              stroke="#F6C453"
              strokeWidth="14"
              strokeDasharray="0 122 46 400"
            />
            <path
              d="M20 110a90 90 0 0 1 180 0"
              fill="none"
              stroke="#4FB3A9"
              strokeWidth="14"
              strokeDasharray="0 172 112 400"
            />
            <g className="needle" style={{ transform: `rotate(${needle}deg)` }}>
              <path
                d="M110 110 110 34"
                stroke="#F5F2EC"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </g>
            <circle cx="110" cy="110" r="8" fill="#F5F2EC" />
            <text x="20" y="123" fill="#A9BBB7" fontSize="8">
              R$ 0
            </text>
            <text x="200" y="123" fill="#A9BBB7" fontSize="8" textAnchor="end">
              R$ 40
            </text>
          </svg>
        </div>
      </div>
    </section>
  );
}
