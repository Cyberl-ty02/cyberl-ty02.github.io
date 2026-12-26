import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { assertContains } from "./assertions.ts";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);

import { enhanceStudy } from "../frontend/study-explorers.ts";
import {
  computeSearchComplexity, geometricNodes, searchGoal, searchGraph, searchStart, searchTrace,
} from "../frontend/search-study-models.ts";

const { JSDOM } = require("jsdom") as {
  JSDOM: new (html: string) => { window: Window & typeof globalThis };
};

describe("search algorithm teaching models", () => {
  const visitedStates = (strategy: Parameters<typeof searchTrace>[0]) =>
    searchTrace(strategy).at(-1)?.visitedPaths.map(path => path.split(" > ").at(-1));

  test("initializes every strategy with S in the frontier and nothing expanded", () => {
    for (const strategy of ["bfs-tree", "dfs-tree", "ids-tree"] as const) {
      const initial = searchTrace(strategy)[0]!;
      assert.deepStrictEqual(initial.frontier.map(entry => entry.state), ["S"]);
      assert.strictEqual(initial.generated, 1);
      assert.strictEqual(initial.expanded, 0);
      assert.strictEqual(initial.discovered, null);
    }

    const graph = searchTrace("bfs-graph")[0]!;
    assert.deepStrictEqual(graph.frontier.map(entry => entry.state), ["S"]);
    assert.strictEqual(graph.generated, 1);
    assert.strictEqual(graph.expanded, 0);
    assert.deepStrictEqual(graph.discovered, ["S"]);
  });

  test("reproduces deterministic BFS and DFS tree-search orders", () => {
    assert.deepStrictEqual(visitedStates("bfs-tree"), ["S", "A", "B", "C", "D", "D", "G"]);
    assert.deepStrictEqual(visitedStates("dfs-tree"), ["S", "A", "C", "G"]);
    assert.strictEqual(searchTrace("bfs-tree").at(-1)?.discovered, null);
  });

  test("BFS graph search filters states already in the discovered set", () => {
    const final = searchTrace("bfs-graph").at(-1)!;
    assert.deepStrictEqual(visitedStates("bfs-graph"), ["S", "A", "B", "C", "D", "G"]);
    assert.deepStrictEqual(final.filtered.map(item => [item.path.join(" > "), item.state]), [
      ["S > B > D", "D"],
      ["S > A > C > G", "G"],
      ["S > A > D > C", "C"],
    ]);
    assert.deepStrictEqual(final.discovered, ["S", "A", "B", "C", "D", "G"]);
    assert.deepStrictEqual(final.foundPath, ["S", "B", "G"]);
  });

  test("IDS restarts from depth zero and keeps cumulative generation counts", () => {
    const frames = searchTrace("ids-tree");
    const limits = frames.flatMap(frame => frame.action === "开始深度限制" ? [frame.depthLimit] : []);
    const selectedByLimit = limits.map(limit => frames
      .filter(frame => frame.depthLimit === limit && frame.selected !== null)
      .map(frame => frame.selected!.state));
    const final = frames.at(-1)!;
    assert.deepStrictEqual(limits, [0, 1, 2]);
    assert.deepStrictEqual(selectedByLimit, [
      ["S"],
      ["S", "A", "B"],
      ["S", "A", "C", "D", "B", "D", "G"],
    ]);
    assert.deepStrictEqual(visitedStates("ids-tree"), ["S", "S", "A", "B", "S", "A", "C", "D", "B", "D", "G"]);
    assert.strictEqual(final.generated, 11);
    assert.strictEqual(final.expanded, 4);
    assert.strictEqual(final.depthLimit, 2);
    assert.deepStrictEqual(final.foundPath, ["S", "B", "G"]);
    assert.strictEqual(final.discovered, null);
  });

  test("matches an independent recursive DLS reference", () => {
    const depthLimited = (limit: number) => {
      const order: string[] = [];
      const walk = (state: keyof typeof searchGraph, depth: number): boolean => {
        order.push(state);
        if (state === searchGoal) return true;
        if (depth === limit) return false;
        return searchGraph[state].some(child => walk(child, depth + 1));
      };
      walk(searchStart, 0);
      return order;
    };

    const expected = [0, 1, 2].flatMap(depthLimited);
    assert.deepStrictEqual(visitedStates("ids-tree"), expected);
    assert.deepStrictEqual(depthLimited(2), ["S", "A", "C", "D", "B", "D", "G"]);
    assert.notDeepStrictEqual(depthLimited(2), ["S", "A", "B", "C", "D", "D", "G"]);
  });

  test("derives exact BFS, DFS and IDS integer bounds including repeated IDS layers", () => {
    assert.strictEqual(geometricNodes(2, 3), 15n);
    const standard = computeSearchComplexity({
      b: 2, d: 3, m: 5, costStep: 1, generatedPerSecond: 10,
      timeLimit: 1, memoryCapacity: 8, model: "standard",
    });
    assert.deepStrictEqual(standard.generated, { bfs: 15n, dfs: 63n, ids: 26n });
    assert.deepStrictEqual(standard.storage, { bfs: 8n, dfs: 11n, ids: 7n });
    assert.deepStrictEqual(standard.idsLayers.map(layer => [layer.depth, layer.repetitions, layer.contribution]), [
      [0, 4, 4n], [1, 3, 6n], [2, 2, 8n], [3, 1, 8n],
    ]);

    const frontier = computeSearchComplexity({
      b: 2, d: 3, m: 5, costStep: 2, generatedPerSecond: 10,
      timeLimit: 3, memoryCapacity: 15, model: "frontier",
    });
    assert.deepStrictEqual(frontier.generated, { bfs: 29n, dfs: 63n, ids: 26n });
    assert.deepStrictEqual(frontier.storage, { bfs: 15n, dfs: 6n, ids: 4n });
    assert.strictEqual(frontier.optimalCost, 6n);
    assert.deepStrictEqual(frontier.memoryFits, { bfs: true, dfs: true, ids: true });

    const noExtraLayer = computeSearchComplexity({
      b: 2, d: 3, m: 3, costStep: 1, generatedPerSecond: 1,
      timeLimit: 1, memoryCapacity: 8, model: "frontier",
    });
    assert.strictEqual(noExtraLayer.generated.bfs, 15n);
    assert.strictEqual(noExtraLayer.storage.bfs, 8n);
  });

  test("matches the layered and closed-form IDS counts across non-chain boundaries", () => {
    const layeredIds = (b: number, d: number) => {
      let total = 0n;
      let nodes = 1n;
      for (let depth = 0; depth <= d; depth += 1) {
        total += BigInt(d - depth + 1) * nodes;
        nodes *= BigInt(b);
      }
      return total;
    };
    const closedIds = (b: bigint, d: bigint) =>
      (b ** (d + 2n) - (d + 2n) * b + (d + 1n)) / ((b - 1n) ** 2n);

    for (let b = 2; b <= 8; b += 1) {
      for (let d = 0; d <= 8; d += 1) {
        const layered = layeredIds(b, d);
        assert.strictEqual(closedIds(BigInt(b), BigInt(d)), layered);
        const model = computeSearchComplexity({
          b, d, m: d + 2, costStep: 1, generatedPerSecond: 1,
          timeLimit: 1, memoryCapacity: 1, model: "frontier",
        });
        assert.strictEqual(model.generated.ids, layered);
        const level = BigInt(b) ** BigInt(d);
        assert.strictEqual(model.generated.bfs, geometricNodes(b, d) + (level - 1n) * BigInt(b));
        assert.strictEqual(model.storage.bfs, level + (level - 1n) * BigInt(b - 1));
      }
    }
  });

  test("handles b=1, d=0, m=d and rejects inconsistent resource inputs", () => {
    const chain = computeSearchComplexity({
      b: 1, d: 3, m: 5, costStep: 1, generatedPerSecond: 1,
      timeLimit: 10, memoryCapacity: 1, model: "frontier",
    });
    assert.deepStrictEqual(chain.generated, { bfs: 4n, dfs: 6n, ids: 10n });
    assert.deepStrictEqual(chain.storage, { bfs: 1n, dfs: 1n, ids: 1n });
    assert.deepStrictEqual(chain.idsLayers.map(layer => layer.contribution), [4n, 3n, 2n, 1n]);

    const rootOnly = computeSearchComplexity({
      b: 2, d: 0, m: 0, costStep: 1, generatedPerSecond: 1,
      timeLimit: 1, memoryCapacity: 1, model: "frontier",
    });
    assert.deepStrictEqual(rootOnly.generated, { bfs: 1n, dfs: 1n, ids: 1n });
    assert.deepStrictEqual(rootOnly.storage, { bfs: 1n, dfs: 1n, ids: 1n });

    for (let b = 2; b <= 5; b += 1) {
      for (let d = 0; d <= 5; d += 1) {
        const boundary = computeSearchComplexity({
          b, d, m: d, costStep: 1, generatedPerSecond: 1,
          timeLimit: 1, memoryCapacity: 1, model: "frontier",
        });
        assert.strictEqual(boundary.generated.bfs, geometricNodes(b, d));
        assert.strictEqual(boundary.storage.bfs, BigInt(b) ** BigInt(d));
      }
    }

    const exactBudget = computeSearchComplexity({
      b: 2, d: 1, m: 1, costStep: 1, generatedPerSecond: 2,
      timeLimit: 2, memoryCapacity: 2, model: "frontier",
    });
    assert.deepStrictEqual(exactBudget.seconds, { bfs: 2n, dfs: 2n, ids: 2n });
    assert.deepStrictEqual(exactBudget.timeFits, { bfs: true, dfs: true, ids: true });
    assert.deepStrictEqual(exactBudget.memoryFits, { bfs: true, dfs: true, ids: true });

    const shortBudget = computeSearchComplexity({
      b: 2, d: 1, m: 1, costStep: 1, generatedPerSecond: 2,
      timeLimit: 1, memoryCapacity: 1, model: "frontier",
    });
    assert.deepStrictEqual(shortBudget.timeFits, { bfs: false, dfs: false, ids: false });
    assert.deepStrictEqual(shortBudget.memoryFits, { bfs: false, dfs: false, ids: false });

    assert.throws(() => computeSearchComplexity({
      b: 2, d: 4, m: 3, costStep: 1, generatedPerSecond: 1,
      timeLimit: 1, memoryCapacity: 100, model: "standard",
    }), { message: /m must be at least d/u });
    assert.throws(() => computeSearchComplexity({
      b: 2, d: 3, m: 3, costStep: 1, generatedPerSecond: 0,
      timeLimit: 1, memoryCapacity: 100, model: "standard",
    }), { message: /generatedPerSecond/u });
    assert.throws(() => computeSearchComplexity({
      b: 2, d: 3, m: 3, costStep: 1, generatedPerSecond: 1,
      timeLimit: 1.5, memoryCapacity: 100, model: "standard",
    }), { message: /timeLimit/u });
  });
});

