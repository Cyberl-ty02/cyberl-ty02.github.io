export function bayes(prior: number, sensitivity: number, falsePositive: number) {
  const trueAlert = prior * sensitivity;
  const falseAlert = (1 - prior) * falsePositive;
  const evidence = trueAlert + falseAlert;
  return { trueAlert, falseAlert, evidence, posterior: evidence ? trueAlert / evidence : null };
}

export type LogicTruthRow = {
  p: boolean;
  q: boolean;
  notP: boolean;
  notQ: boolean;
  conjunction: boolean;
  disjunction: boolean;
  xor: boolean;
  implication: boolean;
  biconditional: boolean;
};

export function logicTruthRow(p: boolean, q: boolean): LogicTruthRow {
  return {
    p,
    q,
    notP: !p,
    notQ: !q,
    conjunction: p && q,
    disjunction: p || q,
    xor: p !== q,
    implication: !p || q,
    biconditional: p === q,
  };
}

export const logicTruthRows: readonly LogicTruthRow[] = [
  logicTruthRow(false, false),
  logicTruthRow(false, true),
  logicTruthRow(true, false),
  logicTruthRow(true, true),
];

export function impurity(p: number) {
  const term = (q: number) => q === 0 ? 0 : -q * Math.log2(q);
  return { entropy: term(p) + term(1 - p), gini: 2 * p * (1 - p) };
}

// Coordinates are in tenths so distance ties are exact for every slider position.
export const trainingPoints = [
  { id: "A1", x: 10, y: 0, label: "A" },
  { id: "B1", x: 0, y: 13, label: "B" },
  { id: "A2", x: -14, y: 0, label: "A" },
  { id: "B3", x: 0, y: 18, label: "B" },
  { id: "B2", x: 18, y: 2, label: "B" },
  { id: "A3", x: -23, y: 4, label: "A" },
  { id: "B4", x: 24, y: -3, label: "B" },
  { id: "A4", x: 0, y: -26, label: "A" },
] as const;

export function classifyNeighbours(x: number, y: number, k: number, weighted: boolean) {
  const sorted = trainingPoints
    .map(point => ({ ...point, squaredDistance: (point.x - x) ** 2 + (point.y - y) ** 2 }))
    .sort((a, b) => a.squaredDistance - b.squaredDistance || (a.id < b.id ? -1 : 1));
  const neighbours = sorted.slice(0, k);
  const furthest = neighbours.at(-1)?.squaredDistance ?? 0;
  const zeroOnly = weighted && neighbours[0]?.squaredDistance === 0;
  const scores = { A: 0, B: 0 };
  for (const { label, squaredDistance } of neighbours) {
    if (zeroOnly && squaredDistance !== 0) continue;
    scores[label] += weighted && !zeroOnly ? 10 / Math.sqrt(squaredDistance) : 1;
  }
  const tie = Math.abs(scores.A - scores.B) < 1e-10;
  return {
    neighbours, scores, tie, zeroOnly,
    radius: Math.sqrt(furthest) / 10,
    distanceTie: sorted[k]?.squaredDistance === furthest,
    prediction: tie || scores.A > scores.B ? "A" : "B",
  };
}

export function forwardPass(x1: number, x2: number, threshold: number, relu: boolean) {
  const z1 = 1.2 * x1 - 0.5 * x2 - 0.2;
  const z2 = -0.4 * x1 + x2 - 0.3;
  const h1 = relu ? Math.max(0, z1) : z1;
  const h2 = relu ? Math.max(0, z2) : z2;
  const z = 0.8 * h1 + 1.1 * h2 - 0.25;
  const sigmoid = 1 / (1 + Math.exp(-z));
  return { z1, z2, h1, h2, z, sigmoid, label: Number(sigmoid >= threshold) };
}

type GameNode = { id: string; role: "MAX" | "MIN"; children: readonly GameNode[] }
  | { id: string; value: number };
const leaf = (value: number): GameNode => ({ id: String(value), value });
const L: GameNode = { id: "L", role: "MIN", children: [leaf(6), leaf(7)] };
const R: GameNode = { id: "R", role: "MIN", children: [
  leaf(8), { id: "X", role: "MAX", children: [leaf(9), leaf(12)] },
] };
const M: GameNode = { id: "M", role: "MIN", children: [leaf(4), leaf(3)] };

export const gameLayout = [
  { id: "Z", name: "Z MAX", x: 330, y: 42, children: ["L", "R", "M"] },
  { id: "L", name: "L MIN", x: 125, y: 109, children: ["6", "7"] },
  { id: "R", name: "R MIN", x: 329, y: 109, children: ["8", "X"] },
  { id: "M", name: "M MIN", x: 549, y: 109, children: ["4", "3"] },
  { id: "6", x: 62, y: 185 }, { id: "7", x: 176, y: 185 },
  { id: "8", x: 263, y: 185 },
  { id: "X", name: "X MAX", x: 380, y: 185, children: ["9", "12"] },
  { id: "4", x: 491, y: 185 }, { id: "3", x: 603, y: 185 },
  { id: "9", x: 319, y: 256 }, { id: "12", x: 437, y: 256 },
];

type Bound = "精确值" | "下界" | "上界";
type Result = { value: number; bound: Bound };
type Window = readonly [number, number];
export type SearchFrame = {
  node: string;
  action: "开始" | "进入" | "评估叶" | "更新" | "剪枝" | "返回";
  incoming: Window;
  window: Window;
  value: number | null;
  leaves: string[];
  pruned: string[];
  results: Record<string, Result>;
};

export function alphaBetaTrace(rightFirst = false): SearchFrame[] {
  const fullWindow: Window = [-Infinity, Infinity];
  const leaves: string[] = [];
  const pruned: string[] = [];
  const results: Record<string, Result> = {};
  const frames: SearchFrame[] = [];
  function record(node: string, action: SearchFrame["action"], incoming: Window, window: Window, value: number | null) {
    frames.push({ node, action, incoming, window, value, leaves: [...leaves], pruned: [...pruned], results: { ...results } });
  }
  function skip(node: GameNode) {
    pruned.push(node.id);
    if ("children" in node) node.children.forEach(skip);
  }
  function search(node: GameNode, alpha: number, beta: number): number {
    const incoming: Window = [alpha, beta];
    if ("value" in node) {
      leaves.push(node.id);
      record(node.id, "评估叶", incoming, incoming, node.value);
      return node.value;
    }
    record(node.id, "进入", incoming, incoming, null);
    const maximises = node.role === "MAX";
    let v = maximises ? -Infinity : Infinity;
    for (const [index, child] of node.children.entries()) {
      const childValue = search(child, alpha, beta);
      v = maximises ? Math.max(v, childValue) : Math.min(v, childValue);
      if (maximises) alpha = Math.max(alpha, v);
      else beta = Math.min(beta, v);
      record(node.id, "更新", incoming, [alpha, beta], v);
      if (alpha >= beta && index + 1 < node.children.length) {
        node.children.slice(index + 1).forEach(skip);
        record(node.id, "剪枝", incoming, [alpha, beta], v);
        break;
      }
    }
    const bound = v <= incoming[0] ? "上界" : v >= incoming[1] ? "下界" : "精确值";
    results[node.id] = { value: v, bound };
    record(node.id, "返回", incoming, [alpha, beta], v);
    return v;
  }
  record("Z", "开始", fullWindow, fullWindow, null);
  search({ id: "Z", role: "MAX", children: rightFirst ? [R, L, M] : [L, R, M] }, ...fullWindow);
  return frames;
}
