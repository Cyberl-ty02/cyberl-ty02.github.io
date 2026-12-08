export type SearchGraphState = "S" | "A" | "B" | "C" | "D" | "G";

export const searchGraph: Readonly<Record<SearchGraphState, readonly SearchGraphState[]>> = {
  S: ["A", "B"],
  A: ["C", "D"],
  B: ["D", "G"],
  C: ["G"],
  D: ["C"],
  G: [],
};

export const searchStart: SearchGraphState = "S";
export const searchGoal: SearchGraphState = "G";
export const searchStateLayout = [
  { state: "S", x: 240, y: 45 },
  { state: "A", x: 120, y: 125 },
  { state: "B", x: 360, y: 125 },
  { state: "C", x: 120, y: 215 },
  { state: "D", x: 360, y: 215 },
  { state: "G", x: 240, y: 295 },
] as const;

export type SearchStrategy = "bfs-tree" | "dfs-tree" | "ids-tree" | "bfs-graph";
export const searchStrategies = [
  { id: "bfs-tree", label: "BFS · Tree Search" },
  { id: "dfs-tree", label: "DFS · Tree Search" },
  { id: "ids-tree", label: "IDS · 逐层加深" },
  { id: "bfs-graph", label: "BFS · Graph Search" },
] as const satisfies readonly { id: SearchStrategy; label: string }[];

type SearchTreeEntry = {
  state: SearchGraphState;
  path: readonly SearchGraphState[];
  depth: number;
};

export type SearchFilter = {
  state: SearchGraphState;
  path: readonly SearchGraphState[];
  reason: string;
};

export type SearchTraceFrame = {
  turn: number;
  action: "初始化" | "开始深度限制" | "取出并扩展" | "达到深度限制" | "取出目标" | "结束";
  selected: SearchTreeEntry | null;
  frontier: readonly SearchTreeEntry[];
  discovered: readonly SearchGraphState[] | null;
  visitedPaths: readonly string[];
  filtered: readonly SearchFilter[];
  generated: number;
  expanded: number;
  depthLimit: number | null;
  round: number | null;
  roundGenerated: number;
  foundPath: readonly SearchGraphState[] | null;
  note: string;
};

const pathId = (path: readonly SearchGraphState[]) => path.join(" > ");
const copyEntry = (entry: SearchTreeEntry): SearchTreeEntry => ({ ...entry, path: [...entry.path] });

function children(entry: SearchTreeEntry): SearchTreeEntry[] {
  return searchGraph[entry.state].map(state => ({
    state,
    path: [...entry.path, state],
    depth: entry.depth + 1,
  }));
}

function baseFrame(
  turn: number,
  action: SearchTraceFrame["action"],
  note: string,
): SearchTraceFrame {
  return {
    turn,
    action,
    selected: null,
    frontier: [],
    discovered: null,
    visitedPaths: [],
    filtered: [],
    generated: 1,
    expanded: 0,
    depthLimit: null,
    round: null,
    roundGenerated: 1,
    foundPath: null,
    note,
  };
}

function treeTrace(strategy: "bfs-tree" | "dfs-tree") {
  const root: SearchTreeEntry = { state: searchStart, path: [searchStart], depth: 0 };
  const frontier = [root];
  const visitedPaths: string[] = [];
  let generated = 1;
  let expanded = 0;
  const initial = baseFrame(0, "初始化", strategy === "bfs-tree"
    ? "使用 FIFO 队列；相邻状态按字母顺序加入队尾。"
    : "使用 LIFO 栈；相邻状态逆序压栈，使字母靠前者先被取出。");
  Object.assign(initial, {
    frontier: frontier.map(copyEntry),
    generated,
    expanded,
  });
  const frames = [initial];

  while (frontier.length > 0 && frames.length < 100) {
    const selected = strategy === "bfs-tree" ? frontier.shift()! : frontier.pop()!;
    visitedPaths.push(pathId(selected.path));
    if (selected.state === searchGoal) {
      const frame = baseFrame(frames.length, "取出目标", "取出节点后检测目标；目标节点不再扩展。");
      Object.assign(frame, {
        selected: copyEntry(selected),
        frontier: frontier.map(copyEntry),
        visitedPaths: [...visitedPaths],
        generated,
        expanded,
        foundPath: [...selected.path],
      });
      frames.push(frame);
      break;
    }

    expanded += 1;
    const next = children(selected);
    generated += next.length;
    if (strategy === "bfs-tree") frontier.push(...next);
    else frontier.push(...next.reverse());
    const frame = baseFrame(frames.length, "取出并扩展", `生成 ${next.length} 个后继；Tree Search 不按全局状态去重。`);
    Object.assign(frame, {
      selected: copyEntry(selected),
      frontier: frontier.map(copyEntry),
      visitedPaths: [...visitedPaths],
      generated,
      expanded,
    });
    frames.push(frame);
  }
  return frames;
}

