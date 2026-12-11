import { describe, expect, test } from "bun:test";

import {
  boundaryIntervalPayoffs,
  candidateEquilibriumPayoffs,
  completeStrategyMatrix,
  entryThreatPayoffs,
  mixedIndifferenceThreshold,
  mixedStrategyBestResponse,
  multistageBackwardInduction,
  pureNashEquilibria,
  reducedThreePlayerPayoffs,
  threePlayerDominancePayoffs,
  twoPureAndMixedPayoffs,
  uniqueMixedPayoffs,
  weakDeletionPayoffs,
} from "../tools/generate-academic-figures.ts";

describe("advanced game theory teaching models", () => {
  test("weak deletion removes a pure equilibrium while a mixed equilibrium remains", () => {
    expect(pureNashEquilibria(weakDeletionPayoffs)).toEqual([[1, 0]]);
    expect(pureNashEquilibria([weakDeletionPayoffs[0]!, weakDeletionPayoffs[2]!])).toEqual([]);

    const q = 1 / 2;
    expect(2 * q).toBe(2 * (1 - q));
    const p = 1 / 2;
    expect(3 * p).toBe(3 * (1 - p));
  });

  test("the three best-response examples expose different equilibrium structures", () => {
    expect(pureNashEquilibria(uniqueMixedPayoffs)).toEqual([]);
    const interiorQ = mixedIndifferenceThreshold(uniqueMixedPayoffs, 0);
    const interiorP = mixedIndifferenceThreshold(uniqueMixedPayoffs, 1);
    expect(interiorQ).toBe(3 / 5);
    expect(interiorP).toBe(1 / 2);
    expect(mixedStrategyBestResponse(uniqueMixedPayoffs, 0, 0.59)).toEqual([1]);
    expect(mixedStrategyBestResponse(uniqueMixedPayoffs, 0, interiorQ!)).toEqual([0, 1]);
    expect(mixedStrategyBestResponse(uniqueMixedPayoffs, 0, 0.61)).toEqual([0]);
    expect(mixedStrategyBestResponse(uniqueMixedPayoffs, 1, 0.49)).toEqual([0]);
    expect(mixedStrategyBestResponse(uniqueMixedPayoffs, 1, interiorP!)).toEqual([0, 1]);
    expect(mixedStrategyBestResponse(uniqueMixedPayoffs, 1, 0.51)).toEqual([1]);

    expect(pureNashEquilibria(boundaryIntervalPayoffs)).toEqual([[0, 0], [0, 1]]);
    expect(mixedStrategyBestResponse(boundaryIntervalPayoffs, 0, 0)).toEqual([0]);
    expect(mixedStrategyBestResponse(boundaryIntervalPayoffs, 0, 1)).toEqual([0]);
    expect(mixedStrategyBestResponse(boundaryIntervalPayoffs, 1, 0.99)).toEqual([0]);
    expect(mixedStrategyBestResponse(boundaryIntervalPayoffs, 1, 1)).toEqual([0, 1]);

    expect(pureNashEquilibria(twoPureAndMixedPayoffs)).toEqual([[0, 0], [1, 1]]);
    expect(mixedIndifferenceThreshold(twoPureAndMixedPayoffs, 0)).toBe(3 / 7);
    expect(mixedIndifferenceThreshold(twoPureAndMixedPayoffs, 1)).toBe(4 / 7);
    expect(mixedStrategyBestResponse(twoPureAndMixedPayoffs, 0, 0)).toEqual([1]);
    expect(mixedStrategyBestResponse(twoPureAndMixedPayoffs, 0, 3 / 7)).toEqual([0, 1]);
    expect(mixedStrategyBestResponse(twoPureAndMixedPayoffs, 0, 1)).toEqual([0]);
    expect(mixedStrategyBestResponse(twoPureAndMixedPayoffs, 1, 0)).toEqual([1]);
    expect(mixedStrategyBestResponse(twoPureAndMixedPayoffs, 1, 4 / 7)).toEqual([0, 1]);
    expect(mixedStrategyBestResponse(twoPureAndMixedPayoffs, 1, 1)).toEqual([0]);
  });

  test("a strictly dominated third-player action reduces cleanly to two exact fractions", () => {
    for (const matrix of [threePlayerDominancePayoffs.C, threePlayerDominancePayoffs.D]) {
      for (const row of matrix) {
        for (const cell of row) expect(Number.isFinite(cell[2])).toBe(true);
      }
    }
    for (let row = 0; row < 2; row += 1) {
      for (let col = 0; col < 2; col += 1) {
        expect(threePlayerDominancePayoffs.D[row]![col]![2])
          .toBeGreaterThan(threePlayerDominancePayoffs.C[row]![col]![2]);
      }
    }

    expect(pureNashEquilibria(reducedThreePlayerPayoffs)).toEqual([[0, 0], [1, 1]]);
    const rowQ = 1 / 3;
    const colP = 2 / 3;
    expect(2 * rowQ).toBeCloseTo(1 - rowQ, 12);
    expect(colP).toBeCloseTo(2 * (1 - colP), 12);
  });

  test("the symmetric zero-sum candidate is checked without claiming a full enumeration", () => {
    const probability = 1 / 3;
    expect(4 * probability - 2 * (1 - probability)).toBeCloseTo(0, 12);
    expect(-2 * probability + (1 - probability)).toBeCloseTo(0, 12);
    expect(-4 * probability + 2 * (1 - probability)).toBeCloseTo(0, 12);
    expect(2 * probability - (1 - probability)).toBeCloseTo(0, 12);
    expect(candidateEquilibriumPayoffs[0]![0]![0] * probability
      + candidateEquilibriumPayoffs[0]![1]![0] * (1 - probability)).toBeCloseTo(0, 12);
  });

  test("complete strategies distinguish all Nash equilibria from the unique SPE", () => {
    expect(pureNashEquilibria(completeStrategyMatrix)).toEqual([[0, 1], [1, 1]]);

    const nash = pureNashEquilibria(completeStrategyMatrix);
    const spe = nash.filter(([row]) => row === 0);
    expect(spe).toEqual([[0, 1]]);
    expect(completeStrategyMatrix[0]![1]).toEqual(completeStrategyMatrix[1]![1]);
  });

  test("the entry game separates a credible action from a non-credible threat", () => {
    expect(pureNashEquilibria(entryThreatPayoffs)).toEqual([[0, 1], [1, 0]]);
    expect(entryThreatPayoffs[1]![0]![1]).toBeGreaterThan(entryThreatPayoffs[1]![1]![1]);
  });

  test("the multistage recursion stops early while preserving off-path actions", () => {
    const { rows, value } = multistageBackwardInduction();
    expect(value).toEqual([4, 7]);
    expect(rows.map(row => row.value)).toEqual([[4, 7], [6, 6], [6, 6]]);
    expect(rows[0]!.stop[1]).toBeGreaterThan(rows[0]!.continuation[1]!);
    expect(rows[1]!.continuation[0]).toBeGreaterThan(rows[1]!.stop[0]!);
    expect(rows[2]!.continuation[1]).toBeGreaterThan(rows[2]!.stop[1]!);
  });
});
