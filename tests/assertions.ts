import assert from "node:assert/strict";

function includesValue(value: unknown, expected: unknown): boolean {
  if (typeof value === "string") {
    assert.strictEqual(typeof expected, "string", "A string can only be checked for a string");
    return value.includes(expected as string);
  }
  if (Array.isArray(value) || value instanceof Set) {
    return [...value].some((entry) => entry === expected);
  }
  assert.fail("Expected a string, array, or Set");
}

export function assertContains(value: unknown, expected: unknown): void {
  assert.ok(includesValue(value, expected), `Expected value to contain ${String(expected)}`);
}

export function assertNotContains(value: unknown, expected: unknown): void {
  assert.ok(!includesValue(value, expected), `Expected value not to contain ${String(expected)}`);
}

function requireNumber(value: unknown, message: string): number {
  assert.strictEqual(typeof value, "number", message);
  return value as number;
}

export function assertCloseTo(actual: unknown, expected: unknown, digits = 2): void {
  const received = requireNumber(actual, "Expected received value to be a number");
  const comparison = requireNumber(expected, "Expected comparison value to be a number");
  if (received === comparison) return;
  const tolerance = 0.5 * 10 ** -digits;
  assert.ok(
    Number.isFinite(received) &&
      Number.isFinite(comparison) &&
      Math.abs(received - comparison) < tolerance,
    `Expected ${received} to be close to ${comparison} within ${tolerance}`,
  );
}
