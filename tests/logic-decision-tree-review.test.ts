import { describe, test } from "node:test";
import assert from "node:assert/strict";

import { assertContains, assertNotContains } from "./assertions.ts";
import { readText } from "../tools/runtime-io.ts";

type TruthRow = readonly [boolean, boolean, boolean, boolean, boolean, boolean, boolean];

const implication = (left: boolean, right: boolean) => !left || right;
const biconditional = (left: boolean, right: boolean) => left === right;
const bit = (value: boolean) => (value ? 1 : 0);

function tableRows(source: string, header: string, columns: number): number[][] {
  const start = source.indexOf(header);
  assert.ok(start >= 0, `Missing table header: ${header}`);
  const end = source.indexOf("\n\n", start);
  const table = source.slice(start, end);
  const rowPattern = new RegExp(
    "^\\| " + Array.from({ length: columns }, () => "([01])").join(" \\| ") + " \\|$",
    "gm",
  );
  return [...table.matchAll(rowPattern)].map((match) =>
    match.slice(1).map((value) => Number(value))
  );
}

function satisfiable(clauses: readonly (readonly number[])[]): boolean {
  const variables = [...new Set(clauses.flat().map((literal) => Math.abs(literal)))];
  return Array.from({ length: 2 ** variables.length }, (_, mask) =>
    clauses.every((clause) => clause.some((literal) => {
      const index = variables.indexOf(Math.abs(literal));
      const value = ((mask >> index) & 1) === 1;
      return literal > 0 ? value : !value;
    }))
  ).some(Boolean);
}

function isTautology(clause: readonly number[]): boolean {
  return clause.some((literal) => clause.includes(-literal));
}

function normalizeClause(clause: readonly number[]): number[] {
  return [...new Set(clause)].sort((left, right) => left - right);
}

function resolveOnePair(
  left: readonly number[],
  right: readonly number[],
  literal: number,
): number[] {
  assert.ok(left.includes(literal), `Left clause must contain ${literal}`);
  assert.ok(right.includes(-literal), `Right clause must contain ${-literal}`);
  return normalizeClause([
    ...left.filter((value) => value !== literal),
    ...right.filter((value) => value !== -literal),
  ]);
}

function resolutionClosure(initial: readonly (readonly number[])[]) {
  const clauses: number[][] = [];
  const seen = new Set<string>();
  const add = (clause: readonly number[]) => {
    const normalized = normalizeClause(clause);
    const key = normalized.join(",");
    if (seen.has(key)) return false;
    seen.add(key);
    clauses.push(normalized);
    return true;
  };
  initial.forEach(add);
  for (let leftIndex = 0; leftIndex < clauses.length; leftIndex++) {
    for (let rightIndex = leftIndex + 1; rightIndex < clauses.length; rightIndex++) {
      const left = clauses[leftIndex]!;
      const right = clauses[rightIndex]!;
      for (const literal of left) {
        if (!right.includes(-literal)) continue;
        const resolvent = resolveOnePair(left, right, literal);
        if (!isTautology(resolvent)) add(resolvent);
      }
    }
  }
  return clauses;
}

type BinaryTest = {
  readonly name: string;
  readonly predicate: (rowIndex: number) => boolean;
};

function minimumBinaryNodes(
  labels: readonly string[],
  tests: readonly BinaryTest[],
): number {
  const memo = new Map<number, number>();
  const solve = (mask: number): number => {
    const rows = labels.flatMap((_, index) => mask & (1 << index) ? [index] : []);
    if (new Set(rows.map((index) => labels[index])).size <= 1) return 1;
    const cached = memo.get(mask);
    if (cached !== undefined) return cached;
    let best = Number.POSITIVE_INFINITY;
    for (const test of tests) {
      const yes = rows.filter((index) => test.predicate(index));
      const no = rows.filter((index) => !test.predicate(index));
      if (yes.length === 0 || no.length === 0) continue;
      const yesMask = yes.reduce((sum, index) => sum | (1 << index), 0);
      const noMask = no.reduce((sum, index) => sum | (1 << index), 0);
      best = Math.min(best, 1 + solve(yesMask) + solve(noMask));
    }
    assert.ok(Number.isFinite(best), `No finite tree found for ${tests.map((test) => test.name).join(", ")}`);
    memo.set(mask, best);
    return best;
  };
  return solve((1 << labels.length) - 1);
}

