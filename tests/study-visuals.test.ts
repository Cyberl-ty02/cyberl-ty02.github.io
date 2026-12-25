import { describe, test } from "node:test";
import { expect } from "./expect.ts";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);

import { enhanceStudy } from "../frontend/study-explorers.ts";
import { alphaBetaTrace, bayes, classifyNeighbours, forwardPass, impurity, logicTruthRow } from "../frontend/study-models.ts";

import { globFiles, readText } from "../tools/runtime-io.ts";
const { JSDOM } = require("jsdom") as {
  JSDOM: new (html: string) => { window: Window & typeof globalThis };
};

describe("article visualisation models", () => {
  test("the public archive samples produce the illustrated ID3 feature order", async () => {
    const source = await readText(new URL(
      "../source/_posts/decision-tree-entropy-gini/decision-tree-entropy-gini.md", import.meta.url,
    ));
    type Feature = "era" | "carrier" | "content";
    type Sample = Record<Feature | "label", string>;
    const samples: Sample[] = Array.from(source.matchAll(
      /^\| (?:p|d)\d+ \| (old|new) \| (paper|digital) \| (catalog|essay) \| \$(P|S)\$ \|$/gm,
    ), ([, era, carrier, content, label]) => ({
      era: era!, carrier: carrier!, content: content!, label: label!,
    }));
    expect(samples).toHaveLength(13);
    const entropy = (rows: Sample[]) => {
      const p = rows.filter(row => row.label === "P").length / rows.length;
      return [p, 1 - p].reduce((sum, q) => sum - (q ? q * Math.log2(q) : 0), 0);
    };
    const groups = (rows: Sample[], key: Feature) => [...new Set(rows.map(row => row[key]))]
      .map(value => ({ value, rows: rows.filter(row => row[key] === value) }));
    const gain = (rows: Sample[], key: Feature) => entropy(rows) - groups(rows, key)
      .reduce((sum, group) => sum + group.rows.length / rows.length * entropy(group.rows), 0);
    type Tree = string | { feature: Feature; children: Record<string, Tree> };
    function grow(rows: Sample[], features: Feature[]): Tree {
      if (rows.every(row => row.label === rows[0]!.label)) return rows[0]!.label;
      const feature = [...features].sort((a, b) => gain(rows, b) - gain(rows, a))[0]!;
      return {
        feature,
        children: Object.fromEntries(groups(rows, feature).map(group => [
          group.value, grow(group.rows, features.filter(key => key !== feature)),
        ])),
      };
    }
    const recent = samples.filter(row => row.era === "new");
    expect(gain(recent, "content")).toBeCloseTo(0.4591, 4);
    expect(gain(recent, "carrier")).toBeCloseTo(0.2516, 4);
    expect(grow(samples, ["era", "carrier", "content"])).toEqual({
      feature: "era",
      children: {
        old: "P",
        new: { feature: "content", children: {
          catalog: "S",
          essay: { feature: "carrier", children: { paper: "P", digital: "S" } },
        } },
      },
    });
  });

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

  test("computes every propositional connective for all four assignments", () => {
    const rows = [
      [false, false],
      [false, true],
      [true, false],
      [true, true],
    ] as const;
    expect(rows.map(([p, q]) => {
      const d = logicTruthRow(p, q);
      return [d.p ? 1 : 0, d.q ? 1 : 0, d.notP ? 1 : 0, d.notQ ? 1 : 0,
        d.conjunction ? 1 : 0, d.disjunction ? 1 : 0, d.xor ? 1 : 0,
        d.implication ? 1 : 0, d.biconditional ? 1 : 0];
    })).toEqual([
      [0, 0, 1, 1, 0, 0, 0, 1, 1],
      [0, 1, 1, 0, 0, 1, 1, 1, 0],
      [1, 0, 0, 1, 0, 1, 1, 0, 0],
      [1, 1, 0, 0, 1, 1, 0, 1, 1],
    ]);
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

  test("every public interactive panel exposes a prominent native disclosure affordance", async () => {
    let panels = 0;
    for (const path of await globFiles("source/_posts/**/*.md")) {
      const source = await readText(path);
      for (const block of source.match(/<details\s+data-study-visual="[^"]+"[\s\S]*?<\/details>/g) ?? []) {
        panels += 1;
        expect(block).toContain('class="study-summary-icon"');
        expect(block).toContain('class="study-summary-eyebrow">可交互演示</span>');
        expect(block).toContain('class="study-summary-title">');
        expect(block).toContain('class="study-summary-action"');
        expect(block).not.toMatch(/<summary>\s*交互[：·]/);
      }
    }
    expect(panels).toBeGreaterThan(0);
  });

  test("ordinary quick-review summaries use readable text instead of raw LaTeX delimiters", async () => {
    let summaries = 0;
    for (const path of await globFiles("source/_posts/**/*.md")) {
      const source = await readText(path);
      for (const match of source.matchAll(
        /<details(?<attrs>[^>]*)>\s*<summary>(?<body>[\s\S]*?)<\/summary>/gu,
      )) {
        if (match.groups?.attrs?.includes("data-study-visual")) continue;
        summaries += 1;
        expect(match.groups?.body ?? "").not.toMatch(/\$|\\[()[\]A-Za-z]/u);
      }
    }
    expect(summaries).toBeGreaterThan(0);
  });

  test("retains the fallback and mounts each element only once", () => {
    for (const name of [
      "bayes", "entropy", "knn", "mlp", "logic-connectives", "alpha-beta",
      "search-stepper", "search-complexity",
    ]) {
      const { root } = widget(name);
      enhanceStudy(root);
      expect(root.querySelectorAll(".study-controls")).toHaveLength(1);
      expect(root.textContent).toContain("静态说明");
      if (name === "logic-connectives") expect(root.querySelectorAll("table")).toHaveLength(2);
      else if (name === "search-complexity") expect(root.querySelectorAll("tbody")).toHaveLength(2);
      else expect(root.querySelector("svg")?.getAttribute("role")).toBe("img");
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

  test("switches P and Q, highlights both truth-table rows and explains implication", () => {
    const { root } = widget("logic-connectives");
    const [pToggle, qToggle] = root.querySelectorAll<HTMLButtonElement>(".study-logic-toggle");
    const reset = [...root.querySelectorAll("button")].find(button => button.textContent?.startsWith("重置"))!;
    expect(root.querySelectorAll("tbody")).toHaveLength(2);
    expect(root.querySelectorAll(".study-logic-selected")).toHaveLength(2);
    expect([...root.querySelectorAll<HTMLTableRowElement>('tr[aria-current="true"]')].map(row => row.dataset.logicRow))
      .toEqual(["0", "0"]);
    qToggle!.click();
    pToggle!.click();
    qToggle!.click();
    expect(root.querySelector("output")?.textContent).toContain(
      "P=1，Q=0：¬P=0，¬Q=1，AND=0，OR=1，XOR=1，Implication=0，Biconditional=0",
    );
    expect(root.textContent).toContain("当前前件为真而后件为假，这是蕴含唯一为假的情形");
    expect([...root.querySelectorAll<HTMLTableRowElement>('tr[aria-current="true"]')].map(row => row.dataset.logicRow))
      .toEqual(["2", "2"]);
    reset.click();
    expect(root.querySelector("output")?.textContent).toContain("P=0，Q=0");
  });
});
