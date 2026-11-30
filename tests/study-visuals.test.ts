import { describe, expect, test } from "bun:test";

import { enhanceStudy } from "../frontend/study-explorers.ts";
import { alphaBetaTrace, bayes, classifyNeighbours, forwardPass, impurity } from "../frontend/study-models.ts";

const { JSDOM } = require("jsdom") as {
  JSDOM: new (html: string) => { window: Window & typeof globalThis };
};

describe("article visualisation models", () => {
  test("explains both Bayes alert branches and an undefined posterior", () => {
    const d = bayes(0.03, 0.90, 0.06);
    expect(d.trueAlert).toBeCloseTo(0.027, 12);
    expect(d.falseAlert).toBeCloseTo(0.0582, 12);
    expect(d.posterior).toBeCloseTo(45 / 142, 12);
    expect(bayes(0, 1, 0).posterior).toBeNull();
    expect(bayes(1, 1, 0).posterior).toBe(1);
  });

  test("preserves pure and balanced entropy and Gini values", () => {
    for (const p of [0, 1]) expect(impurity(p)).toEqual({ entropy: 0, gini: 0 });
    expect(impurity(0.5)).toEqual({ entropy: 1, gini: 0.5 });
    expect(impurity(0.1).entropy).toBeCloseTo(impurity(0.9).entropy, 12);
  });

  test("uses the original k-NN order, both tie rules and the zero-distance rule", () => {
    const d = classifyNeighbours(0, 0, 5, false);
    expect(d.neighbours.map(p => p.id)).toEqual(["A1", "B1", "A2", "B3", "B2"]);
    expect(d.scores).toEqual({ A: 2, B: 3 });
    expect(d.prediction).toBe("B");
    expect(classifyNeighbours(0, 0, 8, false)).toMatchObject({ tie: true, prediction: "A" });
    expect(classifyNeighbours(-2, 0, 1, false)).toMatchObject({
      distanceTie: true, neighbours: [expect.objectContaining({ id: "A1" })],
    });
    expect(classifyNeighbours(10, 0, 5, true)).toMatchObject({ zeroOnly: true, scores: { A: 1, B: 0 } });
    expect(classifyNeighbours(0, 0, 5, true).scores.B).toBeCloseTo(1.877, 3);
  });

  test("distinguishes affine preactivation from Sigmoid and thresholding", () => {
    const active = forwardPass(1, 0.5, 0.5, true);
    expect(active.z1).toBeCloseTo(0.75, 12);
    expect(active.z2).toBeCloseTo(-0.2, 12);
    expect(active.h2).toBe(0);
    expect(active.z).toBeCloseTo(0.35, 12);
    expect(active.sigmoid).toBeCloseTo(0.5866, 4);
    expect(active.label).toBe(1);
    expect(forwardPass(1, 0.5, 0.6, true).label).toBe(0);
    const affine = forwardPass(1, 0.5, 0.5, false);
    expect(affine.z).toBeCloseTo(0.13, 12);
    expect(affine.sigmoid).not.toBe(affine.z);
  });

  test("recomputes fail-soft bounds and counts when root order changes", () => {
    const first = alphaBetaTrace().at(-1);
    expect(first?.leaves).toEqual(["6", "7", "8", "9", "4"]);
    expect(first?.pruned).toEqual(["12", "3"]);
    expect(first?.results).toMatchObject({
      X: { value: 9, bound: "下界" }, M: { value: 4, bound: "上界" },
      R: { value: 8, bound: "精确值" }, Z: { value: 8, bound: "精确值" },
    });
    const right = alphaBetaTrace(true).at(-1);
    expect(right?.leaves).toEqual(["8", "9", "6", "4"]);
    expect(right?.pruned).toEqual(["12", "7", "3"]);
    expect(right?.results.L).toEqual({ value: 6, bound: "上界" });
    expect(right?.results.Z).toEqual(first?.results.Z);
  });
});

describe("article visualisation controls", () => {
  function widget(name: string) {
    const dom = new JSDOM("<details open><summary>图</summary><p>静态说明</p></details>");
    const root = dom.window.document.querySelector("details")!;
    root.dataset.studyVisual = name;
    enhanceStudy(root);
    return { dom, root };
  }

  test("retains the fallback and mounts each element only once", () => {
    for (const name of ["bayes", "entropy", "knn", "mlp", "alpha-beta"]) {
      const { root } = widget(name);
      enhanceStudy(root);
      expect(root.querySelectorAll(".study-controls")).toHaveLength(1);
      expect(root.textContent).toContain("静态说明");
      expect(root.querySelector("svg")?.getAttribute("role")).toBe("img");
    }
    expect(widget("constructor").root.querySelector(".study-controls")).toBeNull();
  });

  test("responds to slider input then resets Bayesian settings", () => {
    const { dom, root } = widget("bayes");
    const fields = root.querySelectorAll("input");
    const sensitivity = fields[1]!;
    const falsePositive = fields[2]!;
    sensitivity.value = "0";
    falsePositive.value = "0";
    falsePositive.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    expect(root.querySelector("output")?.textContent).toContain("后验未定义");
    root.querySelector("button")!.click();
    expect(root.querySelector("output")?.textContent).toContain("31.69%");
  });

  test("does not expose unknown leaf values and supports forward, backward, reset and order switching", () => {
    const { dom, root } = widget("alpha-beta");
    const labels = () => [...root.querySelectorAll("svg text")].map(n => n.textContent);
    const [previous, next, reset] = root.querySelectorAll("button");
    expect(labels().filter(i => i === "?")).toHaveLength(7);
    expect(previous?.disabled).toBe(true);
    for (let i = 0; i < 100 && !next?.disabled; i++) next?.click();
    expect(labels()).not.toContain("12");
    expect(labels().filter(i => i === "×")).toHaveLength(2);
    expect(root.querySelector("output")?.textContent).toContain("5 次");
    previous?.click();
    expect(next?.disabled).toBe(false);
    reset?.click();
    const order = root.querySelector("select")!;
    order.selectedIndex = 1;
    order.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
    for (let i = 0; i < 100 && !next?.disabled; i++) next?.click();
    expect(root.querySelector("output")?.textContent).toContain("4 次");
    expect(labels().filter(i => i === "×")).toHaveLength(3);
  });
});
