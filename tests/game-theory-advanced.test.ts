import { describe, test } from "node:test";
import { expect } from "./expect.ts";
import { readText } from "../tools/runtime-io.ts";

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

type Payoff = readonly [number, number];
type Player = 0 | 1;
type GameTree = { payoff: Payoff } | {
  player: Player;
  branches: readonly [GameTree, GameTree];
};
type CompletePlan = readonly [number, number, number];

function exampleTree(stop: Payoff, right: Payoff, leftX: Payoff, leftY: Payoff): GameTree {
  return {
    player: 0,
    branches: [
      { payoff: stop },
      {
        player: 1,
        branches: [
          { player: 0, branches: [{ payoff: leftX }, { payoff: leftY }] },
          { payoff: right },
        ],
      },
    ],
  };
}

const plans = [0, 1].flatMap(first =>
  [0, 1].flatMap(last => [0, 1].map(middle => [first, last, middle] as const)));

function originalPlanPayoff(plan: CompletePlan): Payoff {
  if (plan[0] === 0) return [4, 3];
  return plan[2] === 1 ? [2, 4] : plan[1] === 0 ? [6, 2] : [5, 1];
}

function reachablePayoffs(tree: GameTree, plan: CompletePlan, freePlayer: Player | null, depth = 0): Payoff[] {
  if ("payoff" in tree) return [tree.payoff];
  const chosen = plan[depth === 0 ? 0 : depth === 1 ? 2 : 1];
  return tree.branches.flatMap((child, action) =>
    tree.player === freePlayer || action === chosen
      ? reachablePayoffs(child, plan, freePlayer, depth + 1)
      : []);
}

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

  test("constructs the indicator-payoff game and exhausts pure and mixed support cases", async () => {
    const actions = [0, 1] as const;
    const matrix = actions.map(a => actions.map(b => [
      2 + 3 * Number(a === b) + a,
      3 + 4 * Number(a === b) + 2 * b,
    ] as const));
    expect(matrix).toEqual([[[5, 7], [2, 5]], [[3, 3], [6, 9]]]);
    expect(pureNashEquilibria(matrix)).toEqual([[0, 0], [1, 1]]);
    expect(mixedIndifferenceThreshold(matrix, 0)).toBe(2 / 3);
    expect(mixedIndifferenceThreshold(matrix, 1)).toBe(3 / 4);

    const probabilitiesP = [0, 3, 4];
    const probabilitiesQ = [0, 2, 3];
    const equilibria: number[][] = [];
    for (const p of probabilitiesP) {
      for (const q of probabilitiesQ) {
        const row = actions.map(a => matrix[a]![0]![0] * q + matrix[a]![1]![0] * (3 - q));
        const col = actions.map(b => matrix[0]![b]![1] * p + matrix[1]![b]![1] * (4 - p));
        const rowBest = row.map(value => value === Math.max(...row));
        const colBest = col.map(value => value === Math.max(...col));
        expect(mixedStrategyBestResponse(matrix, 0, q / 3)).toEqual(actions.filter(a => rowBest[a]));
        expect(mixedStrategyBestResponse(matrix, 1, p / 4)).toEqual(actions.filter(b => colBest[b]));
        if ((p === 0 || rowBest[0]) && (p === 4 || rowBest[1])
            && (q === 0 || colBest[0]) && (q === 3 || colBest[1])) equilibria.push([p, q]);
        if (p === 3 && q === 2) {
          expect(row).toEqual([12, 12]);
          expect(col).toEqual([24, 24]);
        }
        if (q === 0 || q === 3) expect(row[0]).not.toBe(row[1]);
        if (p === 0 || p === 4) expect(col[0]).not.toBe(col[1]);
      }
    }
    expect(equilibria).toEqual([[0, 0], [3, 2], [4, 3]]);
    const article = await readText("source/_posts/best-response-correspondence-and-equilibrium-structures/best-response-correspondence-and-equilibrium-structures.md");
    for (const [action, row] of matrix.entries()) {
      expect(article).toContain(`| $${action}$ | $(${row[0]!.join(",")})$ | $(${row[1]!.join(",")})$ |`);
    }
    expect(article).toContain(String.raw`\left\{(0,0),(3/4,2/3),(1,1)\right\}`);
    expect(article).toContain("$(4,6)$");
  });

  test("complete strategies distinguish all Nash equilibria from the unique SPE", () => {
    expect(pureNashEquilibria(completeStrategyMatrix)).toEqual([[0, 1], [1, 1]]);

    const nash = pureNashEquilibria(completeStrategyMatrix);
    const spe = nash.filter(([row]) => row === 0);
    expect(spe).toEqual([[0, 1]]);
    expect(completeStrategyMatrix[0]![1]).toEqual(completeStrategyMatrix[1]![1]);
  });

  test("fixed-opponent tree search agrees with complete plan and matrix enumeration", () => {
    const tree = exampleTree([4, 3], [2, 4], [6, 2], [5, 1]);
    const nash = plans.filter(plan => {
      const current = originalPlanPayoff(plan);
      expect(current).toEqual(completeStrategyMatrix[2 * plan[0] + plan[1]]![plan[2]]!);
      expect(reachablePayoffs(tree, plan, null)).toEqual([current]);
      const best = ([0, 1] as const).map(player => {
        const alternatives = plans.filter(other => player === 0
          ? other[2] === plan[2]
          : other[0] === plan[0] && other[1] === plan[1]);
        const fullPlanMax = Math.max(...alternatives.map(other => originalPlanPayoff(other)[player]));
        const pathMax = Math.max(...reachablePayoffs(tree, plan, player).map(payoff => payoff[player]));
        expect(pathMax).toBe(fullPlanMax);
        return pathMax === current[player];
      });
      return best.every(Boolean);
    });
    expect(nash).toEqual([[0, 0, 1], [0, 1, 1]]);
    expect(nash.map(plan => [2 * plan[0] + plan[1], plan[2]] as const)).toEqual(pureNashEquilibria(completeStrategyMatrix));

    if ("payoff" in tree) throw new Error("Expected root decision");
    const continuation = tree.branches[1];
    if ("payoff" in continuation) throw new Error("Expected second-player decision");
    const last = continuation.branches[0];
    const spe = nash.filter(plan => ([continuation, last] as const).every((subgame, index) => {
      const depth = index + 1;
      const [current] = reachablePayoffs(subgame, plan, null, depth);
      return ([0, 1] as const).every(player =>
        Math.max(...reachablePayoffs(subgame, plan, player, depth).map(payoff => payoff[player])) === current![player]);
    }));
    expect(spe).toEqual([[0, 0, 1]]);
  });

  test("a profitable joint change of two own-node actions defeats single-action checks", async () => {
    const tree = exampleTree([3, 2], [1, 1], [2, 3], [5, 3]);
    const candidate = [0, 0, 0] as const;
    const payoff = (plan: CompletePlan) => reachablePayoffs(tree, plan, null)[0]!;
    const matrix = plans.filter(plan => plan[2] === 0).map(plan =>
      [0, 1].map(middle => payoff([plan[0], plan[1], middle])));
    expect(matrix).toEqual([[[3, 2], [3, 2]], [[3, 2], [3, 2]], [[2, 3], [1, 1]], [[5, 3], [1, 1]]]);
    expect(payoff(candidate)).toEqual([3, 2]);
    expect(payoff([0, 1, 0])[0]).toBe(3);
    expect(payoff([1, 0, 0])[0]).toBe(2);
    expect(payoff([1, 1, 0])[0]).toBe(5);
    expect(Math.max(...reachablePayoffs(tree, candidate, 0).map(value => value[0]))).toBe(5);
    expect(Math.max(...reachablePayoffs(tree, candidate, 1).map(value => value[1]))).toBe(2);
    expect(pureNashEquilibria(matrix)).not.toContainEqual([0, 0]);
    const article = await readText("source/_posts/extensive-form-strategy-spe-and-multistage-decisions/extensive-form-strategy-spe-and-multistage-decisions.md");
    for (const [plan, path, value] of [["(S,X)", "S", 3], ["(S,Y)", "S", 3], ["(G,X)", "GLX", 2], ["(G,Y)", "GLY", 5]]) {
      expect(article).toContain(`| $${plan}$ | $${path}$ | ${value} |`);
    }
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
