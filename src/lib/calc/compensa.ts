import { MAX_MILES, MAX_MONEY } from "./limits";

export type Verdict =
  "Compensa muito" | "Compensa" | "Pague em dinheiro" | "Confira os números";

export type CompensaResult = {
  valuePerThousand: number | null;
  verdict: Verdict;
};

const INVALID: CompensaResult = {
  valuePerThousand: null,
  verdict: "Confira os números",
};

// Value of each 1000 miles against the cash price net of taxes (BRL per milheiro).
// The verdict is taken from the rounded value so it matches what the user sees.
export function compensa(i: {
  cashPrice: number;
  miles: number;
  taxes: number;
}): CompensaResult {
  const { cashPrice, miles, taxes } = i;
  if (
    !Number.isFinite(cashPrice) ||
    !Number.isFinite(miles) ||
    !Number.isFinite(taxes) ||
    miles <= 0 ||
    taxes < 0 ||
    taxes >= cashPrice ||
    cashPrice > MAX_MONEY ||
    miles > MAX_MILES
  ) {
    return INVALID;
  }
  const valuePerThousand =
    Math.round(
      Number((((cashPrice - taxes) / miles) * 1000).toFixed(9)) * 100,
    ) / 100;
  if (!Number.isFinite(valuePerThousand)) return INVALID;
  let verdict: Verdict;
  if (valuePerThousand >= 24) verdict = "Compensa muito";
  else if (valuePerThousand >= 17) verdict = "Compensa";
  else verdict = "Pague em dinheiro";
  return { valuePerThousand, verdict };
}
