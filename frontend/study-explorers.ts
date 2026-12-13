import { negotiationUtilities, offerVertices, rationalOffers, targetNegotiation, type Offer } from "./negotiation-study-models.ts";
import {
  alphaBetaTrace, bayes, classifyNeighbours, forwardPass, gameLayout, impurity, logicTruthRow, logicTruthRows, trainingPoints,
} from "./study-models.ts";
import { auctionBids, auctionMatrix, auctionUtilities, auctionValues, sequentialAuction, sequentialOptima, sequentialValue, votingOutcome, votingProfiles, votingRules } from "./ia-study-models.ts";
import {
  computeSearchComplexity, searchGraph, searchStateLayout, searchStrategies, searchTrace,
} from "./search-study-models.ts";

function html<K extends keyof HTMLElementTagNameMap>(parent: HTMLElement, tag: K, content = "") {
  const node = parent.ownerDocument.createElement(tag);
  node.textContent = content;
  parent.append(node);
  return node;
}

function svg<K extends keyof SVGElementTagNameMap>(
  doc: Document, tag: K, attrs: Record<string, string | number>, content = "",
) {
  const node = doc.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  node.textContent = content;
  return node;
}

function plot(panel: HTMLElement, viewBox: string, label: string) {
  const doc = panel.ownerDocument;
  const chart = svg(doc, "svg", { viewBox, role: "img", "aria-label": label, class: "study-plot" });
  panel.append(chart);
  return { doc, chart };
}

function slider(parent: HTMLElement, title: string, min: number, max: number, step: number, initial: number) {
  const label = html(parent, "label");
  const caption = html(label, "span");
  const input = html(label, "input");
  input.type = "range";
  input.min = String(min);
  input.max = String(max);
  input.step = String(step);
  input.value = String(initial);
  input.setAttribute("aria-label", title);
  const read = () => {
    const value = Math.min(max, Math.max(min, Number(input.value)));
    caption.textContent = title + " " + value;
    return value;
  };
  return { read, reset: () => { input.value = String(initial); } };
}

function select(parent: HTMLElement, title: string, labels: readonly string[]) {
  const label = html(parent, "label", title);
  const control = html(label, "select");
  labels.forEach(text => html(control, "option", text));
  return control;
}

function button(parent: HTMLElement, label: string, action: () => void) {
  const control = html(parent, "button", label);
  control.type = "button";
  control.addEventListener("click", action);
  return control;
}

function controls(panel: HTMLElement) {
  const row = html(panel, "div");
  row.className = "study-fields";
  return row;
}

function status(panel: HTMLElement) {
  const out = html(panel, "output");
  out.className = "study-output";
  return out;
}

function bind(row: HTMLElement, update: () => void) {
  row.addEventListener("input", update);
  update();
}

const pct = (p: number) => (100 * p).toFixed(2) + "%";
const number = (n: number) => (Math.abs(n) < 1e-10 ? 0 : n).toFixed(4);
const bound = (n: number) => n === Infinity ? "+∞" : n === -Infinity ? "−∞" : String(n);

function showBayes(panel: HTMLElement) {
  const row = controls(panel);
  const prior = slider(row, "先验（%）", 0, 100, 1, 3);
  const sensitivity = slider(row, "灵敏度（%）", 0, 100, 1, 90);
  const fp = slider(row, "误报率（%）", 0, 100, 1, 6);
  const { doc, chart } = plot(panel, "0 0 620 87", "警报中的真警报和误报比例");
  const trueBar = svg(doc, "rect", { x: 20, y: 20, height: 31, class: "study-green" });
  const falseBar = svg(doc, "rect", { y: 20, height: 31, class: "study-orange" });
  chart.append(trueBar, falseBar,
    svg(doc, "rect", { x: 20, y: 20, width: 580, height: 31, class: "study-frame" }),
    svg(doc, "text", { x: 20, y: 72 }, "左段：真警报 · 右段：误报"));
  const out = status(panel);
  const update = () => {
    const d = bayes(prior.read() / 100, sensitivity.read() / 100, fp.read() / 100);
    const green = d.posterior === null ? 0 : 580 * d.posterior;
    trueBar.setAttribute("width", String(green));
    falseBar.setAttribute("x", String(20 + green));
    falseBar.setAttribute("width", String(d.posterior === null ? 0 : 580 - green));
    const detail = d.posterior === null ? "没有警报，后验未定义" : "正警报后验 " + pct(d.posterior);
    chart.setAttribute("aria-label", detail);
    out.textContent = "真警报联合概率 " + pct(d.trueAlert) + " · 误报联合概率 " + pct(d.falseAlert)
      + " · 总警报 " + pct(d.evidence) + " · " + detail;
  };
  button(row, "重置", () => { prior.reset(); sensitivity.reset(); fp.reset(); update(); });
  bind(row, update);
}

