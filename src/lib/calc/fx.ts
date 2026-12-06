const IOF_RATE = 0.035;

// Cost in BRL of a USD card charge at the given PTAX rate, including IOF.
// Negative or non-finite inputs return 0 (documented choice, never NaN).
export function cardSpendBRL(amountUSD: number, ptax: number): number {
  if (
    !Number.isFinite(amountUSD) ||
    !Number.isFinite(ptax) ||
    amountUSD < 0 ||
    ptax < 0
  ) {
    return 0;
  }
  return (
    Math.round(Number((amountUSD * ptax * (1 + IOF_RATE)).toFixed(9)) * 100) /
    100
  );
}
