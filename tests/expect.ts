import assert from "node:assert/strict";

const asymmetric = Symbol("cyberl-asymmetric");
interface ObjectContainingMatcher {
  readonly [asymmetric]: "objectContaining";
  readonly value: Readonly<Record<string, unknown>>;
}

interface RejectsExpectation {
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
  toMatchObject(expected: Readonly<Record<string, unknown>>): void;
  toMatch(expected: string | RegExp): void;
  toBeDefined(): void;
  toBeUndefined(): void;
  toBeNull(): void;
  toBeTrue(): void;
  toBeFalse(): void;
}

type ExpectFunction = (<T>(actual: T) => Expectation<T>) & {
  objectContaining(value: Readonly<Record<string, unknown>>): ObjectContainingMatcher;
};

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function objectContaining(value: Readonly<Record<string, unknown>>): ObjectContainingMatcher {
  return { [asymmetric]: "objectContaining", value };
}

function normalizeUndefined(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(normalizeUndefined);
  if (!isRecord(value) || asymmetric in value) return value;
  const result: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (entry !== undefined) result[key] = normalizeUndefined(entry);
  }
  return result;
}

function matches(actual: unknown, expected: unknown, partial: boolean): boolean {
  if (isRecord(expected) && asymmetric in expected) {
    const matcher = expected as unknown as ObjectContainingMatcher;
    if (matcher[asymmetric] !== "objectContaining" || !isRecord(actual)) return false;
    return matchesObject(actual, matcher.value, true);
  }
  if (Array.isArray(expected)) {
    return Array.isArray(actual) &&
      actual.length === expected.length &&
      expected.every((entry, index) => matches(actual[index], entry, partial));
  }
  if (isRecord(expected) && isRecord(actual)) {
    return matchesObject(actual, expected, partial);
  }
  try {
    assert.deepStrictEqual(actual, expected);
    return true;
  } catch {
    return Object.is(actual, expected);
  }
}

function matchesObject(
  actual: Readonly<Record<string, unknown>>,
  expected: Readonly<Record<string, unknown>>,
  partial: boolean,
): boolean {
  const actualEntries = Object.entries(actual).filter(([, value]) => value !== undefined);
  const expectedEntries = Object.entries(expected).filter(([, value]) => value !== undefined);
  if (!partial && actualEntries.length !== expectedEntries.length) return false;
  for (const [key, expectedValue] of expectedEntries) {
    if (!(key in actual) || !matches(actual[key], expectedValue, partial)) return false;
  }
  return true;
}

function messageFor(actual: unknown, expected: unknown, relation: string): string {
  return `Expected ${String(actual)} ${relation} ${String(expected)}`.slice(0, 4000);
}

function createExpectation<T>(actual: T, negated: boolean): Expectation<T> {
  function check(pass: boolean, description: string): void {
    if (negated ? pass : !pass) {
      throw new assert.AssertionError({
        message: `${negated ? "Negated assertion failed: " : ""}${description}`,
      });
    }
  }
  const expectation: Expectation<T> = {
    get not() { return createExpectation(actual, !negated); },
    get rejects() {
      return {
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
          const message = thrown instanceof Error ? thrown.message : String(thrown);
          let matched = true;
          if (typeof expected === "string") matched = message.includes(expected);
          else if (expected instanceof RegExp) {
            expected.lastIndex = 0;
            matched = expected.test(message);
          } else if (typeof expected === "function") matched = thrown instanceof expected;
          else if (expected !== undefined) matched = Object.is(thrown, expected);
          if (!matched) {
            throw new assert.AssertionError({
              message: `Expected rejection to match ${String(expected)}, received ${message}`.slice(0, 4000),
            });
          }
        },
      };
    },
    toBe(expected) {
      check(Object.is(actual, expected), messageFor(actual, expected, "to be"));
    },
    toEqual(expected) {
      const equal = matches(normalizeUndefined(actual), normalizeUndefined(expected), false);
      check(equal, messageFor(actual, expected, "to equal"));
    },
    toContain(expected) {
      let found = false;
      if (typeof actual === "string") found = actual.includes(String(expected));
      else if (Array.isArray(actual)) found = actual.some(value => Object.is(value, expected));
      else if (actual instanceof Set) found = actual.has(expected);
      check(found, messageFor(actual, expected, "to contain"));
    },
    toContainEqual(expected) {
      const found = Array.isArray(actual) && actual.some(value => matches(value, expected, false));
      check(found, messageFor(actual, expected, "to contain equal"));
    },
    toHaveLength(expected) {
      const length = (actual as { readonly length?: unknown } | null)?.length;
      check(length === expected, `Expected length ${String(expected)}, received ${String(length)}`);
    },
    toThrow(expected) {
      let thrown: unknown;
      let didThrow = false;
      try {
        if (typeof actual !== "function") throw new TypeError("toThrow expects a function");
        (actual as () => unknown)();
      } catch (error) {
        didThrow = true;
        thrown = error;
      }
      let matchesError = didThrow;
      if (matchesError && expected !== undefined) {
        const message = thrown instanceof Error ? thrown.message : String(thrown);
        if (typeof expected === "string") matchesError = message.includes(expected);
        else if (expected instanceof RegExp) {
          expected.lastIndex = 0;
          matchesError = expected.test(message);
        } else if (typeof expected === "function") matchesError = thrown instanceof expected;
        else matchesError = Object.is(thrown, expected);
      }
      check(matchesError, `Expected function ${matchesError ? (negated ? "not " : "") : ""}to throw`);
    },
    toBeCloseTo(expected, digits = 2) {
      const tolerance = 0.5 * 10 ** -digits;
      const difference = Math.abs(Number(actual) - expected);
      check(Number.isFinite(difference) && difference < tolerance,
        `Expected ${String(actual)} to be close to ${expected} within ${tolerance}`);
    },
    toBeGreaterThan(expected) { check(Number(actual) > expected, messageFor(actual, expected, "to be greater than")); },
    toBeGreaterThanOrEqual(expected) { check(Number(actual) >= expected, messageFor(actual, expected, "to be greater than or equal")); },
    toBeLessThan(expected) { check(Number(actual) < expected, messageFor(actual, expected, "to be less than")); },
    toBeLessThanOrEqual(expected) { check(Number(actual) <= expected, messageFor(actual, expected, "to be less than or equal")); },
    toMatchObject(expected) {
      check(isRecord(actual) && matchesObject(actual, expected, true), messageFor(actual, expected, "to match object"));
    },
    toMatch(expected) {
      const text = String(actual);
      const matched = expected instanceof RegExp ? (expected.lastIndex = 0, expected.test(text)) : text.includes(expected);
      check(matched, messageFor(actual, expected, "to match"));
    },
    toBeDefined() { check(actual !== undefined, "Expected value to be defined"); },
    toBeUndefined() { check(actual === undefined, "Expected value to be undefined"); },
    toBeNull() { check(actual === null, "Expected value to be null"); },
    toBeTrue() { check(actual === true, "Expected value to be true"); },
    toBeFalse() { check(actual === false, "Expected value to be false"); },
  };
  return expectation;
}

const expectImpl = ((actual: unknown) => createExpectation(actual, false)) as ExpectFunction;
expectImpl.objectContaining = objectContaining;
export const expect = expectImpl;
