import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { assertContains, assertNotContains } from "./assertions.ts";
import { readText } from "../tools/runtime-io.ts";

import {
  discreteCoordinationBestResponse,
  discreteCoordinationPayoff,
  multipleSpeOutcomes,
  symmetricCoordinationPayoffs,
} from "../tools/generate-academic-figures.ts";

type Payoff = readonly [number, number];

function coordinationPayoff(
  own: number,
  opponent: number,
  b: number,
  c: number,
  a = 0,
): number {
  const shared = Math.min(own, opponent);
  return a + b * shared - c * (own - shared);
}

function bestActions(
  actions: readonly number[],
  payoff: (action: number) => number,
): number[] {
  const values = actions.map(payoff);
  const maximum = Math.max(...values);
  return actions.filter((_, index) => values[index] === maximum);
}

describe("IA exam-review mathematics", () => {
  test("discrete coordination has exactly the diagonal pure equilibria", () => {
    for (const n of [2, 3, 4, 5, 6]) {
      const actions = Array.from({ length: n }, (_, index) => index + 1);
      for (const [b, c] of [[2, 1], [1, 2], [3, 4]] as const) {
        for (const k of actions) {
          const independent = bestActions(
            actions,
            action => coordinationPayoff(action, k, b, c),
          );
          assert.deepStrictEqual(independent, [k]);
          assert.deepStrictEqual(discreteCoordinationBestResponse(k, n, b, c, 0), [k]);
          assert.deepStrictEqual(bestActions(actions, action =>
              discreteCoordinationPayoff(action, k, b, c, 0)), [k]);
        }

        for (const own of actions) {
          for (const opponent of actions) {
            const rowBest = bestActions(
              actions,
              action => coordinationPayoff(action, opponent, b, c),
            );
            const columnBest = bestActions(
              actions,
              action => coordinationPayoff(action, own, b, c),
            );
            const isNash =
              rowBest.includes(own) && columnBest.includes(opponent);
            assert.strictEqual(isNash, own === opponent);
          }
        }
      }
    }
  });

  test("symmetric coordination has two pure and one interior equilibrium", () => {
    const independentMatrix = [
      [[6, 6], [6, 3]],
      [[3, 6], [8, 8]],
    ] as const;
    assert.deepStrictEqual(symmetricCoordinationPayoffs, independentMatrix);
    assert.deepStrictEqual(symmetricCoordinationPayoffs[1][1], [8, 8]);
    assert.strictEqual(symmetricCoordinationPayoffs[0][1][0], 6);
    assert.strictEqual(symmetricCoordinationPayoffs[1][0][1], 6);
    assert.deepStrictEqual(symmetricCoordinationPayoffs[0][0], [6, 6]);
    assert.strictEqual(symmetricCoordinationPayoffs[1][0][0], 3);
    assert.strictEqual(symmetricCoordinationPayoffs[0][1][1], 3);

    const rowA = 6;
    const rowB = (q: number) => 8 - 5 * q;
    const columnA = 6;
    const columnB = (p: number) => 8 - 5 * p;

    assert.strictEqual(rowA, rowB(2 / 5));
    assert.strictEqual(columnA, columnB(2 / 5));
    assert.ok(rowA > rowB(0.5));
    assert.ok(columnA > columnB(0.5));

    const candidates = [
      [0, 0],
      [2 / 5, 2 / 5],
      [1, 1],
    ] as const;

    for (const [p, q] of candidates) {
      const rowPayoffs = [rowA, rowB(q)];
      const columnPayoffs = [columnA, columnB(p)];
      const rowMaximum = Math.max(...rowPayoffs);
      const columnMaximum = Math.max(...columnPayoffs);
      const rowSupport = p === 0 ? [1] : p === 1 ? [0] : [0, 1];
      const columnSupport = q === 0 ? [1] : q === 1 ? [0] : [0, 1];
      assert.strictEqual(rowSupport.every(action => rowPayoffs[action] === rowMaximum), true);
      assert.strictEqual(columnSupport.every(action => columnPayoffs[action] === columnMaximum), true);
    }

    // Boundary support check: a pure q forces a unique pure p, and vice versa.
    assert.ok(rowA > rowB(1));
    assert.ok(rowB(0) > rowA);
    assert.ok(columnA > columnB(1));
    assert.ok(columnB(0) > columnA);
    assert.strictEqual(rowB(2 / 5), 6);
    assert.strictEqual(columnB(2 / 5), 6);
  });

  test("the two-subgame tree has exactly two pure SPE and no additional NE", () => {
    const outcomes = {
      LX: [4, 2],
      LY: [1, 2],
      RX: [2, 3],
      RY: [5, 0],
    } as const;
    assert.deepStrictEqual(multipleSpeOutcomes, outcomes);

    type P1Action = "L" | "R";
    type P2Action = "X" | "Y";
    type P2Plan = readonly [P2Action, P2Action];

    const payoffFor = (p1: P1Action, p2: P2Plan): Payoff =>
      p1 === "L"
        ? p2[0] === "X" ? outcomes.LX : outcomes.LY
        : p2[1] === "X" ? outcomes.RX : outcomes.RY;

    const p2Actions: readonly P2Action[] = ["X", "Y"];
    const p1Plans: readonly P1Action[] = ["L", "R"];
    const p2Plans: readonly P2Plan[] = p2Actions.flatMap(left =>
      p2Actions.map(right => [left, right] as const));
    const pureNE: string[] = [];
    const pureSPE: string[] = [];

    for (const p1 of p1Plans) {
      for (const p2 of p2Plans) {
        const current = payoffFor(p1, p2);
        // Ordinary NE fixes each opponent's complete plan and enumerates the
        // current player's complete plans, replaying each deviation from the root.
        const p1Payoffs = p1Plans.map(plan => payoffFor(plan, p2)[0]);
        const p2Payoffs = p2Plans.map(plan => payoffFor(p1, plan)[1]);
        const isNE =
          p1Payoffs.every(payoff => payoff <= current[0]) &&
          p2Payoffs.every(payoff => payoff <= current[1]);

        // SPE retains the whole-game NE condition and additionally checks
        // both proper subgames rooted after L and R.
        const p2BestAtLeft = p2Actions.every(action => {
          const candidate = p2[0] === "X" ? outcomes.LX[1] : outcomes.LY[1];
          const deviation = action === "X" ? outcomes.LX[1] : outcomes.LY[1];
          return deviation <= candidate;
        });
        const p2BestAtRight = p2Actions.every(action => {
          const candidate = p2[1] === "X" ? outcomes.RX[1] : outcomes.RY[1];
          const deviation = action === "X" ? outcomes.RX[1] : outcomes.RY[1];
          return deviation <= candidate;
        });
        const isSPE =
          isNE &&
          p2BestAtLeft &&
          p2BestAtRight;
        const label = `${p1},${p2[0]}${p2[1]}`;
        if (isNE) pureNE.push(label);
        if (isSPE) pureSPE.push(label);
      }
    }

    assert.deepStrictEqual(pureNE, ["L,XX", "R,YX"]);
    assert.deepStrictEqual(pureSPE, ["L,XX", "R,YX"]);
  });

  test("second-price auction table uses unconditional EP and exact EU", () => {
    const value = 10;
    const mass = [[7, 10], [8, 20], [9, 30], [10, 25], [11, 15]] as const;
    const rows: { bid: number; f: number; ep: number; eu: number }[] = [];

    for (let bid = 0; bid <= 12; bid += 1) {
      let f = 0;
      let ep = 0;
      let eu = 0;
      for (const [opponent, probability] of mass) {
        if (opponent < bid) {
          f += probability;
          ep += opponent * probability;
          eu += (value - opponent) * probability;
        }
      }
      assert.strictEqual(ep + eu, value * f);
      rows.push({ bid, f, ep, eu });
    }

    assert.deepStrictEqual(rows.find(row => row.bid === 10), {
      bid: 10,
      f: 60,
      ep: 500,
      eu: 100,
    });
    assert.deepStrictEqual(rows.find(row => row.bid === 11), {
      bid: 11,
      f: 85,
      ep: 750,
      eu: 100,
    });
    assert.deepStrictEqual(rows.find(row => row.bid === 12), {
      bid: 12,
      f: 100,
      ep: 915,
      eu: 85,
    });
    assert.deepStrictEqual(rows.filter(row => row.eu === 100).map(row => row.bid), [10, 11]);

    // If ties favor the bidder, the winning event and payment change as well.
    const favorableAtTen = mass
      .filter(([opponent]) => opponent <= 10)
      .reduce(
        (total, [opponent, probability]) => ({
          f: total.f + probability,
          ep: total.ep + opponent * probability,
          eu: total.eu + (value - opponent) * probability,
        }),
        { f: 0, ep: 0, eu: 0 },
      );
    assert.deepStrictEqual(favorableAtTen, { f: 85, ep: 750, eu: 100 });
  });

  test("two-round continuation value and all 121 quote pairs reconcile", () => {
    const firstMass = [[0, 25], [1, 15], [4, 35], [8, 25]] as const;
    const secondMass = [[0, 10], [2, 20], [5, 40], [9, 30]] as const;
    const continuationNumeratorPerFailurePercent = 21;
    const exactTotals: number[] = [];

    for (let bid = 0; bid <= 10; bid += 1) {
      const winPercent = firstMass
        .filter(([opponent]) => opponent < bid)
        .reduce((sum, [, probability]) => sum + probability, 0);
      const total =
        winPercent * (9 - bid) * 10 +
        (100 - winPercent) * continuationNumeratorPerFailurePercent;
      exactTotals.push(total);
      assert.strictEqual(total, winPercent * (9 - bid) * 10 +
        (100 - winPercent) * continuationNumeratorPerFailurePercent);
    }
    assert.deepStrictEqual(exactTotals, [
      2100, 3575, 4060, 3660, 3260, 3525, 2775, 2025, 1275, 0, -1000,
    ]);

    let maximum = -Infinity;
    const maximizingPairs: [number, number][] = [];
    for (let firstBid = 0; firstBid <= 10; firstBid += 1) {
      const firstWinPercent = firstMass
        .filter(([opponent]) => opponent < firstBid)
        .reduce((sum, [, probability]) => sum + probability, 0);
      for (let secondBid = 0; secondBid <= 10; secondBid += 1) {
        const secondWinPercent = secondMass
          .filter(([opponent]) => opponent < secondBid)
          .reduce((sum, [, probability]) => sum + probability, 0);
        // Common denominator 10,000 preserves every exact integer event.
        const total =
          firstWinPercent * (9 - firstBid) * 100 +
          (100 - firstWinPercent) *
            (9 - secondBid) *
            secondWinPercent;
        if (total > maximum) {
          maximum = total;
          maximizingPairs.splice(0, maximizingPairs.length, [
            firstBid,
            secondBid,
          ]);
        } else if (total === maximum) {
          maximizingPairs.push([firstBid, secondBid]);
        }
      }
    }
    assert.strictEqual(maximum, 40600);
    assert.deepStrictEqual(maximizingPairs, [[2, 6]]);
  });
});

