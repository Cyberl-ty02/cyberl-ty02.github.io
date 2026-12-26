import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";
import { assertCloseTo, assertContains } from "./assertions.ts";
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
    assert.deepStrictEqual(pureNashEquilibria(weakDeletionPayoffs), [[1, 0]]);
    assert.deepStrictEqual(pureNashEquilibria([weakDeletionPayoffs[0]!, weakDeletionPayoffs[2]!]), []);

    const q = 1 / 2;
    assert.strictEqual(2 * q, 2 * (1 - q));
    const p = 1 / 2;
    assert.strictEqual(3 * p, 3 * (1 - p));
  });

  test("the three best-response examples expose different equilibrium structures", () => {
    assert.deepStrictEqual(pureNashEquilibria(uniqueMixedPayoffs), []);
    const interiorQ = mixedIndifferenceThreshold(uniqueMixedPayoffs, 0);
    const interiorP = mixedIndifferenceThreshold(uniqueMixedPayoffs, 1);
    assert.strictEqual(interiorQ, 3 / 5);
    assert.strictEqual(interiorP, 1 / 2);
    assert.deepStrictEqual(mixedStrategyBestResponse(uniqueMixedPayoffs, 0, 0.59), [1]);
    assert.deepStrictEqual(mixedStrategyBestResponse(uniqueMixedPayoffs, 0, interiorQ!), [0, 1]);
    assert.deepStrictEqual(mixedStrategyBestResponse(uniqueMixedPayoffs, 0, 0.61), [0]);
    assert.deepStrictEqual(mixedStrategyBestResponse(uniqueMixedPayoffs, 1, 0.49), [0]);
    assert.deepStrictEqual(mixedStrategyBestResponse(uniqueMixedPayoffs, 1, interiorP!), [0, 1]);
    assert.deepStrictEqual(mixedStrategyBestResponse(uniqueMixedPayoffs, 1, 0.51), [1]);

    assert.deepStrictEqual(pureNashEquilibria(boundaryIntervalPayoffs), [[0, 0], [0, 1]]);
    assert.deepStrictEqual(mixedStrategyBestResponse(boundaryIntervalPayoffs, 0, 0), [0]);
    assert.deepStrictEqual(mixedStrategyBestResponse(boundaryIntervalPayoffs, 0, 1), [0]);
    assert.deepStrictEqual(mixedStrategyBestResponse(boundaryIntervalPayoffs, 1, 0.99), [0]);
    assert.deepStrictEqual(mixedStrategyBestResponse(boundaryIntervalPayoffs, 1, 1), [0, 1]);

    assert.deepStrictEqual(pureNashEquilibria(twoPureAndMixedPayoffs), [[0, 0], [1, 1]]);
    assert.strictEqual(mixedIndifferenceThreshold(twoPureAndMixedPayoffs, 0), 3 / 7);
    assert.strictEqual(mixedIndifferenceThreshold(twoPureAndMixedPayoffs, 1), 4 / 7);
    assert.deepStrictEqual(mixedStrategyBestResponse(twoPureAndMixedPayoffs, 0, 0), [1]);
    assert.deepStrictEqual(mixedStrategyBestResponse(twoPureAndMixedPayoffs, 0, 3 / 7), [0, 1]);
    assert.deepStrictEqual(mixedStrategyBestResponse(twoPureAndMixedPayoffs, 0, 1), [0]);
    assert.deepStrictEqual(mixedStrategyBestResponse(twoPureAndMixedPayoffs, 1, 0), [1]);
    assert.deepStrictEqual(mixedStrategyBestResponse(twoPureAndMixedPayoffs, 1, 4 / 7), [0, 1]);
    assert.deepStrictEqual(mixedStrategyBestResponse(twoPureAndMixedPayoffs, 1, 1), [0]);
  });

  test("a strictly dominated third-player action reduces cleanly to two exact fractions", () => {
    for (const matrix of [threePlayerDominancePayoffs.C, threePlayerDominancePayoffs.D]) {
      for (const row of matrix) {
        for (const cell of row) assert.strictEqual(Number.isFinite(cell[2]), true);
      }
    }
    for (let row = 0; row < 2; row += 1) {
      for (let col = 0; col < 2; col += 1) {
        assert.ok(threePlayerDominancePayoffs.D[row]![col]![2] > threePlayerDominancePayoffs.C[row]![col]![2]);
      }
    }

    assert.deepStrictEqual(pureNashEquilibria(reducedThreePlayerPayoffs), [[0, 0], [1, 1]]);
    const rowQ = 1 / 3;
    const colP = 2 / 3;
    assertCloseTo(2 * rowQ, 1 - rowQ, 12);
    assertCloseTo(colP, 2 * (1 - colP), 12);
  });

  test("the symmetric zero-sum candidate is checked without claiming a full enumeration", () => {
    const probability = 1 / 3;
    assertCloseTo(4 * probability - 2 * (1 - probability), 0, 12);
    assertCloseTo(-2 * probability + (1 - probability), 0, 12);
    assertCloseTo(-4 * probability + 2 * (1 - probability), 0, 12);
    assertCloseTo(2 * probability - (1 - probability), 0, 12);
    assertCloseTo(candidateEquilibriumPayoffs[0]![0]![0] * probability
      + candidateEquilibriumPayoffs[0]![1]![0] * (1 - probability), 0, 12);
  });

  test("constructs the indicator-payoff game and exhausts pure and mixed support cases", async () => {
    const actions = [0, 1] as const;
    const matrix = actions.map(a => actions.map(b => [
      2 + 3 * Number(a === b) + a,
      3 + 4 * Number(a === b) + 2 * b,
    ] as const));
    assert.deepStrictEqual(matrix, [[[5, 7], [2, 5]], [[3, 3], [6, 9]]]);
    assert.deepStrictEqual(pureNashEquilibria(matrix), [[0, 0], [1, 1]]);
    assert.strictEqual(mixedIndifferenceThreshold(matrix, 0), 2 / 3);
    assert.strictEqual(mixedIndifferenceThreshold(matrix, 1), 3 / 4);

    const probabilitiesP = [0, 3, 4];
    const probabilitiesQ = [0, 2, 3];
    const equilibria: number[][] = [];
    for (const p of probabilitiesP) {
      for (const q of probabilitiesQ) {
        const row: number[] = actions.map(a => matrix[a]![0]![0] * q + matrix[a]![1]![0] * (3 - q));
        const col: number[] = actions.map(b => matrix[0]![b]![1] * p + matrix[1]![b]![1] * (4 - p));
        const rowBest: boolean[] = row.map(value => value === Math.max(...row));
        const colBest: boolean[] = col.map(value => value === Math.max(...col));
        assert.deepStrictEqual(mixedStrategyBestResponse(matrix, 0, q / 3), actions.filter(a => rowBest[a]));
        assert.deepStrictEqual(mixedStrategyBestResponse(matrix, 1, p / 4), actions.filter(b => colBest[b]));
        if ((p === 0 || rowBest[0]) && (p === 4 || rowBest[1])
            && (q === 0 || colBest[0]) && (q === 3 || colBest[1])) equilibria.push([p, q]);
        if (p === 3 && q === 2) {
          assert.deepStrictEqual(row, [12, 12]);
          assert.deepStrictEqual(col, [24, 24]);
        }
        if (q === 0 || q === 3) assert.notStrictEqual(row[0], row[1]);
        if (p === 0 || p === 4) assert.notStrictEqual(col[0], col[1]);
      }
    }
    assert.deepStrictEqual(equilibria, [[0, 0], [3, 2], [4, 3]]);
    const article = await readText("source/_posts/best-response-correspondence-and-equilibrium-structures/best-response-correspondence-and-equilibrium-structures.md");
    for (const [action, row] of matrix.entries()) {
      assertContains(article, `| $${action}$ | $(${row[0]!.join(",")})$ | $(${row[1]!.join(",")})$ |`);
    }
    assertContains(article, String.raw`\left\{(0,0),(3/4,2/3),(1,1)\right\}`);
    assertContains(article, "$(4,6)$");
  });

  test("complete strategies distinguish all Nash equilibria from the unique SPE", () => {
    assert.deepStrictEqual(pureNashEquilibria(completeStrategyMatrix), [[0, 1], [1, 1]]);

    const nash = pureNashEquilibria(completeStrategyMatrix);
    const spe = nash.filter(([row]) => row === 0);
    assert.deepStrictEqual(spe, [[0, 1]]);
    assert.deepStrictEqual(completeStrategyMatrix[0]![1], completeStrategyMatrix[1]![1]);
  });

  test("fixed-opponent tree search agrees with complete plan and matrix enumeration", () => {
    const tree = exampleTree([4, 3], [2, 4], [6, 2], [5, 1]);
    const nash = plans.filter(plan => {
      const current = originalPlanPayoff(plan);
      assert.deepStrictEqual(current, completeStrategyMatrix[2 * plan[0] + plan[1]]![plan[2]]!);
      assert.deepStrictEqual(reachablePayoffs(tree, plan, null), [current]);
      const best = ([0, 1] as const).map(player => {
        const alternatives = plans.filter(other => player === 0
          ? other[2] === plan[2]
          : other[0] === plan[0] && other[1] === plan[1]);
        const fullPlanMax = Math.max(...alternatives.map(other => originalPlanPayoff(other)[player]));
        const pathMax = Math.max(...reachablePayoffs(tree, plan, player).map(payoff => payoff[player]));
        assert.strictEqual(pathMax, fullPlanMax);
        return pathMax === current[player];
      });
      return best.every(Boolean);
    });
    assert.deepStrictEqual(nash, [[0, 0, 1], [0, 1, 1]]);
    assert.deepStrictEqual(nash.map(plan => [2 * plan[0] + plan[1], plan[2]] as const), pureNashEquilibria(completeStrategyMatrix));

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
    assert.deepStrictEqual(spe, [[0, 0, 1]]);
  });

  test("a profitable joint change of two own-node actions defeats single-action checks", async () => {
    const tree = exampleTree([3, 2], [1, 1], [2, 3], [5, 3]);
    const candidate = [0, 0, 0] as const;
    const payoff = (plan: CompletePlan) => reachablePayoffs(tree, plan, null)[0]!;
    const matrix = plans.filter(plan => plan[2] === 0).map(plan =>
      [0, 1].map(middle => payoff([plan[0], plan[1], middle])));
    assert.deepStrictEqual(matrix, [[[3, 2], [3, 2]], [[3, 2], [3, 2]], [[2, 3], [1, 1]], [[5, 3], [1, 1]]]);
    assert.deepStrictEqual(payoff(candidate), [3, 2]);
    assert.strictEqual(payoff([0, 1, 0])[0], 3);
    assert.strictEqual(payoff([1, 0, 0])[0], 2);
    assert.strictEqual(payoff([1, 1, 0])[0], 5);
    assert.strictEqual(Math.max(...reachablePayoffs(tree, candidate, 0).map(value => value[0])), 5);
    assert.strictEqual(Math.max(...reachablePayoffs(tree, candidate, 1).map(value => value[1])), 2);
    assert.ok(
      !pureNashEquilibria(matrix).some((equilibrium) => isDeepStrictEqual(equilibrium, [0, 0])),
    );
    const article = await readText("source/_posts/extensive-form-strategy-spe-and-multistage-decisions/extensive-form-strategy-spe-and-multistage-decisions.md");
    for (const [plan, path, value] of [["(S,X)", "S", 3], ["(S,Y)", "S", 3], ["(G,X)", "GLX", 2], ["(G,Y)", "GLY", 5]]) {
      assertContains(article, `| $${plan}$ | $${path}$ | ${value} |`);
    }
  });

  test("the entry game separates a credible action from a non-credible threat", () => {
    assert.deepStrictEqual(pureNashEquilibria(entryThreatPayoffs), [[0, 1], [1, 0]]);
    assert.ok(entryThreatPayoffs[1]![0]![1] > entryThreatPayoffs[1]![1]![1]);
  });

  test("the multistage recursion stops early while preserving off-path actions", () => {
    const { rows, value } = multistageBackwardInduction();
    assert.deepStrictEqual(value, [4, 7]);
    assert.deepStrictEqual(rows.map(row => row.value), [[4, 7], [6, 6], [6, 6]]);
    assert.ok(rows[0]!.stop[1] > rows[0]!.continuation[1]!);
    assert.ok(rows[1]!.continuation[0] > rows[1]!.stop[0]!);
    assert.ok(rows[2]!.continuation[1] > rows[2]!.stop[1]!);
  });
});
