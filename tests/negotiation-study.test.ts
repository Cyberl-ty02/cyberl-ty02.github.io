import { describe, test } from "node:test";
import { expect } from "./expect.ts";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
import { enhanceStudy } from "../frontend/study-explorers.ts";
import { negotiationUtilities, offerVertices, rationalOffers, targetNegotiation } from "../frontend/negotiation-study-models.ts";

const { JSDOM } = require("jsdom") as { JSDOM: new (html: string) => { window: Window & typeof globalThis } };

describe("continuous two-resource negotiation", () => {
  test("checks corners, exchange envy, IR polygon and every slider optimum by enumerating allocations", () => {
    expect(offerVertices.map(negotiationUtilities)).toEqual([[0, 16], [12, 9], [16, 0], [4, 7]]);
    // Multiples of 1/120 include an exact optimiser for every tenth of utility.
    const n = 120;
    const best = new Map<number, number>();
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
      const a = 12 * i + 4 * j, b = 7 * (n - i) + 9 * (n - j);
      const swap = a >= 12 * (n - i) + 4 * (n - j) && b >= 7 * i + 9 * j;
      expect(swap).toBe(3 * i + j >= 2 * n && 7 * i + 9 * j <= 8 * n);
      best.set(a, Math.max(best.get(a) ?? -1, b));
    }
    for (let k = 0; k <= 160; k++) {
      const answer = targetNegotiation(k / 10);
      const [a, b] = answer.utilities;
      const expectedB = best.get(12 * k)!;
      expect(a * n).toBeCloseTo(12 * k, 9);
      expect(b * n).toBeCloseTo(expectedB, 9);
      expect(answer.individuallyRational).toBe(12 * k >= n && expectedB >= 6 * n);
      expect(answer.envyFree).toBe(12 * k >= 8 * n && expectedB >= 8 * n);
      expect(answer.offer.every(x => x >= 0 && x <= 1)).toBe(true);
      if (k > 0) expect(b).toBeLessThan(targetNegotiation((k - 1) / 10).utilities[1]);
    }
    // Intersect each pair of constraint lines using integer determinants.
    const lines = [[1, 0, 0], [1, 0, 1], [0, 1, 0], [0, 1, 1], [12, 4, 1], [7, 9, 10]] as const;
    const corners = new Set<string>();
    for (const [a, b, c] of lines) for (const [d, e, f] of lines) {
      const det = a * e - b * d, i = c * e - b * f, j = a * f - c * d;
      if (det <= 0 || i < 0 || j < 0 || i > det || j > det) continue;
      if (12 * i + 4 * j >= det && 7 * i + 9 * j <= 10 * det) corners.add(`${i / det},${j / det}`);
    }
    expect(new Set(rationalOffers.map(p => p.join(",")))).toEqual(corners);
  });

  test("includes both ends of each acceptable frontier interval and rejects infeasible targets", () => {
    for (const [flag, lo, hi] of [["individuallyRational", 1, 40 / 3], ["envyFree", 8, 112 / 9]] as const) {
      expect([lo - 1e-7, lo, hi, hi + 1e-7].map(t => targetNegotiation(t)[flag])).toEqual([false, true, true, false]);
    }
    for (const t of [-0.1, 16.1, NaN, Infinity]) expect(() => targetNegotiation(t)).toThrow(RangeError);
    expect([0, 10, 12, 16].map(t => targetNegotiation(t).offer)).toEqual([[0, 0], [5 / 6, 0], [1, 0], [1, 1]]);
  });

  test("compares both efficient edges with exact integer scores, retaining ties", () => {
    const n = 19 * 168;
    for (const [da, db] of [[0, 0], [1, 6]] as const) {
      const maxima = [-1, -1, -1], winners: number[][] = [[], [], []];
      for (let k = 0; k <= 2 * n; k++) {
        const i = Math.min(k, n), j = k - i;
        const a = 12 * i + 4 * j, b = 16 * n - 7 * i - 9 * j;
        if (a < da * n || b < db * n) continue;
        [a + b, Math.min(a, b), (a - da * n) * (b - db * n)].forEach((value, index) => {
          if (value > maxima[index]!) { maxima[index] = value; winners[index] = []; }
          if (value === maxima[index]) winners[index]!.push(k);
        });
      }
      expect(winners).toEqual([[n], [16 * n / 19], [da ? 127 * n / 168 : n]]);
      expect(maxima).toEqual([21 * n, 192 * n / 19, da ? 12769 * n * n / 336 : 108 * n * n]);
    }
  });

  test("preserves fallback, updates shares and thresholds, and resets without duplicate controls", () => {
    const { window } = new JSDOM('<details open data-study-visual="target-negotiation"><summary>t</summary><p>静态</p></details>');
    const root = window.document.querySelector("details")!;
    enhanceStudy(root); enhanceStudy(root);
    expect(root.querySelectorAll(".study-controls")).toHaveLength(1);
    expect(root.textContent).toContain("静态");
    const slider = root.querySelector<HTMLInputElement>('input[type="range"]')!;
    const toggle = root.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    const output = () => root.querySelector("output")!.textContent;
    expect(output()).toContain("10.1667");
    expect(root.textContent).toContain("83.33%");
    toggle.click();
    expect(root.querySelector(".study-pale-green")!.getAttribute("visibility")).toBe("visible");
    for (const [t, message] of [[0, "A 低于"], [12, "折点"], [14, "B 低于"], [16, "0.0000"]] as const) {
      slider.value = String(t);
      slider.dispatchEvent(new window.Event("input", { bubbles: true }));
      expect(output()).toContain(message);
      expect(root.querySelector("svg")!.getAttribute("aria-label")).toBe(output());
    }
    root.querySelector("button")!.click();
    expect([slider.value, toggle.checked]).toEqual(["10", false]);
    expect(output()).toContain("10.1667");
  });
});
