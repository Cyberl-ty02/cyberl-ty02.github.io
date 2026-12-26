import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, test } from "node:test";

import { expect } from "./expect.ts";

function checkThrows(fn: () => unknown): void {
  assert.throws(fn, (error: unknown) => error instanceof assert.AssertionError);
}

describe("test expectation compatibility layer", () => {
  test("implements deep equality for objects, arrays and special values", () => {
    expect({ a: 1, nested: { b: 2 }, ignored: undefined })
      .toEqual({ a: 1, nested: { b: 2 } });
    expect([1, 2, { a: 1 }]).toEqual([1, 2, { a: 1 }]);
    expect(new Date(1_000)).toEqual(new Date(1_000));
    expect(/alpha/giu).toEqual(/alpha/giu);
    expect(new Map([["a", 1], ["b", 2]])).toEqual(new Map([["b", 2], ["a", 1]]));
    expect(new Set([{ a: 1 }, { b: 2 }])).toEqual(new Set([{ b: 2 }, { a: 1 }]));
    expect(new Uint8Array([1, 2])).toEqual(new Uint8Array([1, 2]));

    const symbol = Symbol("value");
    const left: Record<PropertyKey, unknown> = { [symbol]: 1 };
    const right: Record<PropertyKey, unknown> = { [symbol]: 2 };
    expect(left).not.toEqual(right);
    expect(new Date(1_000)).not.toEqual(new Date(2_000));
    expect(new Date("invalid")).not.toEqual(new Date("also invalid"));
    expect(/alpha/giu).not.toEqual(/alpha/u);
    expect(new Map([["a", 1]])).not.toEqual(new Map([["a", 2]]));
    expect(new Set([{ a: 1 }])).not.toEqual(new Set([{ a: 2 }]));
    expect(new Uint8Array([1, 2])).not.toEqual(new Int8Array([1, 2]));
    expect({ a: 1 }).not.toEqual({ a: 1, b: 2 });
    expect([1, 2]).not.toEqual([2, 1]);
    expect([undefined]).toEqual([]);
    expect([1, 2, undefined]).toEqual([1, 2]);
    expect([1, undefined, 2]).not.toEqual([1, 2]);
    expect([[undefined]]).toContainEqual([]);
    expect(new Map([[{ a: 1 }, { b: 2 }]])).toEqual(new Map([[{ a: 1 }, { b: 2 }]]));
    const circularLeft: { value: number; self?: unknown } = { value: 1 };
    circularLeft.self = circularLeft;
    const circularRight: { value: number; other?: unknown } = { value: 1 };
    circularRight.other = circularRight;
    expect(circularLeft).not.toEqual(circularRight);
    const circularMatch: { value: number; self?: unknown } = { value: 1 };
    circularMatch.self = circularMatch;
    const circularSame: { value: number; self?: unknown } = { value: 1 };
    circularSame.self = circularSame;
    expect(circularMatch).toEqual(circularSame);

    class Example {
      readonly value: number;
      constructor(value: number) {
        this.value = value;
      }
    }
    expect(new Example(1)).toEqual(new Example(1));
    expect(new Example(1)).toEqual({ value: 1 });
  });

  test("matches partial objects and nested asymmetric matchers", () => {
    expect({ a: 1, b: 2, nested: { x: 1, y: 2 } }).toMatchObject({ a: 1, nested: { x: 1 } });
    expect({ a: 1, b: 2 }).toEqual(expect.objectContaining({ a: 1 }));
    expect({ a: { b: 1, c: 2 } }).toEqual(
      expect.objectContaining({ a: expect.objectContaining({ b: 1 }) }),
    );
    expect({ items: [{ a: 1, b: 2 }] }).toMatchObject({ items: [{ a: 1 }] });
    expect({ items: [{ a: 1, b: 2 }, { c: 3 }] })
      .not.toMatchObject({ items: [{ a: 1 }] });
    expect({ items: [{ a: 1 }, undefined] }).not.toMatchObject({ items: [{ a: 1 }] });
    expect([1, 2] as unknown as Record<number, number>).toMatchObject({ 0: 1 });

    expect({ a: 1 }).not.toMatchObject({ a: undefined });
    expect({ a: undefined }).toMatchObject({ a: undefined });
    expect({}).not.toEqual(expect.objectContaining({ a: undefined }));
    expect({ nested: { x: 1, y: 2 } })
      .not.toEqual(expect.objectContaining({ nested: { x: 1 } }));
    expect({ items: [{ a: 1 }, { b: 2 }] })
      .not.toMatchObject({ items: [{ a: 1 }] });
    checkThrows(() => expect(null as unknown as object).not.toMatchObject({}));
  });

  test("preserves strict identity, numeric comparison and floating semantics", () => {
    expect(NaN).toBe(NaN);
    expect(-0).not.toBe(0);
    expect(1).not.toBe("1" as unknown as number);

    expect(1 + 2e-7).toBeCloseTo(1, 6);
    expect(0.5).not.toBeCloseTo(0, 0);
    expect(0.5000001).not.toBeCloseTo(0, 0);
    expect(Infinity).toBeCloseTo(Infinity);
    expect(-Infinity).toBeCloseTo(-Infinity);
    expect(NaN).not.toBeCloseTo(NaN, 12);
    expect(2).toBeGreaterThan(1);
    expect(2).toBeGreaterThanOrEqual(2);
    expect(1).toBeLessThan(2);
    expect(2).toBeLessThanOrEqual(2);

    checkThrows(() => expect(0.6 as unknown as number).toBeCloseTo(0, 0));
    checkThrows(() => expect("0.1" as unknown as number).toBeCloseTo(0.1, 2));
    checkThrows(() => expect(0.1).toBeCloseTo("0.1" as unknown as number, 2));
    checkThrows(() => expect("2" as unknown as number).toBeGreaterThan(1));
    checkThrows(() => expect(2).toBeGreaterThan("1" as unknown as number));
    checkThrows(() => expect(2).toBeGreaterThanOrEqual("2" as unknown as number));
    checkThrows(() => expect(1).toBeLessThan("2" as unknown as number));
    checkThrows(() => expect(2).toBeLessThanOrEqual("2" as unknown as number));
  });

  test("matches synchronous exceptions and enforces function inputs", () => {
    const thrown = new TypeError("boom 42");
    expect(() => {
      throw thrown;
    }).toThrow();
    expect(() => {
      throw thrown;
    }).toThrow("boom");
    expect(() => {
      throw thrown;
    }).toThrow(/42$/u);
    expect(() => {
      throw thrown;
    }).toThrow(TypeError);
    expect(() => {
      throw thrown;
    }).toThrow(thrown);
    expect(() => undefined).not.toThrow();
    expect(() => {
      throw thrown;
    }).not.toThrow("different");

    checkThrows(() => expect(() => {
      throw thrown;
    }).toThrow("different"));
    checkThrows(() => expect(() => undefined).toThrow());
    checkThrows(() => expect(123 as unknown as () => void).toThrow());
    checkThrows(() => expect(123 as unknown as () => void).not.toThrow());
  });

  test("propagates asynchronous rejection matches and negated assertions", async () => {
    const rejection = () => Promise.reject(new TypeError("boom 42"));
    await expect(rejection()).rejects.toThrow();
    await expect(rejection()).rejects.toThrow("boom");
    await expect(rejection()).rejects.toThrow(/42$/u);
    await expect(rejection()).rejects.toThrow(TypeError);
    await expect(rejection()).rejects.not.toThrow("different");

    await assert.rejects(
      expect(rejection()).rejects.toThrow("different"),
      (error: unknown) => error instanceof assert.AssertionError,
    );
    await assert.rejects(
      expect(rejection()).rejects.not.toThrow("boom"),
      (error: unknown) => error instanceof assert.AssertionError,
    );
    await assert.rejects(
      expect(Promise.resolve("ok")).rejects.toThrow(),
      (error: unknown) => error instanceof assert.AssertionError,
    );
    await assert.rejects(
      expect(Promise.resolve("ok")).rejects.not.toThrow(),
      (error: unknown) => error instanceof assert.AssertionError,
    );
  });

  test("fails child Node tests instead of losing rejected assertions", () => {
    const directory = mkdtempSync(join(tmpdir(), "cyberl-expect-"));
    try {
      const expectUrl = pathToFileURL(join(import.meta.dirname, "expect.ts")).href;
      const fixture = join(directory, "failure.test.ts");
      writeFileSync(fixture, [
        'import { test } from "node:test";',
        `import { expect } from ${JSON.stringify(expectUrl)};`,
        'test("sync assertion failure", () => {',
        '  expect({ actual: 1 }).toEqual({ actual: 2 });',
        '});',
        'test("async assertion failure", async () => {',
        '  await expect(Promise.reject(new Error("boom"))).rejects.toThrow("different");',
        '});',
        "",
      ].join("\n"));
      const childEnvironment = { ...process.env };
      delete childEnvironment.NODE_TEST_CONTEXT;
      const result = spawnSync(
        process.execPath,
        ["--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", "--test", fixture],
        { encoding: "utf8", env: childEnvironment, windowsHide: true },
      );
      const output = `${result.stdout}\n${result.stderr}`;
      expect(result.status).toBe(1);
      expect(output).toContain("sync assertion failure");
      expect(output).toContain("async assertion failure");
      expect(output).toMatch(/fail 2/u);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  test("handles negation and array/string containment", () => {
    expect("alpha beta").toContain("beta");
    expect([1, 2, 3]).toContain(2);
    expect([NaN]).not.toContain(NaN);
    expect(new Set([NaN])).not.toContain(NaN);
    expect([{ a: 1 }]).toContainEqual({ a: 1 });
    expect([{ a: 1 }]).not.toContain({ a: 1 });
    expect({ a: 1 }).not.toEqual({ a: 2 });
    expect("alpha").toMatch(/^a/u);
    expect("alpha").not.toMatch(/z/u);
  });
});
