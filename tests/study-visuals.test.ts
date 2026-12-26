import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { assertCloseTo, assertContains, assertNotContains } from "./assertions.ts";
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
    assert.strictEqual(samples.length, 13);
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
    assertCloseTo(gain(recent, "content"), 0.4591, 4);
    assertCloseTo(gain(recent, "carrier"), 0.2516, 4);
    assert.deepStrictEqual(grow(samples, ["era", "carrier", "content"]), {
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
    assertCloseTo(d.trueAlert, 0.027, 12);
    assertCloseTo(d.falseAlert, 0.0582, 12);
    assertCloseTo(d.posterior, 45 / 142, 12);
    assert.strictEqual(bayes(0, 1, 0).posterior, null);
    assert.strictEqual(bayes(1, 1, 0).posterior, 1);
  });

  test("preserves pure and balanced entropy and Gini values", () => {
    for (const p of [0, 1]) assert.deepStrictEqual(impurity(p), { entropy: 0, gini: 0 });
    assert.deepStrictEqual(impurity(0.5), { entropy: 1, gini: 0.5 });
    assertCloseTo(impurity(0.1).entropy, impurity(0.9).entropy, 12);
  });

  test("uses the original k-NN order, both tie rules and the zero-distance rule", () => {
    const d = classifyNeighbours(0, 0, 5, false);
    assert.deepStrictEqual(d.neighbours.map(p => p.id), ["A1", "B1", "A2", "B3", "B2"]);
    assert.deepStrictEqual(d.scores, { A: 2, B: 3 });
    assert.strictEqual(d.prediction, "B");
    const tied = classifyNeighbours(0, 0, 8, false);
    assert.strictEqual(tied.tie, true);
    assert.strictEqual(tied.prediction, "A");
    const distanceTied = classifyNeighbours(-2, 0, 1, false);
    assert.strictEqual(distanceTied.distanceTie, true);
    assert.strictEqual(distanceTied.neighbours.length, 1);
    assert.strictEqual(distanceTied.neighbours[0]?.id, "A1");
    const zeroOnly = classifyNeighbours(10, 0, 5, true);
    assert.strictEqual(zeroOnly.zeroOnly, true);
    assert.deepStrictEqual(zeroOnly.scores, { A: 1, B: 0 });
    assertCloseTo(classifyNeighbours(0, 0, 5, true).scores.B, 1.877, 3);
  });

  test("distinguishes affine preactivation from Sigmoid and thresholding", () => {
    const active = forwardPass(1, 0.5, 0.5, true);
    assertCloseTo(active.z1, 0.75, 12);
    assertCloseTo(active.z2, -0.2, 12);
    assert.strictEqual(active.h2, 0);
    assertCloseTo(active.z, 0.35, 12);
    assertCloseTo(active.sigmoid, 0.5866, 4);
    assert.strictEqual(active.label, 1);
    assert.strictEqual(forwardPass(1, 0.5, 0.6, true).label, 0);
    const affine = forwardPass(1, 0.5, 0.5, false);
    assertCloseTo(affine.z, 0.13, 12);
    assert.notStrictEqual(affine.sigmoid, affine.z);
  });

  test("recomputes fail-soft bounds and counts when root order changes", () => {
    const first = alphaBetaTrace().at(-1);
    assert.deepStrictEqual(first?.leaves, ["6", "7", "8", "9", "4"]);
    assert.deepStrictEqual(first?.pruned, ["12", "3"]);
    assert.ok(first);
    for (const [key, expected] of [
      ["X", { value: 9, bound: "下界" }],
      ["M", { value: 4, bound: "上界" }],
      ["R", { value: 8, bound: "精确值" }],
      ["Z", { value: 8, bound: "精确值" }],
    ] as const) {
      assert.deepStrictEqual(first.results[key], expected);
    }
    const right = alphaBetaTrace(true).at(-1);
    assert.deepStrictEqual(right?.leaves, ["8", "9", "6", "4"]);
    assert.deepStrictEqual(right?.pruned, ["12", "7", "3"]);
    assert.deepStrictEqual(right?.results.L, { value: 6, bound: "上界" });
    assert.deepStrictEqual(right?.results.Z, first?.results.Z);
  });

  test("computes every propositional connective for all four assignments", () => {
    const rows = [
      [false, false],
      [false, true],
      [true, false],
      [true, true],
    ] as const;
    assert.deepStrictEqual(rows.map(([p, q]) => {
      const d = logicTruthRow(p, q);
      return [d.p ? 1 : 0, d.q ? 1 : 0, d.notP ? 1 : 0, d.notQ ? 1 : 0,
        d.conjunction ? 1 : 0, d.disjunction ? 1 : 0, d.xor ? 1 : 0,
        d.implication ? 1 : 0, d.biconditional ? 1 : 0];
    }), [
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
        assertContains(block, 'class="study-summary-icon"');
        assertContains(block, 'class="study-summary-eyebrow">可交互演示</span>');
        assertContains(block, 'class="study-summary-title">');
        assertContains(block, 'class="study-summary-action"');
        assert.doesNotMatch(String(block), /<summary>\s*交互[：·]/);
      }
    }
    assert.ok(panels > 0);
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
        assert.doesNotMatch(String(match.groups?.body ?? ""), /\$|\\[()[\]A-Za-z]/u);
      }
    }
    assert.ok(summaries > 0);
  });

  test("retains the fallback and mounts each element only once", () => {
    for (const name of [
      "bayes", "entropy", "knn", "mlp", "logic-connectives", "alpha-beta",
      "search-stepper", "search-complexity",
    ]) {
      const { root } = widget(name);
      enhanceStudy(root);
      assert.strictEqual(root.querySelectorAll(".study-controls").length, 1);
      assertContains(root.textContent, "静态说明");
      if (name === "logic-connectives") assert.strictEqual(root.querySelectorAll("table").length, 2);
      else if (name === "search-complexity") assert.strictEqual(root.querySelectorAll("tbody").length, 2);
      else assert.strictEqual(root.querySelector("svg")?.getAttribute("role"), "img");
    }
    assert.strictEqual(widget("constructor").root.querySelector(".study-controls"), null);
  });

  test("responds to slider input then resets Bayesian settings", () => {
    const { dom, root } = widget("bayes");
    const fields = root.querySelectorAll("input");
    const sensitivity = fields[1]!;
    const falsePositive = fields[2]!;
    sensitivity.value = "0";
    falsePositive.value = "0";
    falsePositive.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    assertContains(root.querySelector("output")?.textContent, "后验未定义");
    root.querySelector("button")!.click();
    assertContains(root.querySelector("output")?.textContent, "31.69%");
  });

  test("does not expose unknown leaf values and supports forward, backward, reset and order switching", () => {
    const { dom, root } = widget("alpha-beta");
    const labels = () => [...root.querySelectorAll("svg text")].map(n => n.textContent);
    const [previous, next, reset] = root.querySelectorAll("button");
    assert.strictEqual(labels().filter(i => i === "?").length, 7);
    assert.strictEqual(previous?.disabled, true);
    for (let i = 0; i < 100 && !next?.disabled; i++) next?.click();
    assertNotContains(labels(), "12");
    assert.strictEqual(labels().filter(i => i === "×").length, 2);
    assertContains(root.querySelector("output")?.textContent, "5 次");
    previous?.click();
    assert.strictEqual(next?.disabled, false);
    reset?.click();
    const order = root.querySelector("select")!;
    order.selectedIndex = 1;
    order.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
    for (let i = 0; i < 100 && !next?.disabled; i++) next?.click();
    assertContains(root.querySelector("output")?.textContent, "4 次");
    assert.strictEqual(labels().filter(i => i === "×").length, 3);
  });

  test("switches P and Q, highlights both truth-table rows and explains implication", () => {
    const { root } = widget("logic-connectives");
    const [pToggle, qToggle] = root.querySelectorAll<HTMLButtonElement>(".study-logic-toggle");
    const reset = [...root.querySelectorAll("button")].find(button => button.textContent?.startsWith("重置"))!;
    assert.strictEqual(root.querySelectorAll("tbody").length, 2);
    assert.strictEqual(root.querySelectorAll(".study-logic-selected").length, 2);
    assert.deepStrictEqual([...root.querySelectorAll<HTMLTableRowElement>('tr[aria-current="true"]')].map(row => row.dataset.logicRow), ["0", "0"]);
    qToggle!.click();
    pToggle!.click();
    qToggle!.click();
    assertContains(root.querySelector("output")?.textContent, "P=1，Q=0：¬P=0，¬Q=1，AND=0，OR=1，XOR=1，Implication=0，Biconditional=0");
    assertContains(root.textContent, "当前前件为真而后件为假，这是蕴含唯一为假的情形");
    assert.deepStrictEqual([...root.querySelectorAll<HTMLTableRowElement>('tr[aria-current="true"]')].map(row => row.dataset.logicRow), ["2", "2"]);
    reset.click();
    assertContains(root.querySelector("output")?.textContent, "P=0，Q=0");
  });
});
