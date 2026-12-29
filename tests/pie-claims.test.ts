import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("compare the three claim regions with unilateral and joint deviations", () => {
  const ticks = Array.from({ length: 21 }, (_, i) => i);
  const allocation = (x: number, y: number) =>
    x <= y ? { a: x, b: 20 - y } : { a: 0, b: 0 };
  const outcomes = ticks.flatMap(x => ticks.map(y => allocation(x, y)));
  const article = readFileSync("source/_posts/negotiation-fairness-bargaining/negotiation-fairness-bargaining.md", "utf8");
  for (const property of ["ne", "pe", "ef"]) {
    const path = "/figures/pie-claims-" + property + ".svg";
    assert.ok(article.includes(path));
    assert.ok(readFileSync("source" + path, "utf8").includes("<desc"));
  }
  for (const x of ticks) for (const y of ticks) {
    const { a, b } = allocation(x, y);
    const ne = ticks.every(t => allocation(t, y).a <= a && allocation(x, t).b <= b);
    const pe = !outcomes.some(o => o.a >= a && o.b >= b && o.a + o.b > a + b);
    assert.equal(ne, x === y || (x === 20 && y === 0));
    assert.equal(pe, x === y);
    assert.equal(a === b, x > y || (x <= 10 && x + y === 20));
    assert.equal(ne && pe && a === b, x === 10 && y === 10);
  }
});

test("Borda demotion, tie and complementary offers in hundredths", () => {
  const scores = (last: string) => [..."ABC"].map(c =>
    ["ABC", "ABC", "BAC", last].reduce((sum, vote) => sum + 2 - vote.indexOf(c), 0));
  assert.deepEqual(scores("BAC"), [6, 6, 0]);
  assert.deepEqual(scores("BCA"), [5, 6, 1]);
  for (const [x, y] of [[30, 50], [0, 100]] as const) {
    assert.equal(5 * (100 - x) + 3 * (100 - y), 500);
  }
});
