import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";

const asymmetric = Symbol("cyberl-asymmetric");

interface ObjectContainingMatcher {
  readonly [asymmetric]: "objectContaining";
  readonly value: Readonly<Record<PropertyKey, unknown>>;
}

interface RejectsExpectation {
  readonly not: RejectsExpectation;
  toThrow(expected?: unknown): Promise<void>;
}

export interface Expectation<T> {
  readonly not: Expectation<T>;
  readonly rejects: RejectsExpectation;
  toBe(expected: T): void;
  toEqual(expected: unknown): void;
  toContain(expected: unknown): void;
  toContainEqual(expected: unknown): void;
  toHaveLength(expected: number): void;
  toThrow(expected?: unknown): void;
  toBeCloseTo(expected: number, digits?: number): void;
  toBeGreaterThan(expected: number): void;
  toBeGreaterThanOrEqual(expected: number): void;
  toBeLessThan(expected: number): void;
  toBeLessThanOrEqual(expected: number): void;
  toMatchObject(expected: Readonly<Record<PropertyKey, unknown>>): void;
  toMatch(expected: string | RegExp): void;
  toBeDefined(): void;
  toBeUndefined(): void;
  toBeNull(): void;
  toBeTrue(): void;
  toBeFalse(): void;
}

type ExpectFunction = (<T>(actual: T) => Expectation<T>) & {
  objectContaining(value: Readonly<Record<PropertyKey, unknown>>): ObjectContainingMatcher;
};

type SeenPair = readonly [object, object];
type SeenPairs = SeenPair[];
type MatchMode = "equal" | "objectContaining" | "matchObject";

function isObject(value: unknown): value is object {
  return typeof value === "object" && value !== null;
}

function isRecord(value: unknown): value is Readonly<Record<PropertyKey, unknown>> {
  return isObject(value) && !Array.isArray(value);
}

function objectTag(value: object): string {
  return Object.prototype.toString.call(value);
}

function isPlainRecordLike(value: unknown): value is Readonly<Record<PropertyKey, unknown>> {
  return isRecord(value) && objectTag(value) === "[object Object]";
}

function enumerableKeys(value: object): PropertyKey[] {
  return Reflect.ownKeys(value).filter((key) =>
    Object.prototype.propertyIsEnumerable.call(value, key));
}

function objectContaining(
  value: Readonly<Record<PropertyKey, unknown>>,
): ObjectContainingMatcher {
  return { [asymmetric]: "objectContaining", value };
}

function isObjectContaining(value: unknown): value is ObjectContainingMatcher {
  return isRecord(value) && asymmetric in value;
}

function withSeenPair<T>(
  actual: object,
  expected: object,
  seen: SeenPairs,
  compare: () => T,
): T | true {
  if (seen.some(([left, right]) => left === actual && right === expected)) return true;
  seen.push([actual, expected]);
  try {
    return compare();
  } finally {
    seen.pop();
  }
}

function matchesObject(
  actual: Readonly<Record<PropertyKey, unknown>>,
  expected: Readonly<Record<PropertyKey, unknown>>,
  mode: MatchMode,
  seen: SeenPairs,
): boolean {
  const result = withSeenPair(actual, expected, seen, () => {
    const partial = mode !== "equal";
    const childMode: MatchMode = mode === "matchObject" ? "matchObject" : "equal";
    const expectedEntries = enumerableKeys(expected)
      .map((key) => [key, expected[key]] as const);
    const expectedComparableEntries = partial
      ? expectedEntries
      : expectedEntries.filter(([, value]) => value !== undefined);
    const actualEntries = enumerableKeys(actual)
      .map((key) => [key, actual[key]] as const)
      .filter(([, value]) => value !== undefined);

    if (!partial && actualEntries.length !== expectedComparableEntries.length) return false;

    for (const [key, expectedValue] of expectedComparableEntries) {
      if (!Object.hasOwn(actual, key)) return false;
      if (!matchesValue(actual[key], expectedValue, childMode, seen)) return false;
    }
    return true;
  });
  return result === true;
}

function matchesEntries(
  actual: readonly (readonly [unknown, unknown])[],
  expected: readonly (readonly [unknown, unknown])[],
  seen: SeenPairs,
): boolean {
  if (actual.length !== expected.length) return false;
  const consumed = new Set<number>();
  for (const [actualKey, actualValue] of actual) {
    let matched = false;
    for (let index = 0; index < expected.length; index += 1) {
      if (consumed.has(index)) continue;
      const expectedEntry = expected[index];
      if (expectedEntry === undefined) continue;
      const [expectedKey, expectedValue] = expectedEntry;
      if (
        matchesValue(actualKey, expectedKey, "equal", seen) &&
        matchesValue(actualValue, expectedValue, "equal", seen)
      ) {
        consumed.add(index);
        matched = true;
        break;
      }
    }
    if (!matched) return false;
  }
  return true;
}

