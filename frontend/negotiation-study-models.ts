/** The two divisible resources in the public negotiation example. */
export type Offer = readonly [number, number];
export const offerVertices: readonly Offer[] = [[0, 0], [1, 0], [1, 1], [0, 1]];
export const rationalOffers: readonly Offer[] = [
  [0, 1 / 4], [1 / 12, 0], [1, 0], [1, 1 / 3], [1 / 7, 1], [0, 1],
];

export function negotiationUtilities([x1, x2]: Offer): [number, number] {
  return [12 * x1 + 4 * x2, 7 * (1 - x1) + 9 * (1 - x2)];
}

export function targetNegotiation(t: number) {
  if (!Number.isFinite(t) || t < 0 || t > 16) throw new RangeError("Expected target in [0,16]");
  // At fixed t, B loses 20/3 per unit of x2. Use its lowest feasible value.
  const x2 = Math.max(0, (t - 12) / 4);
  const offer: Offer = [(t - 4 * x2) / 12, x2];
  return {
    offer, utilities: negotiationUtilities(offer),
    // Compare t directly to avoid a round-off error at a binding threshold.
    individuallyRational: t >= 1 && t <= 40 / 3,
    envyFree: t >= 8 && t <= 112 / 9,
  };
}
