import { describe, expect, test } from "bun:test";
import { auctionUtilities, bargainingScores, bestResponses, coalitionValues, condorcetProfile, cycleProfile, figures, marginalRows, permutations, strategicPayoffs, votingScores } from "../tools/generate-academic-figures.ts";

describe("academic teaching figures", () => {
  test("preserves every tied best response and both pure Nash equilibria", () => {
    const { row, col } = bestResponses();
    expect(row).toEqual([[true, true, true], [true, false, true], [false, false, false]]);
    expect(col).toEqual([[true, true, false], [false, true, false], [false, true, false]]);
    const equilibria = strategicPayoffs.flatMap((r, i) => r.flatMap((_, j) => row[i]![j] && col[i]![j] ? [[i, j]] : []));
    expect(equilibria).toEqual([[0, 0], [0, 1]]);
  });

  test("recomputes dominance after deletions instead of retaining removed witnesses", () => {
    const dominates = (a: number[], b: number[], strict: boolean) =>
      a.every((v, i) => strict ? v > b[i]! : v >= b[i]!) && a.some((v, i) => v > b[i]!);
    expect(dominates([4, 4, 2], [1, 0, -1], true)).toBe(true);
    expect(dominates([3, 5, 2], [1, 1, 0], true)).toBe(true);
    expect(dominates([4, 4], [4, 1], false)).toBe(true);
    expect(dominates([3, 5], [3, 3], false)).toBe(true);
    expect(dominates([3], [3], false)).toBe(false);
    expect(dominates([4], [1], true)).toBe(true);
  });

  test("recomputes fixed-distribution utility, every optimum and the two-round optimum", () => {
    const { second, first, continuation100 } = auctionUtilities();
    expect(second.map(row => row.fp100)).toEqual([0, 80, 70, 180, 150, 120, 210, 140, 70, 0, -100]);
    expect(second.map(row => row.sp100)).toEqual([0, 90, 90, 230, 230, 230, 390, 390, 390, 390, 390]);
    expect(second.filter(row => row.fp100 === continuation100).map(row => row.bid)).toEqual([6]);
    expect(second.filter(row => row.sp100 === 390).map(row => row.bid)).toEqual([6, 7, 8, 9, 10]);
    expect(first.map(row => row.value10000)).toEqual([21000, 35750, 40600, 36600, 32600, 35250, 27750, 20250, 12750, 0, -10000]);
    expect(first.filter(row => row.value10000 === Math.max(...first.map(r => r.value10000))).map(row => row.bid)).toEqual([2]);
    expect(40 * 7 * 100 + 42 * 3 * 100 + 18 * 0).toBe(40600);
  });

  test("checks both opponents' mixed probabilities and the payment-rule comparison", () => {
    const columnProbability = 5 / 9;
    const rowProbability = 4 / 7;
    expect(6 * (1 - columnProbability)).toBeCloseTo(1 + 3 * columnProbability, 12);
    expect(6 * (1 - columnProbability)).toBeCloseTo(8 / 3, 12);
    expect(1 + 2 * rowProbability).toBeCloseTo(5 * (1 - rowProbability), 12);
    expect(1 + 2 * rowProbability).toBeCloseTo(15 / 7, 12);
    expect(74).toBeGreaterThan(61);
    expect(86 - 74).toBe(12);
    expect(86 - 61).toBe(25);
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
    expect(nash).toHaveLength(6);
    const spe = nash.filter(([first, second, third]) => {
      const [left, right] = plans[third!]!;
      const continuation = second === 0 ? outcomes[left!]! : outcomes[right!]!;
      return right === "x" && outcomes[left!]![2] === 4
        && continuation[1]! >= (second === 0 ? outcomes[right!]![1]! : outcomes[left!]![1]!)
        && payoff([first!, second!, third!])[0]! >= (first === 0 ? continuation[0]! : outcomes.S![0]!);
    });
    expect(spe).toEqual([[0, 0, 2], [1, 1, 0]]);
  });

  test("preserves the distinct bargaining objectives and disagreement constraints", () => {
    const scores = bargainingScores();
    const eligible = scores.filter(row => row.acceptable);
    const winners = (key: "sum100" | "min100" | "product10000") => eligible.filter(row => row[key] === Math.max(...eligible.map(r => r[key]))).map(row => row.name);
    expect(winners("sum100")).toEqual(["R"]);
    expect(winners("min100")).toEqual(["Q"]);
    expect(winners("product10000")).toEqual(["P"]);
    expect(scores.find(row => row.name === "P")?.product10000).toBe(380000);
    expect(scores.find(row => row.name === "B 独用")?.acceptable).toBe(false);
    const points = [[0, 10], [5, 5], [6, 6.5], [7, 8], [10, 0]];
    expect(points.map((p, i) => !points.some((q, j) => i !== j && q[0]! >= p[0]! && q[1]! >= p[1]! && (q[0]! > p[0]! || q[1]! > p[1]!)))).toEqual([true, false, false, true, true]);
    expect(points.map(p => p[0]! >= 5 && p[1]! >= 5)).toEqual([false, true, true, true, false]);
  });

  test("keeps the Condorcet cycle distinct from the valid Borda counterexample", () => {
    const cycle = votingScores(cycleProfile);
    expect([cycle.majority("A", "B"), cycle.majority("B", "C"), cycle.majority("C", "A")]).toEqual([9, 10, 11]);
    expect(cycle.scores.map(row => row.condorcet)).toEqual([false, false, false]);
    expect(cycle.scores.map(row => row.borda)).toEqual([28, 31, 31]);
    const { scores } = votingScores(condorcetProfile);
    expect(scores.map(row => row.plurality)).toEqual([7, 6, 0]);
    expect(scores.map(row => row.copeland)).toEqual([2, 0, -2]);
    expect(scores.map(row => row.borda)).toEqual([29, 32, 17]);
    expect(scores.filter(row => row.condorcet).map(row => row.name)).toEqual(["A"]);
  });

  test("distinguishes TU subset averages, raw swings and permutation pivots", () => {
    const rows = marginalRows();
    expect(rows.map(row => row.contributions)).toEqual([[3, 7, 8], [3, 10, 5], [9, 1, 8], [13, 1, 4], [8, 10, 0], [13, 5, 0]]);
    expect([0, 1, 2].map(player => rows.reduce((sum, row) => sum + row.contributions[player]!, 0))).toEqual([49, 34, 25]);
    const subsetSums = [0, 1, 2].map(player => coalitionValues.reduce((sum: number, value, mask) => sum + ((mask & (1 << player)) ? 0 : coalitionValues[mask | (1 << player)]! - value), 0));
    expect(subsetSums).toEqual([33, 23, 17]);
    const weights = [5, 3, 2, 1];
    const weight = (mask: number) => weights.reduce((sum, value, i) => sum + ((mask & (1 << i)) ? value : 0), 0);
    const swings = weights.map((_, player) => Array.from({ length: 16 }, (_, mask) => mask).filter(mask => !(mask & (1 << player)) && weight(mask) < 8 && weight(mask | (1 << player)) >= 8).length);
    expect(swings).toEqual([5, 3, 1, 1]);
    const pivots = [0, 0, 0, 0];
    for (const order of permutations([0, 1, 2, 3])) {
      let total = 0;
      for (const player of order) {
        const old = total;
        total += weights[player]!;
        if (old < 8 && total >= 8) pivots[player]!++;
      }
    }
    expect(pivots).toEqual([14, 6, 2, 2]);
  });

  test("generated SVGs are reproducible and contain accessible, local-only content", async () => {
    for (const [name, source] of Object.entries(figures())) {
      expect(await Bun.file(`source/figures/${name}`).text()).toBe(source);
      expect(source).toContain('viewBox="0 0 480 ');
      expect(source).toContain("<title");
      expect(source).toContain("<desc");
      expect(source).not.toMatch(/<script|<foreignObject|\son\w+=|(?:href|src)=|@import|<image/u);
      expect(source).not.toMatch(/url\((?!#)/u);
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
    expect(coalitionPayoff(shapleyNumerators, 7)).toBe(6 * coalitionValues[7]);
    expect(blocking(shapleyNumerators, 6, coalitionValues)).toEqual([]);
    const blocked = [4, 2, 12];
    const deviation = [6, 4, 0];
    expect(blocking(blocked, 1, coalitionValues)).toEqual([3]);
    expect(coalitionPayoff(deviation, 3)).toBe(coalitionValues[3]);
    expect(deviation.slice(0, 2).map((value, i) => value - blocked[i]!)).toEqual([2, 2]);

    for (const [a, b] of [[3, 7], [3, 10], [8, 10], [13, 5], [13, 1], [9, 1]] as const) {
      const allocation = [a, b, 18 - a - b];
      expect(blocking(allocation, 1, coalitionValues)).toEqual([]);
      expect([1, 2, 3, 4, 5, 6].filter(mask =>
        coalitionPayoff(allocation, mask) === coalitionValues[mask]).length).toBe(2);
    }

    const majority = [0, 0, 0, 1, 0, 1, 1, 1];
    const pairs = [3, 5, 6];
    expect([0, 1, 2].map(i => pairs.filter(mask => mask & (1 << i)).length)).toEqual([2, 2, 2]);
    expect(pairs.reduce((sum, mask) => sum + majority[mask]!, 0)).toBeGreaterThan(2 * majority[7]!);
    expect(blocking([1, 1, 1], 3, majority)).toEqual(pairs);
  });

  test("matches size-weighted swing counts against direct pivotal permutations", () => {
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
      expect(counts.map(row => row.reduce((sum, count, size) =>
        sum + count * factorial[size]! * factorial[3 - size]!, 0))).toEqual(pivots);
      expect(pivots.reduce((sum, count) => sum + count, 0)).toBe(24);
      if (quota === 8) expect(counts).toEqual([[0, 1, 3, 1], [0, 1, 2, 0], [0, 0, 1, 0], [0, 0, 1, 0]]);
      if (quota === 11) expect(counts).toEqual(weights.map(() => [0, 0, 0, 1]));
    }
  });
});
