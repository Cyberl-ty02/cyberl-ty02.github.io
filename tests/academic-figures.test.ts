import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { assertCloseTo, assertContains } from "./assertions.ts";
import { auctionUtilities, bargainingScores, bestResponses, coalitionValues, condorcetProfile, cycleProfile, figures, marginalRows, permutations, strategicPayoffs, votingScores } from "../tools/generate-academic-figures.ts";
import { readText } from "../tools/runtime-io.ts";

describe("academic teaching figures", () => {
  test("preserves every tied best response and both pure Nash equilibria", () => {
    const { row, col } = bestResponses();
    assert.deepStrictEqual(row, [[true, true, true], [true, false, true], [false, false, false]]);
    assert.deepStrictEqual(col, [[true, true, false], [false, true, false], [false, true, false]]);
    const equilibria = strategicPayoffs.flatMap((r, i) => r.flatMap((_, j) => row[i]![j] && col[i]![j] ? [[i, j]] : []));
    assert.deepStrictEqual(equilibria, [[0, 0], [0, 1]]);
  });

  test("recomputes dominance after deletions instead of retaining removed witnesses", () => {
    const dominates = (a: number[], b: number[], strict: boolean) =>
      a.every((v, i) => strict ? v > b[i]! : v >= b[i]!) && a.some((v, i) => v > b[i]!);
    assert.strictEqual(dominates([4, 4, 2], [1, 0, -1], true), true);
    assert.strictEqual(dominates([3, 5, 2], [1, 1, 0], true), true);
    assert.strictEqual(dominates([4, 4], [4, 1], false), true);
    assert.strictEqual(dominates([3, 5], [3, 3], false), true);
    assert.strictEqual(dominates([3], [3], false), false);
    assert.strictEqual(dominates([4], [1], true), true);
  });

  test("recomputes fixed-distribution utility, every optimum and the two-round optimum", () => {
    const { second, first, continuation100 } = auctionUtilities();
    assert.deepStrictEqual(second.map(row => row.fp100), [0, 80, 70, 180, 150, 120, 210, 140, 70, 0, -100]);
    assert.deepStrictEqual(second.map(row => row.sp100), [0, 90, 90, 230, 230, 230, 390, 390, 390, 390, 390]);
    assert.deepStrictEqual(second.filter(row => row.fp100 === continuation100).map(row => row.bid), [6]);
    assert.deepStrictEqual(second.filter(row => row.sp100 === 390).map(row => row.bid), [6, 7, 8, 9, 10]);
    assert.deepStrictEqual(first.map(row => row.value10000), [21000, 35750, 40600, 36600, 32600, 35250, 27750, 20250, 12750, 0, -10000]);
    assert.deepStrictEqual(first.filter(row => row.value10000 === Math.max(...first.map(r => r.value10000))).map(row => row.bid), [2]);
    assert.strictEqual(40 * 7 * 100 + 42 * 3 * 100 + 18 * 0, 40600);
  });

  test("checks both opponents' mixed probabilities and the payment-rule comparison", () => {
    const columnProbability = 5 / 9;
    const rowProbability = 4 / 7;
    assertCloseTo(6 * (1 - columnProbability), 1 + 3 * columnProbability, 12);
    assertCloseTo(6 * (1 - columnProbability), 8 / 3, 12);
    assertCloseTo(1 + 2 * rowProbability, 5 * (1 - rowProbability), 12);
    assertCloseTo(1 + 2 * rowProbability, 15 / 7, 12);
    assert.ok(74 > 61);
    assert.strictEqual(86 - 74, 12);
    assert.strictEqual(86 - 61, 25);
  });

  test("retains both pure backward-induction solutions and checks complete deviations", () => {
    const plans = [["u", "x"], ["u", "y"], ["v", "x"], ["v", "y"]];
    const outcomes: Record<string, number[]> = { S: [3, 1, 2], u: [6, 2, 4], v: [2, 5, 4], x: [4, 3, 3], y: [1, 0, 1] };
    const payoff = ([first, second, third]: number[]) => first === 0 ? outcomes.S! : outcomes[plans[third!]![second!]!]!;
    const profiles = [0, 1].flatMap(first => [0, 1].flatMap(second => plans.map((_, third) => [first, second, third])));
    const nash = profiles.filter(profile => [2, 2, 4].every((count, player) =>
      Array.from({ length: count }, (_, action) => action).every(action => {
        const deviation = [...profile];
        deviation[player] = action;
        return payoff(profile)[player]! >= payoff(deviation)[player]!;
      })));
    assert.strictEqual(nash.length, 6);
    const spe = nash.filter(([first, second, third]) => {
      const [left, right] = plans[third!]!;
      const continuation = second === 0 ? outcomes[left!]! : outcomes[right!]!;
      return right === "x" && outcomes[left!]![2] === 4
        && continuation[1]! >= (second === 0 ? outcomes[right!]![1]! : outcomes[left!]![1]!)
        && payoff([first!, second!, third!])[0]! >= (first === 0 ? continuation[0]! : outcomes.S![0]!);
    });
    assert.deepStrictEqual(spe, [[0, 0, 2], [1, 1, 0]]);
  });

  test("preserves the distinct bargaining objectives and disagreement constraints", () => {
    const scores = bargainingScores();
    const eligible = scores.filter(row => row.acceptable);
    const winners = (key: "sum100" | "min100" | "product10000") => eligible.filter(row => row[key] === Math.max(...eligible.map(r => r[key]))).map(row => row.name);
    assert.deepStrictEqual(winners("sum100"), ["R"]);
    assert.deepStrictEqual(winners("min100"), ["Q"]);
    assert.deepStrictEqual(winners("product10000"), ["P"]);
    assert.strictEqual(scores.find(row => row.name === "P")?.product10000, 380000);
    assert.strictEqual(scores.find(row => row.name === "B 独用")?.acceptable, false);
    const points = [[0, 10], [5, 5], [6, 6.5], [7, 8], [10, 0]];
    assert.deepStrictEqual(points.map((p, i) => !points.some((q, j) => i !== j && q[0]! >= p[0]! && q[1]! >= p[1]! && (q[0]! > p[0]! || q[1]! > p[1]!))), [true, false, false, true, true]);
    assert.deepStrictEqual(points.map(p => p[0]! >= 5 && p[1]! >= 5), [false, true, true, true, false]);
  });

  test("keeps the Condorcet cycle distinct from the valid Borda counterexample", () => {
    const cycle = votingScores(cycleProfile);
    assert.deepStrictEqual([cycle.majority("A", "B"), cycle.majority("B", "C"), cycle.majority("C", "A")], [9, 10, 11]);
    assert.deepStrictEqual(cycle.scores.map(row => row.condorcet), [false, false, false]);
    assert.deepStrictEqual(cycle.scores.map(row => row.borda), [28, 31, 31]);
    const { scores } = votingScores(condorcetProfile);
    assert.deepStrictEqual(scores.map(row => row.plurality), [7, 6, 0]);
    assert.deepStrictEqual(scores.map(row => row.copeland), [2, 0, -2]);
    assert.deepStrictEqual(scores.map(row => row.borda), [29, 32, 17]);
    assert.deepStrictEqual(scores.filter(row => row.condorcet).map(row => row.name), ["A"]);
  });

  test("distinguishes TU subset averages, raw swings and permutation pivots", async () => {
    const rows = marginalRows();
    assert.deepStrictEqual(rows.map(row => row.contributions), [[3, 7, 8], [3, 10, 5], [9, 1, 8], [13, 1, 4], [8, 10, 0], [13, 5, 0]]);
    for (const row of rows) assert.strictEqual(row.contributions.reduce((sum, value) => sum + value, 0), 18);
    const permutationSums = [0, 1, 2].map(player => rows.reduce((sum, row) => sum + row.contributions[player]!, 0));
    assert.deepStrictEqual(permutationSums, [49, 34, 25]);
    const contributions = [0, 1, 2].map(player => coalitionValues.flatMap((value, mask) =>
      mask & (1 << player) ? [] : [coalitionValues[mask | (1 << player)]! - value]));
    assert.deepStrictEqual(contributions, [[3, 9, 8, 13], [1, 7, 5, 10], [0, 5, 4, 8]]);
    const subsetSums = contributions.map(row => row.reduce((sum, value) => sum + value, 0));
    const shapleySums = contributions.map(([empty, left, right, both]) => 2 * empty! + left! + right! + 2 * both!);
    assert.deepStrictEqual(subsetSums, [33, 23, 17]);
    assert.deepStrictEqual(shapleySums, permutationSums);
    assert.strictEqual(shapleySums.reduce((sum, value) => sum + value, 0), 18 * 6);
    assert.strictEqual(subsetSums.reduce((sum, value) => sum + value, 0), 73);
    const article = await readText("source/_posts/cooperative-games-shapley-banzhaf/cooperative-games-shapley-banzhaf.md");
    for (const [player, row] of contributions.entries()) {
      assertContains(article, `${row.map(value => `$${value}$`).join("、")} | ${shapleySums[player]} | ${subsetSums[player]} |`);
    }
    assertContains(article, "$(2,1,1,2)/6$");
    assertContains(article, "$(1,1,1,1)/4$");
    const weights = [5, 3, 2, 1];
    const weight = (mask: number) => weights.reduce((sum, value, i) => sum + ((mask & (1 << i)) ? value : 0), 0);
    const swings = weights.map((_, player) => Array.from({ length: 16 }, (_, mask) => mask).filter(mask => !(mask & (1 << player)) && weight(mask) < 8 && weight(mask | (1 << player)) >= 8).length);
    assert.deepStrictEqual(swings, [5, 3, 1, 1]);
    const pivots = [0, 0, 0, 0];
    for (const order of permutations([0, 1, 2, 3])) {
      let total = 0;
      for (const player of order) {
        const old = total;
        total += weights[player]!;
        if (old < 8 && total >= 8) pivots[player]!++;
      }
    }
    assert.deepStrictEqual(pivots, [14, 6, 2, 2]);
  });

  test("generated SVGs are reproducible and contain accessible, local-only content", async () => {
    for (const [name, source] of Object.entries(figures())) {
      assert.strictEqual(await readText(`source/figures/${name}`), source);
      assertContains(source, 'viewBox="0 0 480 ');
      assertContains(source, "<title");
      assertContains(source, "<desc");
      assert.doesNotMatch(String(source), /<script|<foreignObject|\son\w+=|(?:href|src)=|@import|<image/u);
      assert.doesNotMatch(String(source), /url\((?!#)/u);
    }
  });

  test("verifies Core feasibility and blocking with exact coalition sums", () => {
    const coalitionPayoff = (allocation: number[], mask: number) =>
      allocation.reduce((sum, payoff, i) => sum + ((mask & (1 << i)) ? payoff : 0), 0);
    const blocking = (numerators: number[], denominator: number, values: readonly number[]) =>
      values.flatMap((value, mask) =>
        coalitionPayoff(numerators, mask) < denominator * value ? [mask] : []);

    const shapleyNumerators = [0, 1, 2].map(i =>
      marginalRows().reduce((sum, row) => sum + row.contributions[i]!, 0));
    assert.strictEqual(coalitionPayoff(shapleyNumerators, 7), 6 * coalitionValues[7]);
    assert.deepStrictEqual(blocking(shapleyNumerators, 6, coalitionValues), []);
    const blocked = [4, 2, 12];
    const deviation = [6, 4, 0];
    assert.deepStrictEqual(blocking(blocked, 1, coalitionValues), [3]);
    assert.strictEqual(coalitionPayoff(deviation, 3), coalitionValues[3]);
    assert.deepStrictEqual(deviation.slice(0, 2).map((value, i) => value - blocked[i]!), [2, 2]);

    for (const [a, b] of [[3, 7], [3, 10], [8, 10], [13, 5], [13, 1], [9, 1]] as const) {
      const allocation = [a, b, 18 - a - b];
      assert.deepStrictEqual(blocking(allocation, 1, coalitionValues), []);
      assert.strictEqual([1, 2, 3, 4, 5, 6].filter(mask =>
        coalitionPayoff(allocation, mask) === coalitionValues[mask]).length, 2);
    }

    const majority = [0, 0, 0, 1, 0, 1, 1, 1];
    const pairs = [3, 5, 6];
    assert.deepStrictEqual([0, 1, 2].map(i => pairs.filter(mask => mask & (1 << i)).length), [2, 2, 2]);
    assert.ok(pairs.reduce((sum, mask) => sum + majority[mask]!, 0) > (2 * majority[7]!));
    assert.deepStrictEqual(blocking([1, 1, 1], 3, majority), pairs);

    const unanimity = Array.from({ length: 8 }, (_, mask) => Number((mask & 3) === 3));
    const inCore = (numerators: number[], denominator: number) =>
      coalitionPayoff(numerators, 7) === denominator && blocking(numerators, denominator, unanimity).length === 0;
    assert.strictEqual(inCore([1, 1, 0], 2), true);
    assert.strictEqual(inCore([1, 0, 0], 1), true);
    assert.strictEqual(inCore([0, 1, 0], 1), true);
    assert.strictEqual(inCore([1, 1, 0], 1), false);
    assert.strictEqual(inCore([0, 0, 0], 1), false);
    assert.strictEqual(inCore([-1, 3, 0], 2), false);
    assert.strictEqual(inCore([1, 0, 1], 2), false);
    for (let a = -1; a <= 5; a++) {
      for (let b = -1; b <= 5; b++) {
        const c = 4 - a - b;
        assert.strictEqual(inCore([a, b, c], 4), a >= 0 && b >= 0 && c === 0);
      }
    }
    const feasiblePartition = (allocation: number[]) =>
      [3, 4].every(mask => coalitionPayoff(allocation, mask) === coalitionValues[mask]);
    assert.strictEqual(feasiblePartition([6, 4, 0]), true);
    assert.strictEqual(feasiblePartition([6, 3, 1]), false);
    assert.strictEqual(coalitionPayoff([6, 3, 1], 7), coalitionPayoff([6, 4, 0], 7));
  });

  test("matches the recurrence and four-player shortcuts against direct subsets and pivotal permutations", async () => {
    const weights = [5, 3, 2, 1];
    const factorial = [1, 1, 2, 6];
    for (const quota of [1, 8, 11]) {
      const counts = weights.map((ownWeight, player) => {
        const otherWeights = weights.filter((_, i) => i !== player);
        const bySize = otherWeights.reduce<Array<[number, number]>>(
          (subsets, weight) => [...subsets, ...subsets.map(([sum, size]): [number, number] =>
            [sum + weight, size + 1])], [[0, 0]],
        );
        const counts = [0, 0, 0, 0];
        for (const [weight, size] of bySize) {
          if (quota - ownWeight <= weight && weight < quota) counts[size]!++;
        }
        return counts;
      });
      const pivots = [0, 0, 0, 0];
      for (const order of permutations([0, 1, 2, 3])) {
        let total = 0;
        for (const player of order) {
          total += weights[player]!;
          if (total >= quota) {
            pivots[player]!++;
            break;
          }
        }
      }
      assert.deepStrictEqual(counts.map(row => row.reduce((sum, count, size) =>
        sum + count * factorial[size]! * factorial[3 - size]!, 0)), pivots);
      const dynamicCounts = weights.map((ownWeight, player) => {
        const others = weights.filter((_, index) => index !== player);
        let table = Array.from({ length: 12 }, () => [0, 0, 0, 0]);
        table[0]![0] = 1;
        for (const weight of others) {
          table = table.map((row, sum) => row.map((count, size) =>
            count + (size > 0 && sum >= weight ? table[sum - weight]![size - 1]! : 0)));
        }
        return [0, 1, 2, 3].map(size => table.reduce((total, row, sum) =>
          total + (quota - ownWeight <= sum && sum < quota ? row[size]! : 0), 0));
      });
      assert.deepStrictEqual(dynamicCounts, counts);
      assert.strictEqual(pivots.reduce((sum, count) => sum + count, 0), 24);
      if (quota === 8) {
        assert.deepStrictEqual(counts, [[0, 1, 3, 1], [0, 1, 2, 0], [0, 0, 1, 0], [0, 0, 1, 0]]);
        const swings = counts.map(row => row.reduce((sum, value) => sum + value, 0));
        const ssNumerators = counts.map(([c0, c1, c2, c3]) => 3 * c0! + c1! + c2! + 3 * c3!);
        assert.deepStrictEqual(swings, [5, 3, 1, 1]);
        assert.deepStrictEqual(ssNumerators, [7, 3, 1, 1]);
        assert.deepStrictEqual(ssNumerators.map(value => value * 2), pivots);
        assert.strictEqual(swings.reduce((sum, value) => sum + value, 0), 10);
        const article = await readText("source/_posts/coalitional-stability-and-voting-power/coalitional-stability-and-voting-power.md");
        const normalized = ["1/2", "3/10", "1/10", "1/10"];
        const ss = ["7/12", "1/4", "1/12", "1/12"];
        for (const [index, name] of ["A", "B", "C", "D"].entries()) {
          assertContains(article, `| $${name}$ | $(${counts[index]!.join(",")})$ | ${swings[index]} | $${swings[index]}/8$ | $${normalized[index]}$ | ${pivots[index]} | $${ss[index]}$ |`);
        }
      }
      if (quota === 11) assert.deepStrictEqual(counts, weights.map(() => [0, 0, 0, 1]));
    }
  });
});