function matchesValues(
  actual: readonly unknown[],
  expected: readonly unknown[],
  mode: MatchMode,
  seen: SeenPairs,
): boolean {
  const trimTrailingUndefined = (values: readonly unknown[]): readonly unknown[] => {
    let end = values.length;
    while (end > 0 && values[end - 1] === undefined) end -= 1;
    return values.slice(0, end);
  };
  const left = mode === "equal" ? trimTrailingUndefined(actual) : actual;
  const right = mode === "equal" ? trimTrailingUndefined(expected) : expected;
  if (left.length !== right.length) return false;
  return right.every((entry, index) => matchesValue(left[index], entry, mode, seen));
}

function matchesValue(
  actual: unknown,
  expected: unknown,
  mode: MatchMode,
  seen: SeenPairs,
): boolean {
  if (isObjectContaining(expected)) {
    if (expected[asymmetric] !== "objectContaining" || !isObject(actual)) return false;
    return matchesObject(
      actual as Readonly<Record<PropertyKey, unknown>>,
      expected.value,
      "objectContaining",
      seen,
    );
  }

  if (mode === "matchObject" && isPlainRecordLike(expected)) {
    if (!isPlainRecordLike(actual) && !Array.isArray(actual)) return false;
    return matchesObject(
      actual as Readonly<Record<PropertyKey, unknown>>,
      expected,
      "matchObject",
      seen,
    );
  }

  if (Array.isArray(expected) || Array.isArray(actual)) {
    if (!Array.isArray(actual) || !Array.isArray(expected)) return false;
    return withSeenPair(actual, expected, seen, () =>
      matchesValues(actual, expected, mode, seen)) === true;
  }

  if (isPlainRecordLike(expected) || isPlainRecordLike(actual)) {
    if (!isPlainRecordLike(actual) || !isPlainRecordLike(expected)) return false;
    return matchesObject(actual, expected, mode, seen);
  }

  if (!isObject(actual) || !isObject(expected)) return Object.is(actual, expected);

  const actualTag = objectTag(actual);
  const expectedTag = objectTag(expected);
  if (actualTag !== expectedTag) return false;

  if (actualTag === "[object Date]") {
    return (actual as Date).getTime() === (expected as Date).getTime();
  }
  if (actualTag === "[object RegExp]") {
    const left = actual as RegExp;
    const right = expected as RegExp;
    return left.source === right.source && left.flags === right.flags;
  }
  if (actualTag === "[object Map]") {
    return withSeenPair(actual, expected, seen, () => {
      const left = [...(actual as Map<unknown, unknown>).entries()];
      const right = [...(expected as Map<unknown, unknown>).entries()];
      return matchesEntries(left, right, seen);
    }) === true;
  }
  if (actualTag === "[object Set]") {
    return withSeenPair(actual, expected, seen, () => {
      const left = [...(actual as Set<unknown>).values()].map((value) => [value, true] as const);
      const right = [...(expected as Set<unknown>).values()].map((value) => [value, true] as const);
      return matchesEntries(left, right, seen);
    }) === true;
  }

  return isDeepStrictEqual(actual, expected);
}

function matches(actual: unknown, expected: unknown, mode: MatchMode): boolean {
  return matchesValue(actual, expected, mode, []);
}

function messageFor(actual: unknown, expected: unknown, relation: string): string {
  return `Expected ${String(actual)} ${relation} ${String(expected)}`.slice(0, 4000);
}

function requireNumber(value: unknown, matcher: string): number {
  if (typeof value === "number") return value;
  throw new assert.AssertionError({
    message: `Expected received value to be a number for '${matcher}'.`,
  });
}

function matchesThrown(thrown: unknown, expected: unknown): boolean {
  if (expected === undefined) return true;
  const message = thrown instanceof Error ? thrown.message : String(thrown);
  if (typeof expected === "string") return message.includes(expected);
  if (expected instanceof RegExp) {
    expected.lastIndex = 0;
    return expected.test(message);
  }
  if (typeof expected === "function") return thrown instanceof expected;
  if (expected instanceof Error) return Object.is(thrown, expected);
  throw new assert.AssertionError({
    message: "Expected value must be a string, regular expression, Error, or constructor",
  });
}

function createRejects(actual: unknown, negated: boolean): RejectsExpectation {
  return {
    get not() {
      return createRejects(actual, !negated);
    },
    async toThrow(expected?: unknown) {
      let rejected = false;
      let thrown: unknown;
      try {
        await actual;
      } catch (error) {
        rejected = true;
        thrown = error;
      }
      if (!rejected) {
        throw new assert.AssertionError({ message: "Expected promise to reject" });
      }
      const matched = matchesThrown(thrown, expected);
      if (negated ? matched : !matched) {
        throw new assert.AssertionError({
          message: (
            `${negated ? "Expected rejection not to match" : "Expected rejection to match"} ` +
            `${String(expected)}, received ${thrown instanceof Error ? thrown.message : String(thrown)}`
          ).slice(0, 4000),
        });
      }
    },
  };
}

