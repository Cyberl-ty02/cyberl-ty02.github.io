import { alphaBetaTrace, bayes, classifyNeighbours, forwardPass, gameLayout, impurity, trainingPoints } from "./study-models.ts";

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

const renderers = new Map([
  ["bayes", showBayes], ["entropy", showEntropy], ["knn", showKnn],
  ["mlp", showMlp], ["alpha-beta", showAlphaBeta],
]);

export function enhanceStudy(root: HTMLDetailsElement): void {
  if (root.querySelector(".study-controls")) return;
  const render = renderers.get(root.dataset.studyVisual ?? "");
  if (!render) return;
  const panel = html(root, "div");
  panel.className = "study-controls";
  render(panel);
}
