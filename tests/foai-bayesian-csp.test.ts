import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { assertContains } from "./assertions.ts";
import { figures } from "../tools/generate-academic-figures.ts";
import { readText } from "../tools/runtime-io.ts";

const probabilityDenominator = 1_000_000;

function dProbabilityNumerator(x: number, y: number, d: number): number {
  const conditioned = x === 1 && y === 1 ? 90 : x === 1 && y === 0 ? 60 : x === 0 && y === 1 ? 50 : 10;
  return d === 1 ? conditioned : 100 - conditioned;
}

function hProbabilityNumerator(d: number, h: number): number {
  if (d === 1) return h === 1 ? 75 : 25;
  return h === 1 ? 5 : 95;
}

function jointNumerator(x: number, y: number, d: number, h: number): number {
  const xNumerator = x === 1 ? 2 : 8;
  const yNumerator = y === 1 ? 3 : 7;
  return xNumerator * yNumerator * dProbabilityNumerator(x, y, d) * hProbabilityNumerator(d, h);
}

function enumerateJoint(): ReadonlyMap<string, number> {
  const result = new Map<string, number>();
  for (const x of [0, 1]) {
    for (const y of [0, 1]) {
      for (const d of [0, 1]) {
        for (const h of [0, 1]) {
          result.set(`${x}${y}${d}${h}`, jointNumerator(x, y, d, h));
        }
      }
    }
  }
  return result;
}

function sumWhere(
  table: ReadonlyMap<string, number>,
  predicate: (x: number, y: number, d: number, h: number) => boolean,
): number {
  let total = 0;
  for (const x of [0, 1]) {
    for (const y of [0, 1]) {
      for (const d of [0, 1]) {
        for (const h of [0, 1]) {
          if (predicate(x, y, d, h)) total += table.get(`${x}${y}${d}${h}`)!;
        }
      }
    }
  }
  return total;
}

function satisfiesDifferent(value: number, other: number): boolean {
  return value !== other;
}

function arcConsistent(
  domains: ReadonlyMap<string, readonly number[]>,
  edges: ReadonlyArray<readonly [string, string]>,
): boolean {
  return edges.every(([left, right]) =>
    domains.get(left)!.every(value =>
      domains.get(right)!.some(other => satisfiesDifferent(value, other))));
}

