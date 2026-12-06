"use client";

import { useState } from "react";
import { cardSpendBRL } from "@/lib/calc/fx";
import type { Ptax } from "@/lib/data";
import { formatBRL, formatDate, parseBRNumber } from "@/lib/format";
import { Field, INPUT, verifiedLabel } from "./fields";

export function FxCalculator({ ptax }: { ptax: Ptax }) {
  const [usd, setUsd] = useState("100");
  const amount = parseBRNumber(usd);
  const total = Number.isFinite(amount)
    ? cardSpendBRL(amount, ptax.rate)
    : null;
  const rate = ptax.rate.toLocaleString("pt-BR", { minimumFractionDigits: 2 });

  return (
    <div className="grid gap-8 md:grid-cols-2">
      <Field id="fx-usd" label="Valor em dólares (US$)">
        <input
          id="fx-usd"
          className={INPUT}
          inputMode="decimal"
          autoComplete="off"
          value={usd}
          onChange={(e) => setUsd(e.target.value)}
        />
      </Field>
      <div
        aria-live="polite"
        className="flex flex-col gap-4 rounded-[28px] bg-white p-8"
      >
        {total === null ? (
          <p className="serif text-3xl">Confira os números</p>
        ) : (
          <>
            <p className="mono text-xs text-muted uppercase">
              No cartão, você paga
            </p>
            <p className="serif text-[clamp(44px,5vw,72px)] leading-none">
              {formatBRL(total)}
            </p>
          </>
        )}
        <p className="text-[15px] leading-relaxed text-muted">
          PTAX de {formatDate(ptax.date)}: R$ {rate} por dólar, mais IOF de
          3,5%.
          <br />
          <span className="mono text-xs">
            {ptax.fallback ? "valor de referência" : "cotação do Banco Central"}
            {" · "}
            {verifiedLabel(
              { verified: ptax.verified, checkedAt: ptax.date },
              formatDate,
            )}
          </span>
        </p>
      </div>
    </div>
  );
}