function showEntropy(panel: HTMLElement) {
  const row = controls(panel);
  const p = slider(row, "正例比例（%）", 0, 100, 1, 50);
  const { doc, chart } = plot(panel, "0 0 620 244", "同一纵轴上的熵与 Gini 曲线");
  const x = (p: number) => 42 + 548 * p;
  const y = (v: number) => 180 - 152 * v;
  for (const tick of [0, 0.5, 1]) {
    chart.append(svg(doc, "line", { x1: x(0), x2: x(1), y1: y(tick), y2: y(tick), class: "study-grid" }),
      svg(doc, "text", { x: 7, y: y(tick) + 5 }, String(tick)),
      svg(doc, "text", { x: x(tick), y: 205, "text-anchor": "middle" }, String(tick)));
  }
  for (const [key, name] of [["entropy", "study-curve"], ["gini", "study-curve alternate"]] as const) {
    const points = Array.from({ length: 101 }, (_, i) => {
      const p = i / 100;
      return x(p).toFixed(2) + "," + y(impurity(p)[key]).toFixed(2);
    });
    chart.append(svg(doc, "polyline", { points: points.join(" "), class: name }));
  }
  const marker = svg(doc, "line", { y1: y(0), y2: y(1), class: "study-grid cursor" });
  const dots = [svg(doc, "circle", { r: 6, class: "study-blue" }), svg(doc, "circle", { r: 6, class: "study-green" })];
  chart.append(marker, ...dots, svg(doc, "text", { x: 42, y: 231 }, "实线：熵 H · 虚线：Gini G"));
  const out = status(panel);
  const update = () => {
    const ratio = p.read() / 100;
    const { entropy, gini } = impurity(ratio);
    marker.setAttribute("x1", String(x(ratio)));
    marker.setAttribute("x2", String(x(ratio)));
    [entropy, gini].forEach((v, i) => {
      dots[i]?.setAttribute("cx", String(x(ratio)));
      dots[i]?.setAttribute("cy", String(y(v)));
    });
    out.textContent = "正例 " + pct(ratio) + " · 负例 " + pct(1 - ratio)
      + " · 熵 " + number(entropy) + " bit · Gini " + number(gini);
  };
  button(row, "重置", () => { p.reset(); update(); });
  bind(row, update);
}

function showKnn(panel: HTMLElement) {
  const row = controls(panel);
  const x1 = slider(row, "查询点 x", -2.6, 2.6, 0.1, 0);
  const x2 = slider(row, "查询点 y", -2.6, 2.6, 0.1, 0);
  const k = slider(row, "邻居数 k", 1, trainingPoints.length, 1, 5);
  const mode = select(row, "计票方式", ["等权投票", "逆距离加权"]);
  const { doc, chart } = plot(panel, "0 0 480 480", "原案例散点图，带环的点进入邻域");
  const px = (x: number) => 240 + 6.5 * x;
  const py = (y: number) => 240 - 6.5 * y;
  chart.append(svg(doc, "line", { x1: 30, x2: 450, y1: 240, y2: 240, class: "study-grid" }),
    svg(doc, "line", { x1: 240, x2: 240, y1: 30, y2: 450, class: "study-grid" }));
  const radius = svg(doc, "circle", { class: "study-radius" });
  chart.append(radius);
  const points = trainingPoints.map(point => {
    const x = px(point.x), y = py(point.y);
    const ring = svg(doc, "circle", { cx: x, cy: y, r: 12, class: "study-ring" });
    const dot = point.label === "A"
      ? svg(doc, "circle", { cx: x, cy: y, r: 6, class: "study-green" })
      : svg(doc, "rect", { x: x - 6, y: y - 6, width: 12, height: 12, class: "study-blue" });
    chart.append(ring, dot, svg(doc, "text", { x: x + 15, y: y + 4 }, point.id));
    return { id: point.id, ring };
  });
  const query = svg(doc, "path", { d: "M -7 -7 L 7 7 M -7 7 L 7 -7", class: "study-query" });
  chart.append(query, svg(doc, "text", { x: 18, y: 464 }, "A：圆点 · B：方点 · ×：查询点"));
  const out = status(panel);
  const update = () => {
    const x = Math.round(x1.read() * 10);
    const y = Math.round(x2.read() * 10);
    const d = classifyNeighbours(x, y, k.read(), mode.selectedIndex === 1);
    radius.setAttribute("cx", String(px(x)));
    radius.setAttribute("cy", String(py(y)));
    radius.setAttribute("r", String(d.radius * 65));
    query.setAttribute("transform", "translate(" + px(x) + "," + py(y) + ")");
    const ids = d.neighbours.map(p => p.id);
    points.forEach(p => p.ring.setAttribute("visibility", ids.includes(p.id) ? "visible" : "hidden"));
    out.textContent = "邻居 " + ids.join("、") + " · 半径 " + number(d.radius)
      + " · A " + number(d.scores.A) + " / B " + number(d.scores.B) + " · 判为 " + d.prediction
      + (d.tie ? "（类别并列，优先 A）" : "")
      + (d.distanceTie ? " · 邻域边界距离并列，按编号排序" : "")
      + (d.zeroOnly ? " · 加权时只计零距离点" : "");
  };
  button(row, "重置", () => { x1.reset(); x2.reset(); k.reset(); mode.selectedIndex = 0; update(); });
  bind(row, update);
}