function graphBfsTrace() {
  const root: SearchTreeEntry = { state: searchStart, path: [searchStart], depth: 0 };
  const frontier = [root];
  const discovered = new Map<SearchGraphState, string>([[searchStart, pathId(root.path)]]);
  const visitedPaths: string[] = [];
  const filtered: SearchFilter[] = [];
  let generated = 1;
  let expanded = 0;
  const initial = baseFrame(0, "初始化", "Graph Search 把起点加入 Frontier 与 Discovered Set。");
  initial.frontier = frontier.map(copyEntry);
  initial.discovered = [...discovered.keys()];
  initial.generated = generated;
  initial.expanded = expanded;
  const frames = [initial];

  while (frontier.length > 0 && frames.length < 100) {
    const selected = frontier.shift()!;
    visitedPaths.push(pathId(selected.path));
    if (selected.state === searchGoal) {
      const frame = baseFrame(frames.length, "取出目标", "目标在出队后检测；此前已过滤重复状态。");
      Object.assign(frame, {
        selected: copyEntry(selected),
        frontier: frontier.map(copyEntry),
        discovered: [...discovered.keys()],
        visitedPaths: [...visitedPaths],
        filtered: filtered.map(item => ({ ...item, path: [...item.path] })),
        generated,
        expanded,
        foundPath: [...selected.path],
      });
      frames.push(frame);
      break;
    }

    expanded += 1;
    let added = 0;
    for (const child of children(selected)) {
      generated += 1;
      const firstPath = discovered.get(child.state);
      if (firstPath !== undefined) {
        filtered.push({
          state: child.state,
          path: child.path,
          reason: `状态 ${child.state} 已在 Discovered Set 中，首次到达路径为 ${firstPath}`,
        });
        continue;
      }
      discovered.set(child.state, pathId(child.path));
      frontier.push(child);
      added += 1;
    }
    const frame = baseFrame(
      frames.length,
      "取出并扩展",
      `加入 ${added} 个新状态；过滤 ${searchGraph[selected.state].length - added} 个重复状态。`,
    );
    Object.assign(frame, {
      selected: copyEntry(selected),
      frontier: frontier.map(copyEntry),
      discovered: [...discovered.keys()],
      visitedPaths: [...visitedPaths],
      filtered: filtered.map(item => ({ ...item, path: [...item.path] })),
      generated,
      expanded,
    });
    frames.push(frame);
  }
  return frames;
}

function idsTrace() {
  const root: SearchTreeEntry = { state: searchStart, path: [searchStart], depth: 0 };
  const visitedPaths: string[] = [];
  const frames: SearchTraceFrame[] = [];
  let generated = 0;
  let expanded = 0;

  for (let limit = 0; limit < 100; limit += 1) {
    let frontier = [root];
    let roundGenerated = 1;
    generated += 1;
    const start = baseFrame(frames.length, "开始深度限制", `开始第 ${limit} 轮；最大深度限制为 ${limit}。`);
    Object.assign(start, {
      frontier: frontier.map(copyEntry),
      visitedPaths: [...visitedPaths],
      generated,
      expanded,
      depthLimit: limit,
      round: limit,
      roundGenerated,
    });
    frames.push(start);

    while (frontier.length > 0) {
      const selected = frontier.pop()!;
      visitedPaths.push(pathId(selected.path));
      if (selected.state === searchGoal) {
        const frame = baseFrame(frames.length, "取出目标", "深度限制内取出目标并停止。");
        Object.assign(frame, {
          selected: copyEntry(selected),
          frontier: frontier.map(copyEntry),
          visitedPaths: [...visitedPaths],
          generated,
          expanded,
          depthLimit: limit,
          round: limit,
          roundGenerated,
          foundPath: [...selected.path],
        });
        frames.push(frame);
        return frames;
      }
      if (selected.depth >= limit) {
        const frame = baseFrame(frames.length, "达到深度限制", "节点被取出并检查目标，但达到深度限制，不再扩展。");
        Object.assign(frame, {
          selected: copyEntry(selected),
          frontier: frontier.map(copyEntry),
          visitedPaths: [...visitedPaths],
          generated,
          expanded,
          depthLimit: limit,
          round: limit,
          roundGenerated,
        });
        frames.push(frame);
        continue;
      }

      expanded += 1;
      const next = children(selected);
      generated += next.length;
      roundGenerated += next.length;
      frontier.push(...next.reverse());
      const frame = baseFrame(frames.length, "取出并扩展", `生成 ${next.length} 个后继；本轮累计生成 ${roundGenerated} 个树节点。`);
      Object.assign(frame, {
        selected: copyEntry(selected),
        frontier: frontier.map(copyEntry),
        visitedPaths: [...visitedPaths],
        generated,
        expanded,
        depthLimit: limit,
        round: limit,
        roundGenerated,
      });
      frames.push(frame);
    }
  }
  throw new Error("IDS trace exceeded its bounded example.");
}