describe("FOAI Bayesian network exact enumeration", () => {
  const table = enumerateJoint();

  test("enumerates all 16 joint cells and checks every row and the total", () => {
    assert.strictEqual(table.size, 16);
    const expected = new Map<string, number>([
      ["1111", 40500], ["1110", 13500], ["1101", 300], ["1100", 5700],
      ["1011", 63000], ["1010", 21000], ["1001", 2800], ["1000", 53200],
      ["0111", 90000], ["0110", 30000], ["0101", 6000], ["0100", 114000],
      ["0011", 42000], ["0010", 14000], ["0001", 25200], ["0000", 478800],
    ]);
    assert.deepStrictEqual([...table.entries()].sort(), [...expected.entries()].sort());
    assert.deepStrictEqual(
      [[1, 1], [1, 0], [0, 1], [0, 0]].map(([x, y]) =>
        sumWhere(table, (xx, yy) => xx === x && yy === y)),
      [60000, 140000, 240000, 560000],
    );
    for (const x of [0, 1]) {
      for (const y of [0, 1]) {
        let row = 0;
        for (const d of [0, 1]) {
          for (const h of [0, 1]) row += table.get(`${x}${y}${d}${h}`)!;
        }
        assert.strictEqual(row, jointNumerator(x, y, 1, 1) + jointNumerator(x, y, 1, 0)
          + jointNumerator(x, y, 0, 1) + jointNumerator(x, y, 0, 0));
      }
    }
    assert.strictEqual(sumWhere(table, () => true), probabilityDenominator);
  });

  test("derives marginals, posteriors and failure of conditional independence", () => {
    const pD = sumWhere(table, (_, __, d) => d === 1);
    const pH = sumWhere(table, (_, __, ___, h) => h === 1);
    const pDH = sumWhere(table, (_, __, d, h) => d === 1 && h === 1);
    const pXD = sumWhere(table, (x, _, d) => x === 1 && d === 1);
    const pYD = sumWhere(table, (_, y, d) => y === 1 && d === 1);
    const pXYD = sumWhere(table, (x, y, d) => x === 1 && y === 1 && d === 1);
    const pX = sumWhere(table, (x) => x === 1);

    assert.deepStrictEqual([pX, pD, pH, pDH, pXD, pYD, pXYD], [200000, 314000, 269800, 235500, 138000, 174000, 54000]);
    assert.strictEqual(pD, 314000);
    assert.strictEqual(pH, 269800);
    assert.strictEqual(pDH, 235500);
    assert.strictEqual(pXD * 100, 69 * pX);
    assert.strictEqual(pXD * 157, 69 * pD);
    assert.strictEqual(pXYD * pD, 54000 * 314000);
    assert.strictEqual(pXYD * pD, 16956000000);
    assert.strictEqual(pXD * pYD, 24012000000);
    assert.strictEqual(pXYD * pD === pXD * pYD, false);
    assert.strictEqual(pXYD * pD < pYD * pXD, true);
  });

  test("checks the graph-specific marginal and explaining-away equalities", () => {
    const total = probabilityDenominator;
    const pX = 200000;
    const pY = 300000;
    const pXY = pX * pY / total;
    assert.strictEqual(pXY, 60000);
    const pXGivenD = 138000 / 314000;
    const pYGivenD = 174000 / 314000;
    const pXYGivenD = 54000 / 314000;
    const pXGivenDY = 54000 / 174000;
    assert.strictEqual(Math.abs(pXGivenD * pYGivenD - pXYGivenD) > 0.05, true);
    assert.strictEqual(pXGivenDY < pXGivenD, true);
    assert.strictEqual(pXY * total, pX * pY);
  });
});

describe("FOAI CSP domains and arc consistency", () => {
  const edges = [["U", "V"], ["V", "U"], ["V", "W"], ["W", "V"], ["W", "Z"], ["Z", "W"]] as const;

  function allAssignments(domains: ReadonlyMap<string, readonly number[]>): number[][] {
    const result: number[][] = [];
    for (const u of domains.get("U")!) {
      for (const v of domains.get("V")!) {
        for (const w of domains.get("W")!) {
          for (const z of domains.get("Z")!) result.push([u, v, w, z]);
        }
      }
    }
    return result;
  }

  test("enumerates the schedule and finds exactly two solutions when V is fixed to one", () => {
    const domains = new Map<string, readonly number[]>([
      ["U", [1, 2]], ["V", [1, 2]], ["W", [1, 2]], ["Z", [1, 2, 3]],
    ]);
    const solutions = allAssignments(domains).filter(([u, v, w, z]) =>
      u !== v && v !== w && w !== z);
    assert.deepStrictEqual(solutions, [
      [1, 2, 1, 2],
      [1, 2, 1, 3],
      [2, 1, 2, 1],
      [2, 1, 2, 3],
    ]);
    const fixedVOne = solutions.filter(([, v]) => v === 1);
    assert.strictEqual(fixedVOne.length, 2);
    assert.deepStrictEqual(fixedVOne, [[2, 1, 2, 1], [2, 1, 2, 3]]);
  });

  test("reproduces MRV, degree tie-break, LCV choice and both arc directions", () => {
    const domains = new Map<string, readonly number[]>([
      ["U", [1, 2]], ["V", [1, 2]], ["W", [1, 2]], ["Z", [1, 2, 3]],
    ]);
    const mrv = [...domains.entries()]
      .filter(([, values]) => values.length === Math.min(...[...domains.values()].map(v => v.length)))
      .map(([name]) => name);
    assert.deepStrictEqual(mrv, ["U", "V", "W"]);
    const assignedDegree: Record<string, number> = { U: 1, V: 2, W: 2, Z: 1 };
    const degreeBest = mrv.filter(name => assignedDegree[name] === Math.max(...mrv.map(n => assignedDegree[n]!)));
    assert.deepStrictEqual(degreeBest, ["V", "W"]);
    assert.strictEqual([...degreeBest].sort()[0], "V");

    const nextDomains = new Map<string, readonly number[]>([
      ["U", [2]], ["V", [1]], ["W", [2]], ["Z", [1, 2, 3]],
    ]);
    assert.strictEqual(arcConsistent(domains, edges), true);
    const losses = [1, 2].map(v => {
      const uLoss = 2 - domains.get("U")!.filter(value => value !== v).length;
      const wLoss = 2 - domains.get("W")!.filter(value => value !== v).length;
      return uLoss + wLoss;
    });
    assert.deepStrictEqual(losses, [2, 2]);
    assert.strictEqual(losses[0], Math.min(...losses));

    const revisedZ = nextDomains.get("Z")!.filter(value => value !== 2);
    assert.deepStrictEqual(revisedZ, [1, 3]);
    const revisedW = domains.get("W")!.filter(value =>
      domains.get("Z")!.some(other => value !== other));
    assert.deepStrictEqual(revisedW, [1, 2]);
    assert.deepStrictEqual(nextDomains.get("W"), [2]);
    const afterRevision = new Map(nextDomains);
    afterRevision.set("Z", revisedZ);
    assert.strictEqual(arcConsistent(afterRevision, edges), true);
  });

  test("shows triangle two-colouring is arc-consistent but has no solution", () => {
    const domains = new Map<string, readonly number[]>([
      ["A", [0, 1]], ["B", [0, 1]], ["C", [0, 1]],
    ]);
    const triangle = [["A", "B"], ["B", "A"], ["B", "C"], ["C", "B"], ["C", "A"], ["A", "C"]] as const;
    assert.strictEqual(arcConsistent(domains, triangle), true);
    const assignments: number[][] = [];
    for (const a of domains.get("A")!) {
      for (const b of domains.get("B")!) {
        for (const c of domains.get("C")!) assignments.push([a, b, c]);
      }
    }
    assert.strictEqual(assignments.length, 8);
    assert.strictEqual(assignments.filter(([a, b, c]) => a !== b && b !== c && c !== a).length, 0);
  });
});