function showMlp(panel: HTMLElement) {
  const row = controls(panel);
  const x1 = slider(row, "输入 x₁", -2, 2, 0.1, 1);
  const x2 = slider(row, "输入 x₂", -2, 2, 0.1, 0.5);
  const threshold = slider(row, "分类阈值", 0, 1, 0.01, 0.5);
  const activation = select(row, "隐藏层", ["ReLU", "恒等映射"]);
  const { doc, chart } = plot(panel, "0 0 620 205", "两个输入经两处隐藏单元到达输出");
  for (const left of [60, 145]) {
    for (const middle of [60, 145]) {
      chart.append(svg(doc, "line", { x1: 110, x2: 231, y1: left, y2: middle, class: "study-grid cursor" }));
    }
  }
  for (const y of [60, 145]) chart.append(svg(doc, "line", { x1: 396, x2: 470, y1: y, y2: 102, class: "study-grid cursor" }));
  const nodes = [[15, 60, 95], [15, 145, 95], [231, 60, 165], [231, 145, 165], [470, 102, 135]] as const;
  const labels = nodes.map(([x, y, width], i) => {
    const rect = svg(doc, "rect", { x, y: y - 20, width, height: 40, rx: 6, class: i === 4 ? "study-pale-green" : "study-pale-blue" });
    const label = svg(doc, "text", { x: x + width / 2, y: y + 5, "text-anchor": "middle" });
    chart.append(rect, label);
    return label;
  });
  chart.append(svg(doc, "text", { x: 313, y: 192, "text-anchor": "middle" }, "隐藏层：预激活 → 激活"));
  const out = status(panel);
  const update = () => {
    const a = x1.read(), b = x2.read();
    const relu = activation.selectedIndex === 0;
    const d = forwardPass(a, b, threshold.read(), relu);
    const values = ["x₁ " + a, "x₂ " + b, number(d.z1) + " → " + number(d.h1),
      number(d.z2) + " → " + number(d.h2), "z " + number(d.z)];
    labels.forEach((label, i) => { label.textContent = values[i] ?? ""; });
    out.textContent = "隐藏层 z₁ " + number(d.z1) + " → h₁ " + number(d.h1)
      + "，z₂ " + number(d.z2) + " → h₂ " + number(d.h2)
      + " · 输出预激活 " + number(d.z) + " · Sigmoid " + number(d.sigmoid)
      + " · 标签 " + d.label + (relu ? "" : " · 隐藏层去掉 ReLU 后，z 对输入仍为仿射映射，最终 Sigmoid 仍为非线性");
  };
  button(row, "重置", () => { x1.reset(); x2.reset(); threshold.reset(); activation.selectedIndex = 0; update(); });
  bind(row, update);
}

function showLogic(panel: HTMLElement) {
  const row = controls(panel);
  let p = false;
  let q = false;
  const switches = html(row, "fieldset");
  switches.className = "study-logic-switches";
  html(switches, "legend", "选择当前赋值");
  const pToggle = button(switches, "", () => { p = !p; update(); });
  const qToggle = button(switches, "", () => { q = !q; update(); });
  pToggle.className = "study-logic-toggle";
  qToggle.className = "study-logic-toggle";

  const basic = dataTable(panel, "基本联结词（输入行与上方真值表一致）", ["P", "Q", "¬P", "¬Q", "P∧Q", "P∨Q", "P⊕Q"]);
  const conditional = dataTable(panel, "条件联结词", ["P", "Q", "P⇒Q", "P⇔Q"]);
  basic.table.classList.add("study-logic-table");
  conditional.table.classList.add("study-logic-table");
  const bit = (value: boolean) => value ? "1" : "0";
  const addRows = (body: HTMLTableSectionElement, values: (row: typeof logicTruthRows[number]) => readonly boolean[]) =>
    logicTruthRows.map((truth, index) => {
      const tr = html(body, "tr");
      tr.dataset.logicRow = String(index);
      values(truth).forEach((value, column) => {
        if (column === 0) html(tr, "th", bit(value)).scope = "row";
        else html(tr, "td", bit(value));
      });
      return tr;
    });
  const basicRows = addRows(basic.body, truth => [
    truth.p, truth.q, truth.notP, truth.notQ, truth.conjunction, truth.disjunction, truth.xor,
  ]);
  const conditionalRows = addRows(conditional.body, truth => [
    truth.p, truth.q, truth.implication, truth.biconditional,
  ]);
  const out = status(panel);
  const detail = html(panel, "p");
  detail.className = "study-returns";

  function update() {
    const truth = logicTruthRow(p, q);
    pToggle.textContent = "P = " + (p ? "真" : "假");
    qToggle.textContent = "Q = " + (q ? "真" : "假");
    pToggle.setAttribute("aria-pressed", String(p));
    qToggle.setAttribute("aria-pressed", String(q));
    const selected = (p ? 2 : 0) + (q ? 1 : 0);
    for (const tableRows of [basicRows, conditionalRows]) {
      tableRows.forEach((tr, index) => {
        tr.classList.toggle("study-logic-selected", index === selected);
        tr.setAttribute("aria-current", String(index === selected));
      });
    }
    out.textContent = `P=${bit(truth.p)}，Q=${bit(truth.q)}：`
      + `¬P=${bit(truth.notP)}，¬Q=${bit(truth.notQ)}，`
      + `AND=${bit(truth.conjunction)}，OR=${bit(truth.disjunction)}，XOR=${bit(truth.xor)}，`
      + `Implication=${bit(truth.implication)}，Biconditional=${bit(truth.biconditional)}。`;
    detail.textContent = truth.implication
      ? truth.p
        ? "当前前件为真、后件为真，所以材料蕴含为真。"
        : "当前前件为假；材料蕴含不要求后件如何，因此该蕴含为真。"
      : "当前前件为真而后件为假，这是蕴含唯一为假的情形。";
  }

  button(row, "重置为 P=假、Q=假", () => { p = false; q = false; update(); });
  update();
}