describe("search visualisation controls", () => {
  function widget(name: string) {
    const dom = new JSDOM("<details open><summary>图</summary><p>静态计算仍保留</p></details>");
    const root = dom.window.document.querySelector("details")!;
    root.dataset.studyVisual = name;
    enhanceStudy(root);
    const input = (control: HTMLInputElement | HTMLSelectElement, value: string) => {
      control.value = value;
      control.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    };
    return { dom, root, input, text: () => root.querySelector("output")!.textContent! };
  }

  test("mounts the strategy stepper once and supports next, previous, reset and selection changes", () => {
    const { dom, root } = widget("search-stepper");
    enhanceStudy(root);
    assert.strictEqual(root.querySelectorAll(".study-controls").length, 1);
    assertContains(root.textContent, "静态计算仍保留");
    const snapshot = () => root.querySelector(".study-search-snapshot")!.textContent!;
    const output = () => root.querySelector("output")!.textContent!;
    assertContains(snapshot(), "Frontier（队首→队尾）：S（S）");
    assertContains(output(), "生成 1 个树节点");
    assertContains(output(), "扩展 0 个非目标节点");
    const edges = [...root.querySelectorAll<SVGLineElement>(".study-search-edge")];
    assert.strictEqual(edges.length, 8);
    assert.strictEqual(edges.every(edge => edge.getAttribute("marker-end")?.includes("study-search-arrowhead")), true);
    assert.strictEqual(root.querySelectorAll(".study-search-arrowhead").length, 1);
    assert.strictEqual(edges.some(edge =>
      edge.getAttribute("x1") === "360"
      && edge.getAttribute("y1") === "235"
      && edge.getAttribute("x2") === "120"
      && edge.getAttribute("y2") === "195"
    ), true);
    const buttons = [...root.querySelectorAll<HTMLButtonElement>("button")];
    assert.deepStrictEqual(buttons.map(button => button.textContent), ["上一步", "下一步", "重置"]);
    assert.strictEqual(buttons[0]!.disabled, true);
    buttons[1]!.click();
    assertContains(root.querySelector("output")!.textContent, "取出并扩展 · 当前 S");
    buttons[0]!.click();
    assertContains(root.querySelector("output")!.textContent, "初始化");

    const strategy = root.querySelector("select")!;
    strategy.value = "DFS · Tree Search";
    strategy.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
    assertContains(snapshot(), "Frontier（栈底→栈顶，从右端取出）：S（S）");
    for (let i = 0; i < 100 && !buttons[1]!.disabled; i += 1) buttons[1]!.click();
    assertContains(root.textContent, "最终路径：S → A → C → G");
    assert.strictEqual(root.querySelector(".study-search-filtered"), null);

    strategy.value = "BFS · Graph Search";
    strategy.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
    assertContains(snapshot(), "Discovered：S");
    for (let i = 0; i < 100 && !root.querySelector(".study-search-filtered"); i += 1) buttons[1]!.click();
    assertContains(root.querySelector(".study-search-filtered")!.textContent, "累计重复过滤（截至当前步骤）");

    buttons[2]!.click();
    assert.strictEqual(strategy.selectedIndex, 0);
    assertContains(root.querySelector("output")!.textContent, "初始化");
    assertContains(snapshot(), "Frontier（队首→队尾）：S（S）");
    assert.strictEqual(root.querySelectorAll("svg rect").length, 6);
  });

  test("updates exact complexity rows, reports resource fit and refreshes IDS layers", () => {
    const { root, input } = widget("search-complexity");
    const [b, d, m] = root.querySelectorAll<HTMLInputElement>('input[type="range"]');
    assertContains(root.querySelector("tbody")!.textContent, "DFS");
    assert.deepStrictEqual([...root.querySelectorAll("tbody")[1]!.querySelectorAll("tr")[0]!.querySelectorAll("td")]
      .map(cell => cell.textContent), ["4", "1", "4"]);
    input(d!, "5");
    input(m!, "4");
    assertContains(root.querySelector("output")!.textContent, "m must be at least d");

    input(d!, "0");
    input(m!, "0");
    input(b!, "1");
    assertContains(root.querySelectorAll("tbody")[0]!.textContent, "1 秒 · 满足时间");
    assertContains(root.querySelectorAll("tbody")[1]!.textContent, "1");
    const model = root.querySelectorAll("select")[0]!;
    input(model, "Frontier-only 紧上界");
    assertContains(root.querySelector(".study-returns")!.textContent, "最后一个节点为目标");
    root.querySelectorAll<HTMLButtonElement>("button")[0]!.click();
    assert.deepStrictEqual([b!.value, d!.value, m!.value], ["2", "3", "5"]);
  });
});
