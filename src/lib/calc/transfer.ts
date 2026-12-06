export type TransferResult = { miles: number; valueBRL: number };

const ZERO: TransferResult = { miles: 0, valueBRL: 0 };

// Miles earned from transferring points, with an optional transfer bonus,
// and the BRL value of those miles at the milheiro price.
// Negative or non-finite inputs return zeros (documented choice, never NaN).
export function transfer(i: {
  points: number;
  ratio: number;
  bonusPct: number;
  milheiroBRL: number;
}): TransferResult {
  const { points, ratio, bonusPct, milheiroBRL } = i;
  const values = [points, ratio, bonusPct, milheiroBRL];
  if (values.some((v) => !Number.isFinite(v) || v < 0)) return ZERO;
  // Round the raw product to 1e-6 before flooring: 100 * 1.13 is 112.999... in floats.
  const raw = (points * ratio * (100 + bonusPct)) / 100;
  const miles = Math.floor(Math.round(raw * 1e6) / 1e6);
  // Round to 9 places first so decimal half-up cases (25.995) are not lost to floats.
  const valueBRL =
    Math.round(Number(((miles / 1000) * milheiroBRL).toFixed(9)) * 100) / 100;
  return { miles, valueBRL };
}