function showAlphaBeta(panel: HTMLElement) {
  const row = controls(panel);
  const order = select(row, "根的访问顺序", ["L → R → M", "R → L → M"]);
  const { doc, chart } = plot(panel, "0 0 660 289", "Alpha–Beta 当前访问状态，未评估的叶子不显示数值");
  const out = status(panel);
  const saved = html(panel, "p");
  saved.className = "study-returns";
  const geometry = new Map(gameLayout.map(node => [node.id, node]));
  let index = 0;
  let frames = alphaBetaTrace();
  const previous = button(row, "上一步", () => { index = Math.max(0, index - 1); update(); });
  const next = button(row, "下一步", () => { index = Math.min(frames.length - 1, index + 1); update(); });
  button(row, "重置", () => { order.selectedIndex = 0; restart(); });
  function restart() {
    index = 0;
    frames = alphaBetaTrace(order.selectedIndex === 1);
    update();
  }
  function update() {
    const frame = frames[index];
    if (!frame) return;
    chart.replaceChildren();
    for (const node of gameLayout) {
      for (const id of node.children ?? []) {
        const target = geometry.get(id);
        if (!target) continue;
        chart.append(svg(doc, "line", {
          x1: node.x, y1: node.y, x2: target.x, y2: target.y,
          class: frame.pruned.includes(id) ? "study-pruned-edge" : "study-grid cursor",
        }));
      }
    }
    for (const node of gameLayout) {
      const pruned = frame.pruned.includes(node.id);
      const visited = frame.leaves.includes(node.id);
      const result = frame.results[node.id];
      const current = frame.node === node.id;
      const width = node.name ? 100 : 54;
      const style = pruned ? "study-pruned" : current ? "study-pale-blue current"
        : visited || result ? "study-pale-green" : "study-neutral";
      const label = node.name ?? (pruned ? "×" : visited ? node.id : "?");
      chart.append(svg(doc, "rect", { x: node.x - width / 2, y: node.y - 19, width, height: 38, rx: 6, class: style }),
        svg(doc, "text", { x: node.x, y: node.y + 5, "text-anchor": "middle" }, label));
    }
    previous.disabled = index === 0;
    next.disabled = index === frames.length - 1;
    const formatWindow = ([a, b]: readonly [number, number]) => "(" + bound(a) + ", " + bound(b) + ")";
    out.textContent = index + " / " + (frames.length - 1) + " · " + frame.action + " " + frame.node
      + " · 入口窗口 " + formatWindow(frame.incoming) + " · 当前窗口 " + formatWindow(frame.window)
      + (frame.value === null ? "" : " · 当前值 " + bound(frame.value))
      + " · 已评估叶 " + (frame.leaves.join("、") || "无") + "（" + frame.leaves.length + " 次）"
      + " · × 表示已剪枝，? 表示尚未评估";
    saved.textContent = "已返回的内部节点：" + (Object.entries(frame.results)
      .map(([id, d]) => id + " = " + d.value + "（" + d.bound + "）").join("、") || "无")
      + (index === frames.length - 1 ? "。根选择 R。" : "");
  }
  order.addEventListener("change", restart);
  update();
}

function showSearchStepper(panel: HTMLElement) {
  const row = controls(panel);
  const strategy = select(row, "搜索方式", searchStrategies.map(item => item.label));
  const { doc, chart } = plot(panel, "0 0 480 340", "原创状态图，高亮当前节点、Frontier 与已取出状态");
  const positions = new Map(searchStateLayout.map(node => [node.state, node]));
  const arrowId = "study-search-arrowhead";
  const defs = svg(doc, "defs", {});
  const marker = svg(doc, "marker", {
    id: arrowId,
    viewBox: "0 0 8 8",
    refX: 7,
    refY: 4,
    markerWidth: 8,
    markerHeight: 8,
    orient: "auto",
  });
  marker.append(svg(doc, "path", { d: "M 0 0 L 8 4 L 0 8 z", class: "study-search-arrowhead" }));
  defs.append(marker);
  chart.append(defs);
  for (const [from, targets] of Object.entries(searchGraph)) {
    const source = positions.get(from as keyof typeof searchGraph)!;
    for (const target of targets) {
      const destination = positions.get(target)!;
      chart.append(svg(doc, "line", {
        x1: source.x, y1: source.y + 20, x2: destination.x, y2: destination.y - 20,
        class: "study-grid cursor study-search-edge",
        "marker-end": `url(#${arrowId})`,
      }));
    }
  }
  const nodes = new Map(searchStateLayout.map(node => {
    const rect = svg(doc, "rect", {
      x: node.x - 24, y: node.y - 20, width: 48, height: 40, rx: 8, class: "study-neutral",
    });
    const label = svg(doc, "text", { x: node.x, y: node.y + 5, "text-anchor": "middle" }, node.state);
    chart.append(rect, label);
    return [node.state, rect] as const;
  }));
  chart.append(svg(doc, "text", { x: 18, y: 327 }, "目标 G 在取出后检测；箭头表示状态图的有向边。"));
  const out = status(panel);
  const detail = html(panel, "p");
  detail.className = "study-returns";
  const snapshot = html(panel, "p");
  snapshot.className = "study-search-snapshot";
  const previous = button(row, "上一步", () => { index = Math.max(0, index - 1); update(); });
  const next = button(row, "下一步", () => { index = Math.min(frames.length - 1, index + 1); update(); });
  button(row, "重置", restart);
  let index = 0;
  let frames = searchTrace(searchStrategies[0].id);

  function restart() {
    strategy.selectedIndex = 0;
    frames = searchTrace(searchStrategies[0].id);
    index = 0;
    update();
  }

  function update() {
    const frame = frames[index]!;
    const selectedStrategy = searchStrategies[strategy.selectedIndex]!;
    const current = frame.selected?.state ?? null;
    const frontier = new Set(frame.frontier.map(entry => entry.state));
    const visited = new Set(frame.visitedPaths.flatMap(path => path.split(" > ")));
    nodes.forEach((rect, state) => {
      rect.setAttribute("class", state === current
        ? "study-pale-blue current"
        : frontier.has(state)
          ? "study-pale-green"
          : visited.has(state)
            ? "study-search-visited"
            : "study-neutral");
    });
    previous.disabled = index === 0;
    next.disabled = index === frames.length - 1;
    out.textContent = `${frame.action} · 当前 ${frame.selected?.state ?? "无"}`
      + ` · Frontier ${frame.frontier.length} 个 · 生成 ${frame.generated} 个树节点`
      + ` · 扩展 ${frame.expanded} 个非目标节点`
      + (frame.depthLimit === null ? "" : ` · 深度限制 ${frame.depthLimit}，本轮生成 ${frame.roundGenerated} 个`);
    const frontierText = frame.frontier.length === 0
      ? "空"
      : frame.frontier.map(entry => `${entry.state}（${entry.path.join("→")}）`).join(" · ");
    snapshot.replaceChildren();
    const frontierDirection = selectedStrategy.id === "bfs-tree" || selectedStrategy.id === "bfs-graph"
      ? "队首→队尾"
      : "栈底→栈顶，从右端取出";
    const frontierLine = html(snapshot, "span", `Frontier（${frontierDirection}）：${frontierText}`);
    frontierLine.className = "study-search-frontier";
    html(snapshot, "span", "已取出：" + (frame.visitedPaths.join(" → ") || "无"));
    html(snapshot, "span", frame.discovered === null
      ? "Discovered：不适用（该 Tree Search 不做全局状态去重）"
      : "Discovered：" + frame.discovered.join("、"));
    if (frame.filtered.length > 0) {
      const filtered = html(snapshot, "span");
      filtered.textContent = "累计重复过滤（截至当前步骤）："
        + frame.filtered.map(item => `${item.path.join("→")}（${item.reason}）`).join("；");
      filtered.className = "study-search-filtered";
    }
    detail.textContent = frame.note
      + " 生成节点不一定会被展开，累计生成数也不等于某一时刻 Frontier 中的节点数。"
      + (frame.foundPath ? ` 最终路径：${frame.foundPath.join(" → ")}。` : "");
  }

  strategy.addEventListener("change", () => {
    const selected = searchStrategies[strategy.selectedIndex]!;
    frames = searchTrace(selected.id);
    index = 0;
    update();
  });
  restart();
}