describe("FOAI article and figure integration", () => {
  test("publishes both figures with accessible metadata and claims", () => {
    const bayes = figures()["bayesian-network-d-separation.svg"]!;
    const csp = figures()["csp-ac3-domain-revision.svg"]!;
    assertContains(bayes, "Conditioning on a common effect can");
    assertContains(bayes, "make independent causes dependent.");
    assertContains(bayes, "evidence: D = 1");
    assertContains(csp, "A value is removed only if it has no supporting");
    assertContains(csp, "value in the neighbouring domain.");
    assertContains(csp, "箭头 Z → W");
  });

  test("links the focused articles from the knowledge index and originals", async () => {
    const index = await readText("source/knowledge/index.md");
    for (const anchor of [
      "#已知结果后还能把两个原因直接相乘吗",
      "#联合概率表为什么没有加到一",
      "#修订弧时到底删哪一边",
      "#所有弧都一致为什么仍可能无解",
    ]) {
      assertContains(index, anchor);
    }
    const probability = await readText("source/_posts/probability-bayesian-classification/probability-bayesian-classification.md");
    const search = await readText("source/_posts/ai-search-reasoning-notes/ai-search-reasoning-notes.md");
    assertContains(probability, "/posts/bayesian-networks-d-separation/bayesian-networks-d-separation/");
    assertContains(search, "/posts/constraint-satisfaction-ac3-backtracking/constraint-satisfaction-ac3-backtracking/");
    const bayesPost = await readText("source/_posts/bayesian-networks-d-separation/bayesian-networks-d-separation.md");
    const cspPost = await readText("source/_posts/constraint-satisfaction-ac3-backtracking/constraint-satisfaction-ac3-backtracking.md");
    assertContains(bayesPost, "/figures/bayesian-network-d-separation.svg");
    assertContains(cspPost, "/figures/csp-ac3-domain-revision.svg");
    assertContains(bayesPost, "## 已知结果后还能把两个原因直接相乘吗");
    assertContains(cspPost, "## 修订弧时到底删哪一边");
  });
});
