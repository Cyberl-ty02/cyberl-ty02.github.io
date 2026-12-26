import { describe, test } from "node:test";
import assert from "node:assert/strict";

import { assertCloseTo, assertContains, assertNotContains } from "./assertions.ts";

describe("minimal domain assertions", () => {
  test("assertCloseTo keeps explicit numeric tolerance and special-value rules", () => {
    assertCloseTo(1 + 2e-7, 1, 6);
    assertCloseTo(Infinity, Infinity);
    assertCloseTo(-Infinity, -Infinity);
    assertCloseTo(-0, 0);
    assert.throws(() => assertCloseTo(0.6, 0, 0), assert.AssertionError);
    assert.throws(() => assertCloseTo(NaN, NaN, 12), assert.AssertionError);
    assert.throws(
      () => assertCloseTo("0.1" as unknown as number, 0.1, 2),
      assert.AssertionError,
    );
  });

  test("assertContains and assertNotContains preserve string and strict container membership", () => {
    assertContains("alpha beta", "beta");
    assertContains([1, 2, 3], 2);
    assertContains(new Set(["alpha"]), "alpha");
    assert.throws(() => assertContains([NaN], NaN), assert.AssertionError);
    assert.throws(() => assertContains([{ a: 1 }], { a: 1 }), assert.AssertionError);
    assertNotContains("alpha", "beta");
    assertNotContains([1, 2, 3], 4);
    assertNotContains(new Set([NaN]), NaN);
    assert.throws(() => assertNotContains([1, 2, 3], 2), assert.AssertionError);
    assert.throws(
      () => assertContains({ invalid: true } as unknown as string, "x"),
      assert.AssertionError,
    );
  });
});