function showSearchComplexity(panel: HTMLElement) {
  const row = controls(panel);
  const b = slider(row, "最大分支因子 b", 1, 8, 1, 2);
  const d = slider(row, "最浅目标深度 d", 0, 10, 1, 3);
  const maximum = slider(row, "最大搜索深度 m", 0, 12, 1, 5);
  const cost = slider(row, "固定步长代价 c", 1, 10, 1, 1);
  const speed = slider(row, "每秒生成节点数 r", 1, 100000, 1, 100);
  const time = slider(row, "时间限制 T（秒）", 1, 60, 1, 2);
  const memory = slider(row, "内存容量（节点）", 1, 1000000, 1, 1000);
  const model = select(row, "统计模型", ["常用简化上界", "Frontier-only 紧上界"]);
  const { body, table } = dataTable(panel, "BFS、DFS 与 IDS 的简化模型", ["策略", "生成数", "最大存储", "估计时间"]);
  table.classList.add("study-search-complexity-table");
  const { body: idsBody } = dataTable(panel, "IDS 分层重复次数与生成贡献", ["深度", "重复轮数", "该层节点", "贡献"]);
  const out = status(panel);
  const detail = html(panel, "p");
  detail.className = "study-returns";
  const integer = (value: bigint) => value.toLocaleString("en-US");

  function reset() {
    b.reset(); d.reset(); maximum.reset(); cost.reset(); speed.reset(); time.reset(); memory.reset();
    model.selectedIndex = 0;
    update();
  }

  function rowFor(name: string, generated: bigint, storage: bigint, seconds: bigint, fits: boolean) {
    const tr = html(body, "tr");
    html(tr, "th", name).scope = "row";
    html(tr, "td", integer(generated));
    html(tr, "td", integer(storage));
    html(tr, "td", `${integer(seconds)} 秒 · ${fits ? "满足时间" : "超时"}`);
    return tr;
  }

  function update() {
    out.textContent = "";
    body.replaceChildren();
    idsBody.replaceChildren();
    try {
      const result = computeSearchComplexity({
        b: b.read(),
        d: d.read(),
        m: maximum.read(),
        costStep: cost.read(),
        generatedPerSecond: speed.read(),
        timeLimit: time.read(),
        memoryCapacity: memory.read(),
        model: model.selectedIndex === 0 ? "standard" : "frontier",
      });
      rowFor("BFS", result.generated.bfs, result.storage.bfs, result.seconds.bfs, result.timeFits.bfs);
      rowFor("DFS", result.generated.dfs, result.storage.dfs, result.seconds.dfs, result.timeFits.dfs);
      rowFor("IDS", result.generated.ids, result.storage.ids, result.seconds.ids, result.timeFits.ids);
      result.idsLayers.forEach(layer => {
        const tr = html(idsBody, "tr");
        html(tr, "th", String(layer.depth)).scope = "row";
        html(tr, "td", String(layer.repetitions));
        html(tr, "td", integer(layer.nodes));
        html(tr, "td", integer(layer.contribution));
      });
      const fit = (values: { bfs: boolean; dfs: boolean; ids: boolean }) =>
        `BFS ${values.bfs ? "满足" : "超出"}、DFS ${values.dfs ? "满足" : "超出"}、IDS ${values.ids ? "满足" : "超出"}`;
      out.textContent = `时间限制：${fit(result.timeFits)}；内存限制：${fit(result.memoryFits)}；`
        + `等步长下最低解代价 c×d=${result.optimalCost}。`
        + (model.selectedIndex === 1
          ? ` BFS 严格出队检测生成数另为 ${integer(result.bfsFrontierGenerated)}。`
          : "");
      detail.textContent = model.selectedIndex === 0
        ? "常用简化模型分别按全部目标层、全部最大深度层和 IDS 重复轮次计算；存储不含父指针、对象开销与全局 Closed List。"
        : "Frontier-only 公式采用“深度 d 的最后一个节点为目标、出队时检测”的条件；BFS 还会展开同层前 b^d−1 个节点。m=d 时不生成下一层。";
    } catch (error) {
      out.textContent = error instanceof Error ? error.message : "参数组合无效。";
      detail.textContent = "此时不给出资源结论；请保持 m≥d，并使用正的生成速度与容量。";
    }
  }

  button(row, "重置", reset);
  bind(row, update);
}

