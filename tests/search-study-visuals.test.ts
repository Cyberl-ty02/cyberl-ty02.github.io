import { describe, test } from "node:test";
import { expect } from "./expect.ts";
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
      expect(initial.frontier.map(entry => entry.state)).toEqual(["S"]);
      expect(initial.generated).toBe(1);
      expect(initial.expanded).toBe(0);
      expect(initial.discovered).toBeNull();
    }

    const graph = searchTrace("bfs-graph")[0]!;
    expect(graph.frontier.map(entry => entry.state)).toEqual(["S"]);
    expect(graph.generated).toBe(1);
    expect(graph.expanded).toBe(0);
    expect(graph.discovered).toEqual(["S"]);
  });

  test("reproduces deterministic BFS and DFS tree-search orders", () => {
    expect(visitedStates("bfs-tree")).toEqual(["S", "A", "B", "C", "D", "D", "G"]);
    expect(visitedStates("dfs-tree")).toEqual(["S", "A", "C", "G"]);
    expect(searchTrace("bfs-tree").at(-1)?.discovered).toBeNull();
  });

  test("BFS graph search filters states already in the discovered set", () => {
    const final = searchTrace("bfs-graph").at(-1)!;
    expect(visitedStates("bfs-graph")).toEqual(["S", "A", "B", "C", "D", "G"]);
    expect(final.filtered.map(item => [item.path.join(" > "), item.state])).toEqual([
      ["S > B > D", "D"],
      ["S > A > C > G", "G"],
      ["S > A > D > C", "C"],
    ]);
    expect(final.discovered).toEqual(["S", "A", "B", "C", "D", "G"]);
    expect(final.foundPath).toEqual(["S", "B", "G"]);
  });

  test("IDS restarts from depth zero and keeps cumulative generation counts", () => {
    const frames = searchTrace("ids-tree");
    const limits = frames.flatMap(frame => frame.action === "开始深度限制" ? [frame.depthLimit] : []);
    const selectedByLimit = limits.map(limit => frames
      .filter(frame => frame.depthLimit === limit && frame.selected !== null)
      .map(frame => frame.selected!.state));
    const final = frames.at(-1)!;
    expect(limits).toEqual([0, 1, 2]);
    expect(selectedByLimit).toEqual([
      ["S"],
      ["S", "A", "B"],
      ["S", "A", "C", "D", "B", "D", "G"],
    ]);
    expect(visitedStates("ids-tree")).toEqual(["S", "S", "A", "B", "S", "A", "C", "D", "B", "D", "G"]);
    expect(final.generated).toBe(11);
    expect(final.expanded).toBe(4);
    expect(final.depthLimit).toBe(2);
    expect(final.foundPath).toEqual(["S", "B", "G"]);
    expect(final.discovered).toBeNull();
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
    expect(visitedStates("ids-tree")).toEqual(expected);
    expect(depthLimited(2)).toEqual(["S", "A", "C", "D", "B", "D", "G"]);
    expect(depthLimited(2)).not.toEqual(["S", "A", "B", "C", "D", "D", "G"]);
  });

  test("derives exact BFS, DFS and IDS integer bounds including repeated IDS layers", () => {
    expect(geometricNodes(2, 3)).toBe(15n);
    const standard = computeSearchComplexity({
      b: 2, d: 3, m: 5, costStep: 1, generatedPerSecond: 10,
      timeLimit: 1, memoryCapacity: 8, model: "standard",
    });
    expect(standard.generated).toEqual({ bfs: 15n, dfs: 63n, ids: 26n });
    expect(standard.storage).toEqual({ bfs: 8n, dfs: 11n, ids: 7n });
    expect(standard.idsLayers.map(layer => [layer.depth, layer.repetitions, layer.contribution])).toEqual([
      [0, 4, 4n], [1, 3, 6n], [2, 2, 8n], [3, 1, 8n],
    ]);

    const frontier = computeSearchComplexity({
      b: 2, d: 3, m: 5, costStep: 2, generatedPerSecond: 10,
      timeLimit: 3, memoryCapacity: 15, model: "frontier",
    });
    expect(frontier.generated).toEqual({ bfs: 29n, dfs: 63n, ids: 26n });
    expect(frontier.storage).toEqual({ bfs: 15n, dfs: 6n, ids: 4n });
    expect(frontier.optimalCost).toBe(6n);
    expect(frontier.memoryFits).toEqual({ bfs: true, dfs: true, ids: true });

    const noExtraLayer = computeSearchComplexity({
      b: 2, d: 3, m: 3, costStep: 1, generatedPerSecond: 1,
      timeLimit: 1, memoryCapacity: 8, model: "frontier",
    });
    expect(noExtraLayer.generated.bfs).toBe(15n);
    expect(noExtraLayer.storage.bfs).toBe(8n);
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
        expect(closedIds(BigInt(b), BigInt(d))).toBe(layered);
        const model = computeSearchComplexity({
          b, d, m: d + 2, costStep: 1, generatedPerSecond: 1,
          timeLimit: 1, memoryCapacity: 1, model: "frontier",
        });
        expect(model.generated.ids).toBe(layered);
        const level = BigInt(b) ** BigInt(d);
        expect(model.generated.bfs).toBe(geometricNodes(b, d) + (level - 1n) * BigInt(b));
        expect(model.storage.bfs).toBe(level + (level - 1n) * BigInt(b - 1));
      }
    }
  });

  test("handles b=1, d=0, m=d and rejects inconsistent resource inputs", () => {
    const chain = computeSearchComplexity({
      b: 1, d: 3, m: 5, costStep: 1, generatedPerSecond: 1,
      timeLimit: 10, memoryCapacity: 1, model: "frontier",
    });
    expect(chain.generated).toEqual({ bfs: 4n, dfs: 6n, ids: 10n });
    expect(chain.storage).toEqual({ bfs: 1n, dfs: 1n, ids: 1n });
    expect(chain.idsLayers.map(layer => layer.contribution)).toEqual([4n, 3n, 2n, 1n]);

    const rootOnly = computeSearchComplexity({
      b: 2, d: 0, m: 0, costStep: 1, generatedPerSecond: 1,
      timeLimit: 1, memoryCapacity: 1, model: "frontier",
    });
    expect(rootOnly.generated).toEqual({ bfs: 1n, dfs: 1n, ids: 1n });
    expect(rootOnly.storage).toEqual({ bfs: 1n, dfs: 1n, ids: 1n });

    for (let b = 2; b <= 5; b += 1) {
      for (let d = 0; d <= 5; d += 1) {
        const boundary = computeSearchComplexity({
          b, d, m: d, costStep: 1, generatedPerSecond: 1,
          timeLimit: 1, memoryCapacity: 1, model: "frontier",
        });
        expect(boundary.generated.bfs).toBe(geometricNodes(b, d));
        expect(boundary.storage.bfs).toBe(BigInt(b) ** BigInt(d));
      }
    }

    const exactBudget = computeSearchComplexity({
      b: 2, d: 1, m: 1, costStep: 1, generatedPerSecond: 2,
      timeLimit: 2, memoryCapacity: 2, model: "frontier",
    });
    expect(exactBudget.seconds).toEqual({ bfs: 2n, dfs: 2n, ids: 2n });
    expect(exactBudget.timeFits).toEqual({ bfs: true, dfs: true, ids: true });
    expect(exactBudget.memoryFits).toEqual({ bfs: true, dfs: true, ids: true });

    const shortBudget = computeSearchComplexity({
      b: 2, d: 1, m: 1, costStep: 1, generatedPerSecond: 2,
      timeLimit: 1, memoryCapacity: 1, model: "frontier",
    });
    expect(shortBudget.timeFits).toEqual({ bfs: false, dfs: false, ids: false });
    expect(shortBudget.memoryFits).toEqual({ bfs: false, dfs: false, ids: false });

    expect(() => computeSearchComplexity({
      b: 2, d: 4, m: 3, costStep: 1, generatedPerSecond: 1,
      timeLimit: 1, memoryCapacity: 100, model: "standard",
    })).toThrow("m must be at least d");
    expect(() => computeSearchComplexity({
      b: 2, d: 3, m: 3, costStep: 1, generatedPerSecond: 0,
      timeLimit: 1, memoryCapacity: 100, model: "standard",
    })).toThrow("generatedPerSecond");
    expect(() => computeSearchComplexity({
      b: 2, d: 3, m: 3, costStep: 1, generatedPerSecond: 1,
      timeLimit: 1.5, memoryCapacity: 100, model: "standard",
    })).toThrow("timeLimit");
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
    expect(root.querySelectorAll(".study-controls")).toHaveLength(1);
    expect(root.textContent).toContain("静态计算仍保留");
    const snapshot = () => root.querySelector(".study-search-snapshot")!.textContent!;
    const output = () => root.querySelector("output")!.textContent!;
    expect(snapshot()).toContain("Frontier（队首→队尾）：S（S）");
    expect(output()).toContain("生成 1 个树节点");
    expect(output()).toContain("扩展 0 个非目标节点");
    const edges = [...root.querySelectorAll<SVGLineElement>(".study-search-edge")];
    expect(edges).toHaveLength(8);
    expect(edges.every(edge => edge.getAttribute("marker-end")?.includes("study-search-arrowhead"))).toBe(true);
    expect(root.querySelectorAll(".study-search-arrowhead")).toHaveLength(1);
    expect(edges.some(edge =>
      edge.getAttribute("x1") === "360"
      && edge.getAttribute("y1") === "235"
      && edge.getAttribute("x2") === "120"
      && edge.getAttribute("y2") === "195"
    )).toBe(true);
    const buttons = [...root.querySelectorAll<HTMLButtonElement>("button")];
    expect(buttons.map(button => button.textContent)).toEqual(["上一步", "下一步", "重置"]);
    expect(buttons[0]!.disabled).toBe(true);
    buttons[1]!.click();
    expect(root.querySelector("output")!.textContent).toContain("取出并扩展 · 当前 S");
    buttons[0]!.click();
    expect(root.querySelector("output")!.textContent).toContain("初始化");

    const strategy = root.querySelector("select")!;
    strategy.value = "DFS · Tree Search";
    strategy.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
    expect(snapshot()).toContain("Frontier（栈底→栈顶，从右端取出）：S（S）");
    for (let i = 0; i < 100 && !buttons[1]!.disabled; i += 1) buttons[1]!.click();
    expect(root.textContent).toContain("最终路径：S → A → C → G");
    expect(root.querySelector(".study-search-filtered")).toBeNull();

    strategy.value = "BFS · Graph Search";
    strategy.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
    expect(snapshot()).toContain("Discovered：S");
    for (let i = 0; i < 100 && !root.querySelector(".study-search-filtered"); i += 1) buttons[1]!.click();
    expect(root.querySelector(".study-search-filtered")!.textContent).toContain("累计重复过滤（截至当前步骤）");

    buttons[2]!.click();
    expect(strategy.selectedIndex).toBe(0);
    expect(root.querySelector("output")!.textContent).toContain("初始化");
    expect(snapshot()).toContain("Frontier（队首→队尾）：S（S）");
    expect(root.querySelectorAll("svg rect")).toHaveLength(6);
  });

  test("updates exact complexity rows, reports resource fit and refreshes IDS layers", () => {
    const { root, input } = widget("search-complexity");
    const [b, d, m] = root.querySelectorAll<HTMLInputElement>('input[type="range"]');
    expect(root.querySelector("tbody")!.textContent).toContain("DFS");
    expect([...root.querySelectorAll("tbody")[1]!.querySelectorAll("tr")[0]!.querySelectorAll("td")]
      .map(cell => cell.textContent)).toEqual(["4", "1", "4"]);
    input(d!, "5");
    input(m!, "4");
    expect(root.querySelector("output")!.textContent).toContain("m must be at least d");

    input(d!, "0");
    input(m!, "0");
    input(b!, "1");
    expect(root.querySelectorAll("tbody")[0]!.textContent).toContain("1 秒 · 满足时间");
    expect(root.querySelectorAll("tbody")[1]!.textContent).toContain("1");
    const model = root.querySelectorAll("select")[0]!;
    input(model, "Frontier-only 紧上界");
    expect(root.querySelector(".study-returns")!.textContent).toContain("最后一个节点为目标");
    root.querySelectorAll<HTMLButtonElement>("button")[0]!.click();
    expect([b!.value, d!.value, m!.value]).toEqual(["2", "3", "5"]);
  });
});