export function searchTrace(strategy: SearchStrategy): SearchTraceFrame[] {
  if (strategy === "bfs-tree" || strategy === "dfs-tree") return treeTrace(strategy);
  if (strategy === "bfs-graph") return graphBfsTrace();
  return idsTrace();
}

export type ComplexityModel = "standard" | "frontier";
export type SearchComplexityInput = {
  b: number;
  d: number;
  m: number;
  costStep: number;
  generatedPerSecond: number;
  timeLimit: number;
  memoryCapacity: number;
  model: ComplexityModel;
};

export type IdsLayer = {
  depth: number;
  repetitions: number;
  nodes: bigint;
  contribution: bigint;
};

function integer(value: number, label: string, minimum: number) {
  if (!Number.isSafeInteger(value) || value < minimum) throw new RangeError(`${label} must be a safe integer >= ${minimum}.`);
  return BigInt(value);
}

export function geometricNodes(b: number, maxDepth: number) {
  const base = integer(b, "b", 1);
  const depth = integer(maxDepth, "maxDepth", 0);
  let sum = 0n;
  let power = 1n;
  for (let i = 0; i <= Number(depth); i += 1) {
    sum += power;
    power *= base;
  }
  return sum;
}

export function computeSearchComplexity(input: SearchComplexityInput) {
  const bValue = input.b;
  const dValue = input.d;
  const mValue = input.m;
  const b = integer(bValue, "b", 1);
  const d = integer(dValue, "d", 0);
  const m = integer(mValue, "m", 0);
  if (d > m) throw new RangeError("m must be at least d.");
  const cost = integer(input.costStep, "costStep", 1);
  if (!Number.isSafeInteger(input.generatedPerSecond) || input.generatedPerSecond <= 0) {
    throw new RangeError("generatedPerSecond must be a positive integer.");
  }
  const timeLimit = integer(input.timeLimit, "timeLimit", 1);
  const capacity = integer(input.memoryCapacity, "memoryCapacity", 1);

  const bfsStandard = geometricNodes(bValue, dValue);
  const dfsGenerated = geometricNodes(bValue, mValue);
  const idsLayers: IdsLayer[] = [];
  let idsGenerated = 0n;
  let power = 1n;
  for (let depth = 0; depth <= dValue; depth += 1) {
    const repetitions = dValue - depth + 1;
    const contribution = BigInt(repetitions) * power;
    idsLayers.push({ depth, repetitions, nodes: power, contribution });
    idsGenerated += contribution;
    power *= b;
  }

  const levelD = b ** d;
  const bfsFrontierGenerated = bfsStandard + (m > d ? (levelD - 1n) * b : 0n);
  const bfsStandardStorage = levelD;
  const dfsStandardStorage = b * m + 1n;
  const idsStandardStorage = b * d + 1n;
  const bfsFrontierStorage = levelD + (m > d ? (levelD - 1n) * (b - 1n) : 0n);
  const dfsFrontierStorage = 1n + (b - 1n) * m;
  const idsFrontierStorage = 1n + (b - 1n) * d;

  const generated = {
    bfs: input.model === "frontier" ? bfsFrontierGenerated : bfsStandard,
    dfs: dfsGenerated,
    ids: idsGenerated,
  };
  const storage = input.model === "frontier"
    ? { bfs: bfsFrontierStorage, dfs: dfsFrontierStorage, ids: idsFrontierStorage }
    : { bfs: bfsStandardStorage, dfs: dfsStandardStorage, ids: idsStandardStorage };
  const seconds = {
    bfs: (generated.bfs + BigInt(input.generatedPerSecond) - 1n) / BigInt(input.generatedPerSecond),
    dfs: (generated.dfs + BigInt(input.generatedPerSecond) - 1n) / BigInt(input.generatedPerSecond),
    ids: (generated.ids + BigInt(input.generatedPerSecond) - 1n) / BigInt(input.generatedPerSecond),
  };
  return {
    generated,
    storage,
    seconds,
    idsLayers,
    optimalCost: cost * d,
    timeFits: {
      bfs: seconds.bfs <= timeLimit,
      dfs: seconds.dfs <= timeLimit,
      ids: seconds.ids <= timeLimit,
    },
    memoryFits: {
      bfs: storage.bfs <= capacity,
      dfs: storage.dfs <= capacity,
      ids: storage.ids <= capacity,
    },
    bfsFrontierGenerated,
  };
}