function dataTable(panel: HTMLElement, caption: string, headings: readonly string[]) {
  const table = html(panel, "table");
  table.className = "study-data-table";
  html(table, "caption", caption);
  const header = html(html(table, "thead"), "tr");
  headings.forEach(value => { html(header, "th", value).scope = "col"; });
  return { table, body: html(table, "tbody") };
}

function showAuctionMatrix(panel: HTMLElement) {
  const row = controls(panel);
  const priority = select(row, "确定性平局规则", ["A 优先", "B 优先"]);
  const a = select(row, "A 报价（行）", auctionBids.map(String));
  const b = select(row, "B 报价（列）", auctionBids.map(String));
  const toggles = html(panel, "div");
  toggles.className = "study-toggles";
  const marks = ["A 最佳回应", "B 最佳回应", "NE", "EF", "NE / EF 交集"].map(title => {
    const label = html(toggles, "label");
    const input = html(label, "input");
    input.type = "checkbox";
    input.checked = true;
    label.append(" " + title);
    return input;
  });
  html(panel, "p", "二价支付；估值 vA=3、vB=8。单下划线：A 最佳回应；双下划线：B 最佳回应；★：NE；◆：EF。勾选仅控制标记，所有单元格均可选择。");
  const { table, body } = dataTable(panel, "", ["A ↓ / B →", ...auctionBids.map(String)]);
  table.classList.add("study-auction-matrix");
  const caption = table.querySelector("caption")!;
  const cells = auctionBids.map(aBid => {
    const tr = html(body, "tr");
    html(tr, "th", String(aBid)).scope = "row";
    return auctionBids.map(bBid => {
      const td = html(tr, "td");
      const control = button(td, "", () => { a.value = String(aBid); b.value = String(bBid); update(); });
      control.className = "study-cell";
      const pair = html(control, "span");
      const values = html(pair, "span");
      const symbols = html(control, "span");
      symbols.className = "study-cell-symbols";
      symbols.setAttribute("aria-hidden", "true");
      return { control, pair, values, symbols };
    });
  });
  const out = status(panel);
  const detail = html(panel, "p");
  detail.className = "study-returns";
  function reset() {
    priority.selectedIndex = 0;
    a.value = "3";
    b.value = "8";
    marks.forEach(input => { input.checked = true; });
    update();
  }
  function update() {
    const tie = priority.selectedIndex === 0 ? "A" : "B";
    const matrix = auctionMatrix(tie);
    caption.textContent = `平局优先 ${tie}；每格为 (UA,UB)，点击选择报价组合。`;
    matrix.forEach((values, i) => values.forEach((cell, j) => {
      const target = cells[i]![j]!;
      const both = cell.ne && cell.ef && marks[4]!.checked;
      const ne = (cell.ne && marks[2]!.checked) || both;
      const ef = (cell.ef && marks[3]!.checked) || both;
      const selected = cell.a === Number(a.value) && cell.b === Number(b.value);
      target.values.textContent = `(${cell.utilities[0]},${cell.utilities[1]})`;
      target.pair.toggleAttribute("data-row-best", marks[0]!.checked && cell.rowBest);
      target.values.toggleAttribute("data-column-best", marks[1]!.checked && cell.colBest);
      target.control.classList.toggle("study-ne", ne);
      target.control.classList.toggle("study-ef", ef);
      target.control.setAttribute("aria-pressed", String(selected));
      target.control.setAttribute("aria-label", `A 报价 ${cell.a}，B 报价 ${cell.b}；收益 ${cell.utilities.join("、")}`
        + (cell.rowBest ? "；A 最佳回应" : "") + (cell.colBest ? "；B 最佳回应" : "")
        + (cell.ne ? "；NE" : "") + (cell.ef ? "；EF" : ""));
      target.symbols.textContent = (ne ? "★" : "") + (ef ? "◆" : "");
    }));
    const all = matrix.flat();
    const selected = all.find(cell => cell.a === Number(a.value) && cell.b === Number(b.value))!;
    out.textContent = `当前规则：${all.filter(cell => cell.ne).length} 个纯策略 NE，${all.filter(cell => cell.ef).length} 个 EF，`
      + `交集 ${all.filter(cell => cell.ne && cell.ef).length} 个。选中 (${selected.a},${selected.b})：`
      + `${selected.winner} 获胜，支付 ${selected.payment}；收益 (${selected.utilities.join(",")})；`
      + (selected.ne ? "是 NE" : "不是 NE") + "，" + (selected.ef ? "是 EF。" : "不是 EF。");
    detail.textContent = auctionValues.map((value, i) => `${"AB"[i]}：`
      + `${value}×${selected.allocations[i]}−${selected.payments[i]}=${selected.utilities[i]}；`
      + `交换到对方的分配与支付后为 ${value}×${selected.allocations[1 - i]}−${selected.payments[1 - i]}=${selected.swapped[i]}`
      + `（${selected.utilities[i]! >= selected.swapped[i]! ? "不羡慕" : "羡慕"}）`).join("。") + "。";
  }
  button(row, "恢复原始案例", reset);
  row.addEventListener("input", update);
  toggles.addEventListener("input", update);
  reset();
}