describe("IA exam-review article consistency", () => {
  const files = [
    "source/_posts/best-response-correspondence-and-equilibrium-structures/best-response-correspondence-and-equilibrium-structures.md",
    "source/_posts/game-theory-mixed-strategies-auctions/game-theory-mixed-strategies-auctions.md",
    "source/_posts/extensive-form-strategy-spe-and-multistage-decisions/extensive-form-strategy-spe-and-multistage-decisions.md",
    "source/_posts/auction-mechanisms-equilibrium-sequential-decisions/auction-mechanisms-equilibrium-sequential-decisions.md",
    "source/_posts/strategic-games-nash-equilibrium/strategic-games-nash-equilibrium.md",
  ] as const;

  test("wrapped teaching tables are balanced and never capture later headings", async () => {
    for (const path of files) {
      const text = await readText(path);
      let wrapperOpen = false;
      for (const line of text.split(/\r?\n/u)) {
        if (line.startsWith('<div class="study-table-scroll"')) {
          assert.strictEqual(wrapperOpen, false);
          wrapperOpen = true;
        } else if (line === "</div>") {
          assert.strictEqual(wrapperOpen, true);
          wrapperOpen = false;
        } else if (/^#{1,6}\s/u.test(line)) {
          assert.strictEqual(wrapperOpen, false);
        }
      }
      assert.strictEqual(wrapperOpen, false);
    }
  });

  test("all five articles contain their new methods and figures", async () => {
    const bestResponse = await readText(files[0]);
    assertContains(bestResponse, "## 离散协调博弈：匹配对手行动是唯一最佳回应");
    assertContains(bestResponse, "/figures/discrete-coordination-best-response.svg");
    assertContains(bestResponse, "选少了，共同收益下降");
    assertContains(bestResponse, "#候选完整策略怎样逐个子博弈检查");
    assert.strictEqual(bestResponse.split("#候选完整策略怎样逐个子博弈检查").length - 1, 1);

    const mixed = await readText(files[1]);
    assertContains(mixed, "## 协调博弈的对角线不是整条混合均衡集合");
    assertContains(mixed, "/figures/mixed-coordination-indifference.svg");
    assertContains(mixed, "/figures/mixed-coordination-probability-space.svg");
    assertContains(mixed, "\\left(\\frac25,\\frac25\\right)");
    assertContains(mixed, "#给定分布比较两种支付机制的最优报价");
    assertContains(mixed, "任一方单独改选 $A$ 都会从 8 降到 6");
    assertContains(mixed, "任一方单独改选 $B$ 都会从 6 降到 3");
    assertNotContains(mixed, "从 8 降到 3");

    const extensive = await readText(files[2]);
    assertContains(extensive, "## 候选完整策略怎样逐个子博弈检查");
    assertContains(extensive, "/figures/multiple-spe-equilibria.svg");
    assertContains(extensive, "\\bigl(L,(X,X)\\bigr)");
    assertContains(extensive, "\\bigl(R,(Y,X)\\bigr)");
    assertContains(extensive, "完整策略在所有子博弈（包括整个原博弈）中都构成 NE");
    assertContains(extensive, "The complete strategy profile must be a Nash equilibrium in every subgame");
    assertNotContains(extensive, "At every proper subgame");

    const auction = await readText(files[3]);
    assertContains(auction, "### 二价拍卖的独立五列速算与全部最优报价");
    assertContains(auction, "| 10 | 0.60 | 5.00 | 1.00 | 6.00 |");
    assertContains(auction, "| 11 | 0.85 | 7.50 | 1.00 | 8.50 |");
    assertContains(auction, "报价 11 额外覆盖");
    assertContains(auction, "失败分支贡献 $(1-F_1)W$");
    assertContains(auction, "也就是平局对自身不利，因此");
    assertContains(auction, "若改为平局优先自身或随机破平");
    assertNotContains(auction, "若平局对自身不利或平局时随机");

    const strategic = await readText(files[4]);
    assertContains(strategic, "### 先确认比较的是哪一位玩家的收益");
    assertContains(strategic, "| $U$ | $(5,1)$ | $(4,1)$ |");
    assertContains(strategic, "## 考场书写：精确值、舍入与多解");

    const index = await readText("source/knowledge/index.md");
    assertContains(index, "### 题型到第一反应");
    assertContains(index, "| Sequential Auction |");
    assertContains(index, "| Strategy Profile |");
    assertContains(index, "所有子博弈（包括整个原博弈）");
    assertNotContains(index, "每个适当子博弈都满足 NE");
  });
});
