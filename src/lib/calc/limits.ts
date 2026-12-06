// Upper bounds for calculator inputs, so absurd values read "Confira os
// números" instead of overflowing to Infinity.
export const MAX_MONEY = 10_000_000;
export const MAX_MILES = 100_000_000;

export const withinMoney = (n: number) =>
  Number.isFinite(n) && n >= 0 && n <= MAX_MONEY;