function showSequentialAuction(panel: HTMLElement) {
  const optimum = sequentialOptima()[0]!;
  const continuation = auctionUtilities().continuation100 / 100;
  const row = controls(panel);
  const first = slider(row, "第一轮整数报价 b₁", 0, 10, 1, optimum.b1);
  const second = slider(row, "第二轮整数报价 b₂", 0, 10, 1, optimum.b2);
  html(panel, "p", "两轮一价拍卖；v=9，平局不利；最高对手报价独立且外生。第二轮概率以首轮失败、到达第二轮为条件；完整路径概率还须乘首轮失败概率。");
  const { doc, chart } = plot(panel, "0 0 480 210", "三条互斥完整路径的概率，总和为 100%");
  const names = ["第一轮赢", "第二轮赢", "两轮均输"];
  const bars = names.map((name, i) => {
    const y = 40 + i * 60;
    const bar = svg(doc, "rect", { x: 132, y: y - 18, height: 26, class: ["study-green", "study-blue", "study-orange"][i]! });
    const label = svg(doc, "text", { x: 460, y, "text-anchor": "end" });
    chart.append(svg(doc, "text", { x: 16, y }, name),
      svg(doc, "rect", { x: 132, y: y - 18, width: 224, height: 26, class: "study-frame" }),
      bar, label);
    return { bar, label };
  });
  const out = status(panel);
  const detail = html(panel, "p");
  detail.className = "study-returns";
  const update = () => {
    const d = sequentialAuction(first.read(), second.read());
    bars.forEach(({ bar, label }, i) => {
      const probability = d.paths10000[i]! / 10000;
      bar.setAttribute("width", String(224 * probability));
      label.textContent = pct(probability);
    });
    out.textContent = `F₁(b₁)=${pct(d.firstWin / 100)}，F₂(b₂)=${pct(d.secondWin / 100)}。`
      + names.map((name, i) => `${name} ${pct(d.paths10000[i]! / 10000)}`).join("；") + "。"
      + `当前第二轮报价的条件期望效用 U₂(${d.b2})=${(d.conditional100 / 100).toFixed(2)}；`
      + `优化后的续局值 V₂=${continuation.toFixed(2)}（b₂=${optimum.b2}）。`
      + `整个策略 EU(${d.b1},${d.b2})=${(d.value10000 / 10000).toFixed(2)}。`;
    detail.textContent = `EU=${pct(d.firstWin / 100)}×(${sequentialValue}−${d.b1})`
      + `+${pct((100 - d.firstWin) / 100)}×${pct(d.secondWin / 100)}×(${sequentialValue}−${d.b2})。`
      + "只有第二轮也取最优报价时，才能把当前 U₂(b₂) 替换为 V₂；这里优化个人决策，不是在求多方 NE。";
  };
  button(row, "恢复最优策略", () => { first.reset(); second.reset(); update(); });
  bind(row, update);
}

function showVoting(panel: HTMLElement) {
  const row = controls(panel);
  const profile = select(row, "原创偏好剖面", votingProfiles.map(p => p.label));
  const rule = select(row, "计票规则", ["Plurality", "Copeland", "Borda"]);
  const { body: ballots } = dataTable(panel, "当前剖面的全部选票", ["人数", "严格排序"]);
  const { doc, chart } = plot(panel, "0 0 480 228", "候选人的原始分数，负分从零线向左延伸");
  const { body: scores } = dataTable(panel, "当前规则的原始票数或分数", ["候选", "原始分数"]);
  const out = status(panel);
  const { body: pairs } = dataTable(panel, "成对多数关系（独立于所选计票规则）", ["对决", "票数", "胜者"]);
  html(panel, "p", "固定破平顺序为 A → B → C。Plurality 只数第一名；Copeland 每场胜、负、平记 +1、−1、0；Borda 每票按 3、2、1 计分。不同规则的分数尺度不直接比较。");
  function update() {
    const groups = votingProfiles[profile.selectedIndex]!.groups;
    const key = votingRules[rule.selectedIndex]!;
    const d = votingOutcome(groups, key);
    ballots.replaceChildren();
    groups.forEach(([count, order]) => {
      const tr = html(ballots, "tr");
      html(tr, "td", String(count));
      html(tr, "td", order.join(" ≻ "));
    });
    scores.replaceChildren();
    chart.replaceChildren();
    const values = d.scores.map(score => score[key]);
    let low = Math.min(0, ...values), high = Math.max(0, ...values);
    if (low === high) { low = -1; high = 1; }
    const x = (value: number) => 76 + (value - low) / (high - low) * 320;
    for (const tick of new Set([low, 0, high])) {
      chart.append(svg(doc, "line", { x1: x(tick), x2: x(tick), y1: 25, y2: 184, class: "study-grid" }),
        svg(doc, "text", { x: x(tick), y: 213, "text-anchor": "middle" }, String(tick)));
    }
    d.scores.forEach((score, i) => {
      const value = score[key];
      const y = 55 + i * 55;
      chart.append(svg(doc, "text", { x: 23, y }, score.name),
        svg(doc, "rect", {
          x: x(Math.min(0, value)), y: y - 18, width: Math.abs(x(value) - x(0)), height: 26,
          class: value < 0 ? "study-orange" : "study-blue", "data-score": value,
        }),
        svg(doc, "text", { x: 459, y, "text-anchor": "end" }, String(value)));
      const tr = html(scores, "tr");
      html(tr, "th", score.name).scope = "row";
      html(tr, "td", String(value));
    });
    const condorcet = d.scores.find(score => score.condorcet)?.name ?? "不存在";
    out.textContent = `原始排序：${d.ranks.map(group => group.join(" = ")).join(" > ")}；`
      + `原始领先${d.leaders.length > 1 ? "并列" : "者"}：${d.leaders.join("、")}；`
      + `按固定顺序处理平局后的赢家：${d.winner}。Condorcet 赢家：${condorcet}。`;
    pairs.replaceChildren();
    for (const [a, b] of [["A", "B"], ["A", "C"], ["B", "C"]] as const) {
      const ab = d.majority(a, b), ba = d.majority(b, a);
      const tr = html(pairs, "tr");
      html(tr, "th", `${a} 对 ${b}`).scope = "row";
      html(tr, "td", `${ab}:${ba}`);
      html(tr, "td", ab === ba ? "并列" : ab > ba ? a : b);
    }
  }
  button(row, "重置", () => { profile.selectedIndex = 1; rule.selectedIndex = 1; update(); });
  profile.selectedIndex = 1;
  rule.selectedIndex = 1;
  bind(row, update);
}

