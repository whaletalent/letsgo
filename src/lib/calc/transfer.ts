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
  const miles = Math.floor(points * ratio * (1 + bonusPct / 100));
  const valueBRL = Math.round((miles / 1000) * milheiroBRL * 100) / 100;
  return { miles, valueBRL };
}