describe("logic and decision-tree revision notes", () => {
  test("checks all five basic connectives on all four input rows", () => {
    const expected: TruthRow[] = [
      [false, false, true, false, false, true, true],
      [false, true, true, false, true, true, false],
      [true, false, false, false, true, false, false],
      [true, true, false, true, true, true, true],
    ];
    const actual = expected.map(([p, q]) => [
      p,
      q,
      !p,
      p && q,
      p || q,
      implication(p, q),
      biconditional(p, q),
    ] as const);
    assert.deepStrictEqual(actual, expected);
    assert.deepStrictEqual(
      expected.map((row) => row.slice(2, 5)),
      [
        [true, false, false],
        [true, false, true],
        [false, false, true],
        [false, true, true],
      ],
    );
  });

  test("recomputes the eight-row three-variable formula independently", async () => {
    const expected = Array.from({ length: 8 }, (_, index) => {
      const p = (index & 4) !== 0;
      const q = (index & 2) !== 0;
      const r = (index & 1) !== 0;
      const notQ = !q;
      const disjunction = notQ || r;
      const left = implication(p, disjunction);
      const conjunction = p && r;
      const right = biconditional(conjunction, q);
      return [bit(p), bit(q), bit(r), bit(notQ), bit(disjunction), bit(left), bit(conjunction), bit(right), bit(left && right)];
    });
    const article = await readText("source/_posts/propositional-logic-resolution/propositional-logic-resolution.md");
    const header = "| $P$ | $Q$ | $R$ | $\\neg Q$ | $\\neg Q\\lor R$ | $P\\Rightarrow(\\neg Q\\lor R)$ | $P\\land R$ | $(P\\land R)\\Leftrightarrow Q$ | $F$ |";
    assert.deepStrictEqual(tableRows(article, header, 9), expected);
    assert.deepStrictEqual(expected.map((row) => row.join("")), [
      "000111011",
      "001111011",
      "010001000",
      "011011000",
      "100111011",
      "101111100",
      "110000000",
      "111011111",
    ]);
  });

  test("finds the two KB models, entailment witnesses and countermodels", async () => {
    const expected = [
      [0, 0, 0, 0, 1, 1, 0, 0, 1, 1],
      [0, 0, 1, 0, 1, 1, 0, 0, 1, 1],
      [0, 1, 0, 1, 1, 1, 1, 1, 1, 0],
      [0, 1, 1, 1, 1, 0, 0, 1, 1, 1],
      [1, 0, 0, 1, 0, 1, 0, 1, 0, 1],
      [1, 0, 1, 1, 1, 1, 1, 1, 0, 1],
      [1, 1, 0, 1, 0, 1, 0, 0, 1, 0],
      [1, 1, 1, 1, 1, 0, 0, 0, 1, 1],
    ];
    const actual = Array.from({ length: 8 }, (_, index) => {
      const a = (index & 4) !== 0;
      const b = (index & 2) !== 0;
      const c = (index & 1) !== 0;
      const k1 = a || b;
      const k2 = implication(a, c);
      const k3 = implication(c, !b);
      const kb = k1 && k2 && k3;
      const alpha = biconditional(a, !b);
      const beta = implication(a, b);
      const gamma = implication(b, c);
      return [bit(a), bit(b), bit(c), bit(k1), bit(k2), bit(k3), bit(kb), bit(alpha), bit(beta), bit(gamma)];
    });
    assert.deepStrictEqual(actual, expected);
    const models = actual.filter((row) => row[6] === 1).map((row) => row.slice(0, 3).join(""));
    assert.deepStrictEqual(models, ["010", "101"]);
    assert.deepStrictEqual(actual.filter((row) => row[6] === 1).map((row) => row[7]), [1, 1]);
    assert.deepStrictEqual(actual[2], [0, 1, 0, 1, 1, 1, 1, 1, 1, 0]);
    assert.deepStrictEqual(actual[5], [1, 0, 1, 1, 1, 1, 1, 1, 0, 1]);
    assert.deepStrictEqual(actual.filter((row) => row[6] === 1 && row[8] === 0)[0]?.slice(0, 3), [1, 0, 1]);
    assert.deepStrictEqual(actual.filter((row) => row[6] === 1 && row[9] === 0)[0]?.slice(0, 3), [0, 1, 0]);
    const article = await readText("source/_posts/propositional-logic-resolution/propositional-logic-resolution.md");
    const header = "| $A$ | $B$ | $C$ | $K_1$ | $K_2$ | $K_3$ | $\\mathrm{KB}$ | $\\alpha$ | $\\beta$ | $\\gamma$ |";
    assert.deepStrictEqual(tableRows(article, header, 10), expected);
  });

  test("applies one resolution pair per step and reuses the negated goal", async () => {
    const c1 = [-1];
    const c2 = [1, 2];
    const c3 = [1, 3];
    const c4 = [-2, 4];
    const c5 = [-3, -4];
    const c6 = resolveOnePair(c1, c2, -1);
    const c7 = resolveOnePair(c1, c3, -1);
    const c8 = resolveOnePair(c6, c4, 2);
    const c9 = resolveOnePair(c7, c5, 3);
    const c10 = resolveOnePair(c8, c9, 4);
    assert.deepStrictEqual([c6, c7, c8, c9, c10], [[2], [3], [4], [-4], []]);
    assert.strictEqual(satisfiable([c2, c3, c4, c5]), true);
    assert.strictEqual(satisfiable([c1, c2, c3, c4, c5]), false);
    assert.strictEqual(satisfiable([c1, c2, c3, c4, c5, c10]), false);
    const article = await readText("source/_posts/propositional-logic-resolution/propositional-logic-resolution.md");
    assertContains(article, "| $C_6$ | $\\{Q\\}$ | $C_1$ 与 $C_2$ | $\\neg P,P$ |");
    assertContains(article, "| $C_{10}$ | $\\square$ | $C_8$ 与 $C_9$ | $S,\\neg S$ |");
  });

  test("distinguishes a tautological resolvent from an invalid double cancellation", () => {
    const left = [1, 2];
    const right = [-1, -2];
    assert.strictEqual(satisfiable([left, right]), true);
    const byP = resolveOnePair(left, right, 1);
    const byQ = resolveOnePair(left, right, 2);
    assert.deepStrictEqual(byP, [-2, 2]);
    assert.deepStrictEqual(byQ, [-1, 1]);
    assert.strictEqual(isTautology(byP), true);
    assert.strictEqual(isTautology(byQ), true);
    assert.deepStrictEqual(resolveOnePair([1], [-1], 1), []);
    assert.strictEqual(satisfiable([[1], [-1]]), false);
  });

  test("saturates the non-entailed example without deriving the empty clause", async () => {
    const initial = [[1, 2], [-1, 3], [-3, -2], [2], [-3]];
    const closure = resolutionClosure(initial);
    assert.strictEqual(closure.some((clause) => clause.length === 0), false);
    assert.deepStrictEqual(closure.map((clause) => clause.join(",")).sort(), [
      "-1",
      "-1,3",
      "-2,-1",
      "-3",
      "-3,-2",
      "-3,1",
      "1,2",
      "2",
      "2,3",
    ]);
    const satisfiesKb = (a: boolean, b: boolean, c: boolean) =>
      (a || b) && implication(a, c) && implication(c, !b);
    assert.strictEqual(satisfiesKb(false, true, false), true);
    assert.strictEqual(implication(true, false), false);
    const article = await readText("source/_posts/propositional-logic-resolution/propositional-logic-resolution.md");
    assertContains(article, "$(A,B,C)=(0,1,0)$");
    assertContains(article, "也不会得到 $\\square$");
  });

  test("classifies the four-row table with 5-node and 7-node trees and proves 5 minimal", async () => {
    const labels = ["A", "A", "B", "C"];
    const x = [0, 0, 1, 1];
    const y = [0, 1, 0, 1];
    const tests: BinaryTest[] = [
      { name: "x=1", predicate: (index) => x[index] === 1 },
      { name: "y=1", predicate: (index) => y[index] === 1 },
    ];
    assert.strictEqual(minimumBinaryNodes(labels, tests), 5);
    const classifyX = (index: number) =>
      x[index] === 0 ? "A" : y[index] === 0 ? "B" : "C";
    const classifyY = (index: number) =>
      y[index] === 0 ? (x[index] === 0 ? "A" : "B") : (x[index] === 0 ? "A" : "C");
    assert.deepStrictEqual(labels.map((_, index) => classifyX(index)), labels);
    assert.deepStrictEqual(labels.map((_, index) => classifyY(index)), labels);
    assert.strictEqual(1 + 1 + 3, 5);
    assert.strictEqual(1 + 2 + 4, 7);
    const article = await readText("source/_posts/decision-tree-entropy-gini/decision-tree-entropy-gini.md");
    assertContains(article, "**5 个节点**");
    assertContains(article, "**7 个节点**");
    assertContains(article, "/figures/minimal-decision-tree-comparison.svg");
  });

  test("changes the minimum node count when subset membership tests are allowed", async () => {
    const labels = ["A", "B", "A", "B", "B", "C"];
    const modes = ["dawn", "dawn", "noon", "noon", "dusk", "dusk"];
    const urgent = ["No", "Yes", "No", "Yes", "No", "Yes"];
    const modeIndexes: Record<string, number> = { dawn: 0, noon: 1, dusk: 2 };
    const tests: BinaryTest[] = [
      { name: "urgent=Yes", predicate: (index) => urgent[index] === "Yes" },
      ...Array.from({ length: 6 }, (_, subsetMask) => ({
        name: `mode membership ${subsetMask + 1}`,
        predicate: (rowIndex: number) =>
          ((subsetMask + 1) >> modeIndexes[modes[rowIndex]!]!) % 2 === 1,
      })),
    ];
    assert.strictEqual(minimumBinaryNodes(labels, tests), 7);

    const classifyMembership = (index: number) => {
      const early = modes[index] === "dawn" || modes[index] === "noon";
      if (urgent[index] === "No") return early ? "A" : "B";
      return early ? "B" : "C";
    };
    assert.deepStrictEqual(labels.map((_, index) => classifyMembership(index)), labels);
    assert.strictEqual(1 + 2 * (1 + 2), 7);

    const classifyMultiway = (index: number) => {
      if (modes[index] === "dusk") return urgent[index] === "No" ? "B" : "C";
      return urgent[index] === "No" ? "A" : "B";
    };
    assert.deepStrictEqual(labels.map((_, index) => classifyMultiway(index)), labels);
    assert.strictEqual(1 + 3 * (1 + 2), 10);

    const article = await readText("source/_posts/decision-tree-entropy-gini/decision-tree-entropy-gini.md");
    assertContains(article, "共 **7 个节点**");
    assertContains(article, "**10 个节点**");
  });

  test("keeps the new article sections, figures and knowledge-index entry aligned", async () => {
    const logic = await readText("source/_posts/propositional-logic-resolution/propositional-logic-resolution.md");
    const trees = await readText("source/_posts/decision-tree-entropy-gini/decision-tree-entropy-gini.md");
    const agents = await readText("source/_posts/from-turing-test-to-agent-architectures/from-turing-test-to-agent-architectures.md");
    const knowledge = await readText("source/knowledge/index.md");
    for (const figure of [
      "logic-model-filter.svg",
      "resolution-reused-unit-branches.svg",
      "resolution-wrong-vs-correct.svg",
      "minimal-decision-tree-comparison.svg",
    ]) {
      const source = await readText(`source/figures/${figure}`);
      assertContains(source, "<title");
      assertContains(source, "<desc");
    }
    assertContains(logic, "/figures/logic-model-filter.svg");
    assertContains(logic, "/figures/resolution-reused-unit-branches.svg");
    assertContains(logic, "/figures/resolution-wrong-vs-correct.svg");
    assertContains(agents, "A trained feedforward neural network can make predictions through forward propagation without explicitly searching a state space.");
    assertContains(agents, "Whether all AI can be described as search depends on how broadly search is defined.");
    assertContains(agents, "foreseeable misuse");
    assertContains(agents, "This statement is too strong because ...");
    assertContains(agents, "Responsibility should be shared between ...");
    assertContains(knowledge, "| 题型 | 第一反应 | 站内入口 |");
    assertContains(knowledge, "[最少节点决策树](/posts/decision-tree-entropy-gini/decision-tree-entropy-gini/#最少节点：从分类表直接构造)");
    assertContains(knowledge, "[必要与充分条件](/posts/from-turing-test-to-agent-architectures/from-turing-test-to-agent-architectures/#必要条件、充分条件与反例)");
    assertContains(trees, "## 最少节点：从分类表直接构造");
    assertNotContains(trees, "所有 AI 都是搜索");
    assertContains(trees, "若题目指定按 ID3 的熵或 Gini 选择划分，应先按该规则计算");
  });
});
