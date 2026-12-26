import { describe, test } from "node:test";
import assert from "node:assert/strict";

import { logicTruthRow } from "../frontend/study-models.ts";
import { readText } from "../tools/runtime-io.ts";

const implication = (p: boolean, q: boolean) => !p || q;

function resolve(left: readonly number[], right: readonly number[], literal: number) {
  const withoutPair = (clause: readonly number[]) => clause.filter(value => value !== literal && value !== -literal);
  return [...withoutPair(left), ...withoutPair(right)];
}

describe("propositional logic article calculations", () => {
  test("keeps the static four-row truth tables aligned with the interactive model", async () => {
    const source = await readText(new URL(
      "../source/_posts/propositional-logic-resolution/propositional-logic-resolution.md", import.meta.url,
    ));
    const rowsAfter = (header: string, columns: number) => {
      const start = source.indexOf(header);
      assert.ok(start >= 0);
      const end = source.indexOf("\n\n", start);
      const table = source.slice(start, end);
      return [...table.matchAll(new RegExp(
        "^\\| " + Array.from({ length: columns }, () => "([01])").join(" \\| ") + " \\|$",
        "gm",
      ))];
    };
    const negated = rowsAfter("| $P$ | $Q$ | $\\neg P$ | $\\neg Q$ |", 4);
    const conjunction = rowsAfter("| $P$ | $Q$ | $P\\land Q$ | $P\\lor Q$ |", 4);
    const xor = rowsAfter("| $P$ | $Q$ | $P\\oplus Q$ |", 3);
    const conditional = rowsAfter(
      "| $P$ | $Q$ | $P\\Rightarrow Q$ | $P\\Leftrightarrow Q$ |",
      4,
    );
    assert.strictEqual(negated.length, 4);
    assert.strictEqual(conjunction.length, 4);
    assert.strictEqual(xor.length, 4);
    assert.strictEqual(conditional.length, 4);
    negated.forEach(match => {
      const values = match.slice(1).map(value => value === "1");
      const row = logicTruthRow(values[0]!, values[1]!);
      assert.deepStrictEqual(values.slice(2), [row.notP, row.notQ]);
    });
    conjunction.forEach(match => {
      const values = match.slice(1).map(value => value === "1");
      const row = logicTruthRow(values[0]!, values[1]!);
      assert.deepStrictEqual(values.slice(2), [row.conjunction, row.disjunction]);
    });
    xor.forEach(match => {
      const values = match.slice(1).map(value => value === "1");
      const row = logicTruthRow(values[0]!, values[1]!);
      assert.strictEqual(values[2], row.xor);
    });
    conditional.forEach(match => {
      const values = match.slice(1).map(value => value === "1");
      const row = logicTruthRow(values[0]!, values[1]!);
      assert.deepStrictEqual(values.slice(2), [row.implication, row.biconditional]);
    });
  });

  test("preserves the published CNF conversion for every P, Q, R assignment", () => {
    for (const p of [false, true]) for (const q of [false, true]) for (const r of [false, true]) {
      const original = implication(p, q && r);
      const cnf = (!p || q) && (!p || r);
      assert.strictEqual(cnf, original);
    }
  });

  test("recomputes the KB models, entailment and countermodel", () => {
    const models: string[] = [];
    for (const p of [false, true]) for (const q of [false, true]) for (const r of [false, true]) {
      if (implication(p, q) && implication(q, r)) models.push(
        [p, q, r].map(value => value ? "1" : "0").join(""),
      );
    }
    assert.deepStrictEqual(models, ["000", "001", "011", "111"]);
    assert.strictEqual(models.every(bits => implication(bits[0] === "1", bits[2] === "1")), true);
    assert.strictEqual(models.some(bits => !implication(bits[2] === "1", bits[0] === "1")), true);
  });

  test("replays the resolution refutation to the empty clause", () => {
    const c5 = resolve([-1, 2], [1], 1);
    const c6 = resolve([-2, 3], c5, 2);
    const empty = resolve([-3], c6, 3);
    assert.deepStrictEqual(c5, [2]);
    assert.deepStrictEqual(c6, [3]);
    assert.deepStrictEqual(empty, []);
  });
});