function showTargetNegotiation(panel: HTMLElement) {
  const row = controls(panel);
  const target = slider(row, "A 的目标效用 t", 0, 16, 0.1, 10);
  const options = html(panel, "div");
  options.className = "study-toggles";
  const label = html(options, "label");
  const overlay = html(label, "input");
  overlay.type = "checkbox";
  label.append("显示个体理性区域 d = (1, 6)");
  const { chart, doc } = plot(panel, "0 0 360 310", "效用空间中的有效报价");
  const x = (a: number) => 38 + 18 * a;
  const y = (b: number) => 263 - 14 * b;
  const points = (offers: readonly Offer[]) => offers.map(negotiationUtilities)
    .map(([a, b]) => `${x(a)},${y(b)}`).join(" ");
  const region = svg(doc, "polygon", { points: points(rationalOffers), class: "study-pale-green" });
  const d = svg(doc, "path", { d: `M${x(1) - 5} ${y(6)}h10 M${x(1)} ${y(6) - 5}v10`, class: "study-query" });
  chart.append(svg(doc, "polygon", { points: points(offerVertices), class: "study-pale-blue" }), region, d);
  for (const tick of [0, 4, 8, 12, 16]) {
    chart.append(svg(doc, "text", { x: x(tick), y: 286, "text-anchor": "middle" }, String(tick)),
      svg(doc, "text", { x: 26, y: y(tick) + 6, "text-anchor": "end" }, String(tick)));
  }
  const guide = svg(doc, "polyline", { class: "study-grid cursor", "stroke-dasharray": "4 4" });
  const marker = svg(doc, "circle", { r: 7, class: "study-orange", stroke: "white", "stroke-width": 2 });
  chart.append(svg(doc, "text", { x: 29, y: 22 }, "B"), svg(doc, "text", { x: 340, y: 269 }, "A"),
    svg(doc, "path", { d: "M38 30V263H335", class: "study-grid" }),
    svg(doc, "polyline", { points: points(offerVertices.slice(0, 3)), class: "study-curve" }), guide, marker);
  const out = status(panel);
  const shares = html(panel, "div");
  const update = () => {
    const t = target.read();
    const { offer: [x1, x2], utilities: [a, b], individuallyRational, envyFree } = targetNegotiation(t);
    for (const node of [region, d]) node.setAttribute("visibility", overlay.checked ? "visible" : "hidden");
    marker.setAttribute("cx", String(x(a)));
    marker.setAttribute("cy", String(y(b)));
    guide.setAttribute("points", `38,${y(b)} ${x(a)},${y(b)} ${x(a)},263`);
    const segment = t === 12 ? "折点" : t < 12 ? "第一段" : "第二段";
    const message = `前沿${segment} · 最优报价 (${number(x1)}, ${number(x2)}) · A 效用 ${number(a)}，B 效用 ${number(b)}。`
      + (envyFree ? "满足无羡慕。" : "存在羡慕。")
      + (overlay.checked ? `绿色区域为可接受分配，十字为破裂点。${individuallyRational ? "双方均可接受。" : (a < 1 ? "A" : "B") + " 低于备用效用，此目标无法签约。"}` : "");
    out.textContent = message;
    chart.setAttribute("aria-label", message);
    shares.textContent = `设备时段：A ${pct(x1)}，B ${pct(1 - x1)}。工时：A ${pct(x2)}，B ${pct(1 - x2)}。`;
  };
  button(row, "重置", () => { target.reset(); overlay.checked = false; update(); });
  overlay.addEventListener("input", update);
  bind(row, update);
}

const renderers = new Map([
  ["target-negotiation", showTargetNegotiation],
  ["bayes", showBayes], ["entropy", showEntropy], ["knn", showKnn],
  ["mlp", showMlp], ["logic-connectives", showLogic], ["alpha-beta", showAlphaBeta],
  ["search-stepper", showSearchStepper], ["search-complexity", showSearchComplexity],
  ["auction-matrix", showAuctionMatrix], ["sequential-auction", showSequentialAuction], ["voting", showVoting],
]);

export function enhanceStudy(root: HTMLDetailsElement): void {
  if (root.querySelector(".study-controls")) return;
  const render = renderers.get(root.dataset.studyVisual ?? "");
  if (!render) return;
  const panel = html(root, "div");
  panel.className = "study-controls";
  render(panel);
}