function createExpectation<T>(actual: T, negated: boolean): Expectation<T> {
  function check(pass: boolean, description: string): void {
    if (negated ? pass : !pass) {
      throw new assert.AssertionError({
        message: `${negated ? "Negated assertion failed: " : ""}${description}`,
      });
    }
  }

  return {
    get not() {
      return createExpectation(actual, !negated);
    },
    get rejects() {
      return createRejects(actual, negated);
    },
    toBe(expected) {
      check(Object.is(actual, expected), messageFor(actual, expected, "to be"));
    },
    toEqual(expected) {
      check(matches(actual, expected, "equal"), messageFor(actual, expected, "to equal"));
    },
    toContain(expected) {
      let found = false;
      if (typeof actual === "string") {
        if (typeof expected !== "string") {
          throw new assert.AssertionError({
            message: "Received value must be an array, a Set, or a string matching the expected string",
          });
        }
        found = actual.includes(expected);
      } else if (Array.isArray(actual) || actual instanceof Set) {
        found = [...actual].some((value) => value === expected);
      } else {
        throw new assert.AssertionError({
          message: "Received value must be an array, a Set, or a string",
        });
      }
      check(found, messageFor(actual, expected, "to contain"));
    },
    toContainEqual(expected) {
      if (!Array.isArray(actual)) {
        throw new assert.AssertionError({ message: "Received value must be an array" });
      }
      const found = actual.some((value) => matches(value, expected, "equal"));
      check(found, messageFor(actual, expected, "to contain equal"));
    },
    toHaveLength(expected) {
      const length = (actual as { readonly length?: unknown } | null)?.length;
      check(length === expected, `Expected length ${String(expected)}, received ${String(length)}`);
    },
    toThrow(expected) {
      if (typeof actual !== "function") {
        throw new assert.AssertionError({ message: "Expected value must be a function" });
      }
      let thrown: unknown;
      let didThrow = false;
      try {
        (actual as () => unknown)();
      } catch (error) {
        didThrow = true;
        thrown = error;
      }
      const matched = didThrow && matchesThrown(thrown, expected);
      check(matched, `Expected function ${negated && matched ? "not " : ""}to throw`);
    },
    toBeCloseTo(expected, digits = 2) {
      const receivedNumber = requireNumber(actual, "toBeCloseTo");
      const expectedNumber = requireNumber(expected, "toBeCloseTo");
      const tolerance = 0.5 * 10 ** -digits;
      const close = receivedNumber === expectedNumber ||
        (Number.isFinite(receivedNumber) &&
          Number.isFinite(expectedNumber) &&
          Math.abs(receivedNumber - expectedNumber) < tolerance);
      check(
        close,
        `Expected ${String(actual)} to be close to ${expectedNumber} within ${tolerance}`,
      );
    },
    toBeGreaterThan(expected) {
      const expectedNumber = requireNumber(expected, "toBeGreaterThan");
      check(
        requireNumber(actual, "toBeGreaterThan") > expectedNumber,
        messageFor(actual, expectedNumber, "to be greater than"),
      );
    },
    toBeGreaterThanOrEqual(expected) {
      const expectedNumber = requireNumber(expected, "toBeGreaterThanOrEqual");
      check(
        requireNumber(actual, "toBeGreaterThanOrEqual") >= expectedNumber,
        messageFor(actual, expectedNumber, "to be greater than or equal"),
      );
    },
    toBeLessThan(expected) {
      const expectedNumber = requireNumber(expected, "toBeLessThan");
      check(
        requireNumber(actual, "toBeLessThan") < expectedNumber,
        messageFor(actual, expectedNumber, "to be less than"),
      );
    },
    toBeLessThanOrEqual(expected) {
      const expectedNumber = requireNumber(expected, "toBeLessThanOrEqual");
      check(
        requireNumber(actual, "toBeLessThanOrEqual") <= expectedNumber,
        messageFor(actual, expectedNumber, "to be less than or equal"),
      );
    },
    toMatchObject(expected) {
      if (!isObject(expected)) {
        throw new assert.AssertionError({ message: "Expected value must be an object" });
      }
      if (!isObject(actual)) {
        throw new assert.AssertionError({
          message: "Received value must be an object for 'toMatchObject'.",
        });
      }
      check(
        matchesValue(actual, expected, "matchObject", []),
        messageFor(actual, expected, "to match object"),
      );
    },
    toMatch(expected) {
      const text = String(actual);
      const matched = expected instanceof RegExp
        ? (expected.lastIndex = 0, expected.test(text))
        : text.includes(expected);
      check(matched, messageFor(actual, expected, "to match"));
    },
    toBeDefined() {
      check(actual !== undefined, "Expected value to be defined");
    },
    toBeUndefined() {
      check(actual === undefined, "Expected value to be undefined");
    },
    toBeNull() {
      check(actual === null, "Expected value to be null");
    },
    toBeTrue() {
      check(actual === true, "Expected value to be true");
    },
    toBeFalse() {
      check(actual === false, "Expected value to be false");
    },
  };
}

const expectImpl = ((actual: unknown) => createExpectation(actual, false)) as ExpectFunction;
expectImpl.objectContaining = objectContaining;
export const expect = expectImpl;
