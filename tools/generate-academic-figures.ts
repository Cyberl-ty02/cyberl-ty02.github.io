import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { auctionBids, auctionMatrix, auctionUtilities, condorcetProfile, cycleProfile, votingScores } from "../frontend/ia-study-models.ts";
export { auctionMass, auctionUtilities, bids, condorcetProfile, cycleProfile, firstRoundMass, votingScores } from "../frontend/ia-study-models.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const blue = "#2461a5", green = "#29704e", orange = "#9b5229", muted = "#4c6074", canvas = "#f4f8fc";
const escape = (value: string | number) => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const text = (x: number, y: number, value: string | number, size = 22, color = "#172b40", anchor = "start") =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" text-anchor="${anchor}">${escape(value)}</text>`;
const rect = (x: number, y: number, width: number, height: number, fill = "#fff", stroke = "#b7c8d9", dashed = false) =>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="8" fill="${fill}" stroke="${stroke}"${dashed ? ' stroke-dasharray="7 5"' : ""}/>`;
const line = (x1: number, y1: number, x2: number, y2: number, color = muted, dashed = false, arrow = false) =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="2"${dashed ? ' stroke-dasharray="6 4"' : ""}${arrow ? ' marker-end="url(#arrow)"' : ""}/>`;
const dot = (x: number, y: number, radius = 5, color = blue, hollow = false) =>
  `<circle cx="${x}" cy="${y}" r="${radius}" fill="${hollow ? "#fff" : color}" stroke="${color}" stroke-width="2"/>`;
const box = (x: number, y: number, width: number, lines: string[], color = blue) =>
  rect(x, y, width, lines.length * 30 + 20, "#fff", color) + lines.map((t, i) => text(x + width / 2, y + 26 + i * 30, t, 22, color, "middle")).join("\n");

function svg(title: string, description: string, height: number, body: string[]) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 ${height}" role="img" aria-labelledby="title desc">
<title id="title">${escape(title)}</title>
<desc id="desc">${escape(description)}</desc>
<style>text{font-family:system-ui,sans-serif;dominant-baseline:middle}line,path,rect,circle{vector-effect:non-scaling-stroke}</style>
<defs><marker id="arrow" markerWidth="8" markerHeight="8" refX="8" refY="4" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0L8 4 0 8z" fill="${muted}"/></marker></defs>
<rect width="480" height="${height}" rx="12" fill="${canvas}"/>
${text(24, 32, title, 24)}
${body.join("\n")}
</svg>
`;
}

export const strategicPayoffs = [
  [[4, 3], [4, 3], [2, 1]],
  [[4, 3], [1, 5], [2, 1]],
  [[1, 1], [0, 2], [-1, 0]],
] as const;

export function bestResponses() {
  const row = strategicPayoffs.map(r => r.map((p, c) => p[0] === Math.max(...strategicPayoffs.map(s => s[c]![0]))));
  const col = strategicPayoffs.map(r => r.map(p => p[1] === Math.max(...r.map(q => q[1]))));
  return { row, col };
}

function payoffTable(x: number, y: number, rows: number[], cols: number[], marked = false, cellWidth = 114) {
  const { row, col } = bestResponses();
  const out = [text(x + 5, y + 22, "行 / 列", 20)];
  cols.forEach((c, j) => out.push(text(x + 60 + cellWidth * j + cellWidth / 2, y + 22, ["L", "R", "T"][c]!, 23, blue, "middle")));
  rows.forEach((r, i) => {
    const top = y + 46 + i * 62;
    out.push(text(x + 20, top + 29, ["A", "B", "C"][r]!, 23, blue, "middle"));
    cols.forEach((c, j) => {
      const left = x + 60 + j * cellWidth;
      const p = strategicPayoffs[r]![c]!;
      const ne = marked && row[r]![c] && col[r]![c];
      out.push(rect(left, top, cellWidth - 5, 58, ne ? "#e4f4eb" : "#fff", ne ? green : "#b7c8d9"));
      out.push(text(left + 10, top + 28, "(", 23), text(left + 29, top + 28, p[0], 23, marked && row[r]![c] ? blue : "#172b40", "middle"));
      out.push(text(left + 46, top + 28, ",", 23), text(left + 64, top + 28, p[1], 23, marked && col[r]![c] ? orange : "#172b40", "middle"));
      out.push(text(left + 80, top + 28, ")", 23));
      if (marked && row[r]![c]) out.push(line(left + 22, top + 44, left + 36, top + 44, blue));
      if (marked && col[r]![c]) out.push(line(left + 57, top + 43, left + 71, top + 43, orange), line(left + 57, top + 48, left + 71, top + 48, orange));
      if (ne) out.push(text(left + 93, top + 11, "★", 16, green, "middle"));
    });
  });
  return out.join("\n");
}

function auctionEquilibriumMatrix() {
  const cells = auctionMatrix();
  const ne = cells.flat().filter(cell => cell.ne).length;
  const ef = cells.flat().filter(cell => cell.ef).length;
  const out = [
    text(24, 72, "vA=3，vB=8；平局优先 A。", 21, muted),
    text(24, 104, "赢家付对手报价，落败不支付。", 21, muted),
    text(24, 138, "A↓ / B→", 18, blue),
    ...auctionBids.map((bid, j) => text(134 + j * 92, 138, bid, 23, blue, "middle")),
  ];
  cells.forEach((row, i) => {
    const top = 160 + i * 86;
    out.push(text(52, top + 36, auctionBids[i]!, 23, blue, "middle"));
    row.forEach((cell, j) => {
      const left = 90 + j * 92;
      out.push(rect(left, top, 88, 78, cell.ne ? "#e4f4eb" : "#fff", cell.ne ? green : "#b7c8d9"));
      if (cell.ef) out.push(rect(left + 4, top + 4, 80, 70, "none", blue, true));
      out.push(
        text(left + 4, top + 28, "(", 21),
        text(left + 28, top + 28, cell.utilities[0]!, 21, "#172b40", "middle"),
        text(left + 46, top + 28, ",", 21),
        text(left + 62, top + 28, cell.utilities[1]!, 21, "#172b40", "middle"),
        text(left + 78, top + 28, ")", 21),
      );
      if (cell.rowBest) out.push(line(left + 16, top + 43, left + 40, top + 43, blue));
      if (cell.colBest) out.push(line(left + 51, top + 42, left + 73, top + 42, orange), line(left + 51, top + 47, left + 73, top + 47, orange));
      out.push(text(left + 44, top + 62, [cell.ne ? "★" : "", cell.ef ? "◆" : ""].filter(Boolean).join(" "), 19, cell.ef ? blue : green, "middle"));
    });
  });
  out.push(
    text(24, 542, "单下划线：A 的最佳回应（逐列）。", 20, blue),
    text(24, 575, "双下划线：B 的最佳回应（逐行）。", 20, orange),
    text(24, 608, `★：全部 ${ne} 个纯策略 NE。`, 22, green),
    text(24, 642, `◆ 虚线内框：${ef} 个 EF，均同时为 NE。`, 21, blue),
    text(24, 681, "每格为 (UA,UB)；EF 定义见正文下节。", 20, muted),
  );
  return svg("二价拍卖：均衡与无羡慕矩阵", `行是 A 报价，列是 B 报价。估值为 3 和 8，有限报价集合 0,3,8,11，平局优先 A。单下划线标 A 最佳回应，双下划线标 B 最佳回应。星号标全部 ${ne} 个纯策略 NE，菱形和虚线内框标 ${ef} 个 EF。`, 710, out);
}

function auctionPlot() {
  const data = auctionUtilities().second;
  const x = (b: number) => 60 + 37 * b;
  const y = (value: number) => 365 - value * 58;
  const out: string[] = [];
  for (let v = -1; v <= 4; v++) {
    out.push(line(60, y(v), 430, y(v), v === 0 ? muted : "#c9d5e1", v !== 0), text(47, y(v), v, 20, muted, "end"));
  }
  out.push(line(60, y(-1), 60, 105));
  for (let b = 0; b <= 10; b++) out.push(text(x(b), 450, b, 19, muted, "middle"));
  for (const [key, color, dashed] of [["fp100", blue, false], ["sp100", orange, true]] as const) {
    out.push(`<polyline points="${data.map(row => `${x(row.bid)},${y(row[key] / 100)}`).join(" ")}" fill="none" stroke="${color}" stroke-width="2"${dashed ? ' stroke-dasharray="7 5"' : ""}/>`);
    data.forEach(row => out.push(dot(x(row.bid), y(row[key] / 100), 4, color, dashed)));
  }
  out.push(text(60, 77, "期望效用", 21, muted), text(430, 480, "自己的整数报价 b", 21, muted, "end"));
  out.push(text(92, 113, "SP：6、7、8、9、10 并列最优", 20, orange));
  out.push(text(282, 268, "FP：6 唯一最优", 20, blue), line(x(6), y(2.1) + 7, 322, 255, blue));
  out.push(text(24, 522, "● 实线：一价 FP，最大 2.10", 22, blue), text(24, 556, "○ 虚线：二价 SP，最大 3.90", 22, orange));
  out.push(text(24, 596, "仅比较给定对手报价分布的最佳回应。", 20, muted), text(24, 626, "仅圆点是可行整数报价；连线辅助阅读。", 20, muted));
  return svg("固定分布下，两种机制怎样选报价", "估值为 9，平局不利。一价在报价 6 时达到唯一最大值 2.10；二价在报价 6 至 10 时均为 3.90。连线不代表连续报价模型。", 654, out);
}

function tree() {
  return svg("分阶段执行方案：完整博弈树", "玩家 1 选 S 停止，或 G 后由玩家 2 选 L、R。L 后玩家 3 在 u、v 间无差异，R 后偏好 x。三个虚线框标明适当子博弈，框不是信息集。", 708, [
    text(24, 70, "行动可观察；收益按玩家 1、2、3 排列。", 20, muted),
    rect(137, 195, 324, 415, "none", blue, true), text(148, 221, "玩家 2 子博弈", 20, blue),
    rect(148, 360, 149, 234, "none", green, true), rect(307, 360, 143, 234, "none", green, true),
    text(160, 385, "L 后子博弈", 19, green), text(315, 385, "R 后子博弈", 19, green),
    line(206, 146, 87, 256, muted, false, true), line(273, 146, 318, 256, muted, false, true),
    text(128, 194, "S"), text(303, 194, "G"),
    line(294, 306, 224, 409, muted, false, true), line(345, 306, 378, 409, muted, false, true),
    text(250, 344, "L"), text(364, 344, "R"),
    line(201, 459, 185, 532, muted, false, true), line(244, 459, 260, 532, muted, false, true),
    line(358, 459, 340, 532, muted, false, true), line(400, 459, 419, 532, muted, false, true),
    text(177, 500, "u"), text(264, 500, "v"), text(335, 500, "x"), text(423, 500, "y"),
    box(174, 96, 132, ["玩家 1"]), box(28, 256, 116, ["(3,1,2)"], muted), box(254, 256, 132, ["玩家 2"]),
    box(164, 409, 116, ["玩家 3"]), box(322, 409, 116, ["玩家 3"]),
    ...([[185, "(6,2,4)"], [260, "(2,5,4)"], [340, "(4,3,3)"], [419, "(1,0,1)"]] as const).map(([x, payoff]) => text(x, 555, payoff, 20, "#172b40", "middle")),
    text(24, 646, "虚线框是子博弈边界，不是信息集。", 20, muted), text(24, 677, "3 个适当子博弈；整局也是子博弈。", 20, muted),
  ]);
}

export function priorityFigures(): Record<string, string> {
  return {
    "auction-equilibrium-matrix.svg": auctionEquilibriumMatrix(),
    "best-response-matrix.svg": svg("最佳回应的交点才是纯策略 NE", "单下划线标行玩家最佳回应，双下划线标列玩家最佳回应。A,L 与 A,R 是两个纯策略纳什均衡。所有并列均保留。", 450, [
      payoffTable(8, 66, [0, 1, 2], [0, 1, 2], true),
      text(24, 333, "单线：逐列比行收益，保留并列。", 20, blue), text(24, 365, "双线：逐行比列收益，保留并列。", 20, orange),
      text(24, 404, "★ NE：(A,L)、(A,R)，收益均为 (4,3)。", 20, green),
    ]),
    "dominance-elimination-branches.svg": svg("每次删除后，重新比较剩余博弈", "先严格删除 C 和 T。再先删 B 时保留 A 与 L,R，先删 L 再删 B 时只保留 A 与 R，弱删除的顺序改变保留的原均衡。", 1070, [
      text(24, 76, "① 原始博弈", 23, blue), payoffTable(8, 95, [0, 1, 2], [0, 1, 2]),
      text(24, 354, "A 严格支配 C；R 严格支配 T。", 21), line(240, 378, 240, 412, muted, false, true),
      text(24, 442, "② 严格删 C、T：保留全部原均衡", 22, blue), payoffTable(65, 468, [0, 1], [0, 1]),
      line(240, 660, 240, 690, muted, false, true),
      box(24, 716, 432, ["路径一：先弱删 B", "只剩行 A；列 L、R 的收益同为 3", "两列相同，不能继续弱删 L"], green),
      text(35, 846, "保留纯 NE：(A,L)、(A,R)", 22, green),
      box(24, 886, 432, ["路径二：先弱删 L，再严格删 B", "只剩 (A,R)；原均衡 (A,L) 消失"], orange),
      text(24, 1010, "弱支配须处处不差，且至少一处更好。", 20, muted), text(24, 1042, "相同收益向量不满足本文的弱支配定义。", 20, muted),
    ]),
    "backward-induction-tree.svg": tree(),
    "backward-induction-steps.svg": svg("逆向归纳：并列最优必须保留", "R 后选 x，L 后 u 和 v 并列。u,x 导致玩家 2 选 R、玩家 1 选 G；v,x 导致玩家 2 选 L、玩家 1 选 S。仅列两个纯策略 SPE，不穷举混合策略。", 860, [
      box(24, 70, 432, ["① 玩家 3：先比较收益的第三坐标", "L 后：u 与 v 都得 4，保留两者", "R 后：x 得 3 > y 得 1，必须选 x"]),
      line(240, 191, 240, 224, muted, false, true),
      box(24, 248, 432, ["分支一：玩家 3 完整计划 (u,x)", "② 玩家 2：L 得 2 < R 得 3，选 R", "③ 玩家 1：S 得 3 < G 得 4，选 G"], green),
      text(36, 380, "纯 SPE：(G,R,(u,x))", 22, green), text(36, 414, "实际路径 G → R → x，收益 (4,3,3)", 21),
      text(36, 446, "u 未到达，仍须是 L 后的最优行动。", 20, muted),
      box(24, 494, 432, ["分支二：玩家 3 完整计划 (v,x)", "② 玩家 2：L 得 5 > R 得 3，选 L", "③ 玩家 1：S 得 3 > G 得 2，选 S"], green),
      text(36, 626, "纯 SPE：(S,L,(v,x))", 22, green), text(36, 660, "实际路径只有 S，收益 (3,1,2)", 21),
      text(36, 692, "L、v、x 均未到达，计划仍须可信。", 20, muted),
      text(24, 750, "普通 NE 检查整局单边偏离；", 21), text(24, 783, "SPE 还要求未到达子博弈中的 NE。", 20),
      text(24, 824, "仅列纯 SPE；L 后混合的情形不在图内。", 20, muted),
    ]),
    "sequential-auction-decision-tree.svg": svg("两轮一价拍卖：先算续局再报价", "估值 9，整数报价，平局不利，两轮对手最高报价独立外生。首轮报 2，赢的概率 0.4、效用 7；输后第二轮报 6，获胜概率 0.7、效用 3。完整路径概率 0.4、0.42、0.18，期望效用 4.06。", 863, [
      text(24, 76, "v=9；整数报价；平局对自己不利。", 21, muted), box(100, 110, 280, ["第一轮选 b₁=2"]),
      line(180, 160, 108, 221, muted, false, true), line(300, 160, 356, 341, muted, false, true),
      text(32, 196, "赢：F₁(2)=0.40", 21, green), box(24, 235, 240, ["获胜后退出", "支付 2，净效用 7"], green),
      text(28, 334, "完整路径概率 0.40", 20, green), text(300, 281, "输：0.60", 21),
      box(168, 366, 288, ["第二轮选 b₂=6", "续局 V₂=0.70×3=2.10"]),
      line(230, 446, 130, 518, muted, false, true), line(390, 446, 370, 518, muted, false, true),
      text(30, 485, "赢：F₂(6)=0.70", 21, green), text(337, 485, "输：0.30", 21),
      box(24, 535, 230, ["支付 6，净效用 3", "完整概率 0.60×0.70", "=0.42"], green),
      box(286, 535, 170, ["不支付，效用 0", "完整概率", "0.60×0.30=0.18"], muted),
      text(24, 685, "EU₁(2)=0.40×7+0.60×2.10", 22), text(24, 721, "            =0.40×7+0.42×3+0.18×0", 21),
      text(24, 757, "            =4.06", 24, green), text(24, 805, "概率相乘依赖两轮分布独立且外生。", 20, muted),
      text(24, 835, "这是个人最优决策，不是多方序贯均衡。", 20, muted),
    ]),
    "auction-expected-utility-comparison.svg": auctionPlot(),
  };
}

export const bargainingMenu = [
  { name: "P", x: [75, 0] }, { name: "Q", x: [85, 0] },
  { name: "R", x: [100, 0] }, { name: "T", x: [50, 50] },
  { name: "B 独用", x: [0, 0] },
];

export function bargainingScores() {
  return bargainingMenu.map(({ name, x }) => {
    const a100 = 12 * x[0]! + 4 * x[1]!;
    const b100 = 7 * (100 - x[0]!) + 9 * (100 - x[1]!);
    return { name, a100, b100, sum100: a100 + b100, min100: Math.min(a100, b100), product10000: (a100 - 100) * (b100 - 600), acceptable: a100 >= 100 && b100 >= 600 };
  });
}

export const coalitionValues = [0, 3, 1, 10, 0, 8, 5, 18] as const;

export function permutations(items: number[]): number[][] {
  return items.length ? items.flatMap((item, index) => permutations(items.filter((_, i) => i !== index)).map(rest => [item, ...rest])) : [[]];
}

export function marginalRows() {
  return permutations([0, 1, 2]).map(order => {
    let mask = 0;
    const contributions = [0, 0, 0];
    for (const player of order) {
      const next = mask | (1 << player);
      contributions[player] = coalitionValues[next]! - coalitionValues[mask]!;
      mask = next;
    }
    return { order: order.map(p => "ABC"[p]).join(""), contributions };
  });
}

function mixedPlot(top: number, title: string, parameter: string, series: [string, (p: number) => number, string][], probability: number, value: number, fraction: string) {
  const out = [text(24, top, title, 22)];
  const x = (p: number) => 62 + 350 * p;
  const y = (v: number) => top + 245 - v * 30;
  for (const v of [0, 2, 4, 6]) out.push(line(62, y(v), 412, y(v), "#c9d5e1", true), text(48, y(v), v, 19, muted, "end"));
  out.push(line(62, y(0), 412, y(0)), line(62, y(0), 62, y(6)));
  for (const p of [0, 0.5, 1]) out.push(text(x(p), top + 270, p, 20, muted, "middle"));
  series.forEach(([name, fn, color], index) => {
    out.push(line(x(0), y(fn(0)), x(1), y(fn(1)), color, index === 1));
    out.push(text(24 + index * 212, top + 37, name, 20, color));
  });
  out.push(line(x(probability), y(value), x(probability), y(0), muted, true), dot(x(probability), y(value), 6, green));
  out.push(text(420, top + 270, parameter, 22), text(24, top + 308, fraction, 22, green));
  return out;
}

function negotiationPlot() {
  const x = (value: number) => 64 + value * 34;
  const y = (value: number) => 450 - value * 34;
  const out = [
    text(24, 77, "仅显示案例一的 5 份有限报价。", 21, muted),
    rect(x(5), y(10), 170, 170, "#e2efff", blue, true),
    line(x(0), y(0), x(10) + 20, y(0), muted, false, true), line(x(0), y(0), x(0), y(10) - 15, muted, false, true),
    text(24, y(10) + 30, "uB", 22), text(450, y(0) + 28, "uA", 22, muted, "end"),
  ];
  for (const v of [0, 5, 10]) out.push(text(x(v), y(0) + 28, v, 20, muted, "middle"), text(50, y(v), v, 20, muted, "end"));
  for (const [name, a, b, efficient, envyFree, dx, dy] of [
    ["全给 B", 0, 10, true, false, 15, 30], ["均分", 5, 5, false, true, -57, -8],
    ["折中", 6, 6.5, false, true, 15, 5], ["分工", 7, 8, true, true, 15, -8], ["全给 A", 10, 0, true, false, -85, -20],
  ] as const) {
    out.push(efficient ? `<rect x="${x(a) - 7}" y="${y(b) - 7}" width="14" height="14" fill="#fff" stroke="${green}" stroke-width="2"/>` : dot(x(a), y(b), 8, muted, true));
    if (envyFree) out.push(dot(x(a), y(b), 3, blue));
    out.push(text(x(a) + dx, y(b) + dy, name, 21, efficient ? green : muted));
  }
  out.push(text(24, 512, "□ 前沿报价：两端与分工", 22, green), text(24, 548, "● 蓝色中心点：无羡慕报价", 22, blue));
  out.push(text(24, 584, "○ 均分、折中无羡慕，但被分工支配。", 20, muted));
  out.push(text(24, 627, "浅蓝区域仅示 uA≥5、uB≥5 的阈值。", 20, muted), text(24, 658, "点间不连线，不假设中间报价可行。", 20, muted));
  return svg("帕累托有效与无羡慕是两项判断", "有限菜单中，全给 A、全给 B 与分工均有效；均分、折中、分工均无羡慕。只有分工同时满足两项。浅蓝区域只表示无羡慕阈值，不是连续可行域。", 690, out);
}

function votingComparison() {
  const { scores } = votingScores(condorcetProfile);
  const out = [text(24, 76, "同一剖面：7×ABC，4×BCA，2×BAC", 21, muted), text(24, 112, "A 两两胜出：对 B 为 7:6，对 C 为 9:4。", 20, green)];
  for (const [index, key, title, winner] of [
    [0, "plurality", "Plurality：只数第一名", "A"],
    [1, "copeland", "Copeland：成对胜场减负场", "A"],
    [2, "borda", "Borda：每票按 3、2、1 计分", "B"],
  ] as const) {
    const top = 150 + index * 170;
    out.push(rect(24, top, 432, 140), text(40, top + 27, title, 22, blue));
    scores.forEach((score, i) => out.push(text(76 + i * 120, top + 67, `${score.name}：${score[key]}`, 23, score.name === winner ? green : muted, "middle")));
    out.push(text(40, top + 110, `赢家 ${winner}${winner === "A" ? "，选中 Condorcet 赢家" : "，未选 Condorcet 赢家 A"}`, 21, winner === "A" ? green : orange));
  }
  out.push(text(24, 700, "三类分数的尺度不同，不作跨规则比大小。", 20, muted), text(24, 732, "本剖面无领先并列，不依赖固定顺序破平。", 20, muted));
  return svg("同一组选票，三种规则如何选择", "13 人剖面中，Plurality 分数 7,6,0，Copeland 为 2,0,-2，两者选 A；Borda 为 29,32,17，选 B。A 是 Condorcet 赢家。不同计分尺度不相互比较。", 765, out);
}

export function additionalFigures(): Record<string, string> {
  const shapleyBody = [
    text(24, 76, "TU 价值博弈：六个加入顺序等概率。", 21, muted),
    ...["顺序", "ΔA", "ΔB", "ΔC"].map((value, i) => text([60, 190, 300, 410][i]!, 124, value, 23, blue, "middle")),
  ];
  marginalRows().forEach((row, index) => {
    const y = 174 + index * 50;
    shapleyBody.push(line(24, y + 25, 456, y + 25, "#d5dfe9"), text(60, y, row.order, 22, muted, "middle"));
    shapleyBody.push(...row.contributions.map((value, i) => text([190, 300, 410][i]!, y, value, 23, "#172b40", "middle")));
  });
  shapleyBody.push(text(24, 505, "每列合计：49、34、25；分别除以 6。", 21), text(24, 545, "φ = (49/6，17/3，25/6)，合计 18。", 22, green));
  shapleyBody.push(text(24, 590, "每行按加入过程计增量，合计均为 18。", 20, muted), text(24, 624, "等权的是 6 个排列，不是 4 个前驱子集。", 20, muted));
  const cycle = votingScores(cycleProfile);
  return {
    "mixed-strategy-indifference.svg": svg("无差异条件确定的是对手的概率", "行玩家无差异解出列玩家概率 q=5/9，收益 8/3；列玩家无差异解出行玩家概率 p=4/7，收益 15/7。", 804, [
      ...mixedPlot(78, "行玩家：给定 q=Pr(X)", "q", [["实线：F，6−6q", p => 6 - 6 * p, blue], ["虚线：R，1+3q", p => 1 + 3 * p, orange]], 5 / 9, 8 / 3, "q=5/9 使行玩家无差异，收益 8/3。"),
      ...mixedPlot(444, "列玩家：给定 p=Pr(F)", "p", [["实线：X，1+2p", p => 1 + 2 * p, blue], ["虚线：Y，5−5p", p => 5 - 5 * p, orange]], 4 / 7, 15 / 7, "p=4/7 使列玩家无差异，收益 15/7。"),
    ]),
    "first-price-vs-second-price.svg": svg("先看谁赢，再应用支付规则", "同一报价 b=74，估值 v=86，其他最高报价 m=61，严格高于对手所以获胜。一价支付 74、效用 12；二价支付 61、效用 25。例子不是均衡计算。", 588, [
      text(24, 76, "固定同一报价：v=86，b=74，m=61。", 21, muted),
      box(24, 114, 432, ["① 分配：74 > 61，两种机制中自己都赢"]), line(240, 168, 240, 203, muted, false, true),
      box(24, 225, 432, ["② 第一价格：付自己的报价 74", "净效用 86−74=12"], blue),
      box(24, 347, 432, ["② 第二价格：付其他最高报价 61", "净效用 86−61=25"], green),
      text(24, 486, "落败均不支付，效用为 0；此例没有平局。", 20, muted),
      text(24, 521, "这是固定报价的机制对照，不是均衡报价。", 20, muted), text(24, 556, "第二高报价不等于第二高真实估值。", 20, muted),
    ]),
    "pareto-frontier-and-envy-freeness.svg": negotiationPlot(),
    "bargaining-objectives-comparison.svg": svg("非零破裂点下，三个目标选谁", "破裂点 1,6。功利主义选 R，总效用 21；平等主义选 Q，最低效用 10.05；纳什议价选 P，增益乘积 38。", 700, [
      text(24, 76, "破裂点 d=(1,6)，只比较个体理性报价。", 20, muted),
      box(24, 116, 432, ["纳什议价 → P：u=(9,10.75)", "效用增益 (8,4.75)", "(9−1)(10.75−6)=38"], green),
      box(24, 262, 432, ["平等主义 → Q：u=(10.2,10.05)", "效用增益 (9.2,4.05)", "min(10.2,10.05)=10.05"], blue),
      box(24, 408, 432, ["功利主义 → R：u=(12,9)", "效用增益 (11,3)", "12+9=21"], orange),
      text(24, 570, "T=(8,8) 可接受，但三项目标都未达最高。", 20, muted),
      text(24, 604, "B 独用时 uA=0 < 1，不进入签约比较。", 20, muted), text(24, 653, "分数各有尺度；纳什乘积比较效用增益。", 20, muted),
    ]),
    "condorcet-cycle.svg": svg("多数关系可能形成闭环", "15 人剖面为 4ABC、6BCA、5CAB。A 以 9:6 赢 B，B 以 10:5 赢 C，C 以 11:4 赢 A，没有 Condorcet 赢家。", 557, [
      text(24, 76, "15 人：4×ABC，6×BCA，5×CAB。", 21, muted),
      line(213, 169, 114, 328, muted, false, true), line(140, 365, 340, 365, muted, false, true), line(365, 329, 266, 170, muted, false, true),
      text(57, 247, `${cycle.majority("A", "B")}:${cycle.majority("B", "A")}`, 23, green),
      text(240, 400, `${cycle.majority("B", "C")}:${cycle.majority("C", "B")}`, 23, green, "middle"),
      text(369, 247, `${cycle.majority("C", "A")}:${cycle.majority("A", "C")}`, 23, green),
      ...([[240, 135, "A"], [100, 365, "B"], [380, 365, "C"]] as const).flatMap(([x, y, name]) => [dot(x, y, 35, blue, true), text(x, y, name, 26, blue, "middle")]),
      text(24, 466, "箭头从成对胜者指向败者。", 22, muted), text(24, 503, "每人的排序传递，多数关系仍可不传递。", 20, muted),
      text(24, 535, "每位候选都输一场，没有 Condorcet 赢家。", 20, muted),
    ]),
    "voting-rule-comparison.svg": votingComparison(),
    "shapley-permutation-marginal-contribution.svg": svg("Shapley 值平均的是加入顺序", "六个排列，各列始终按 A,B,C 对齐。边际贡献合计 49,34,25，除以 6 得 Shapley 值，总和 18。", 660, shapleyBody),
    "banzhaf-coalition-critical-player.svg": svg("Banzhaf：先说明平均与归一化", "上半图是 TU 博弈的等权前驱子集边际贡献，下半图是独立加权投票案例。原始 swing 次数 5,3,1,1，概率型分母 8、归一化分母 10，区别于排列模型的 pivotal 计数。", 929, [
      text(24, 76, "① 三人 TU 博弈：每人有 4 个前驱子集", 21, blue),
      box(24, 112, 432, ["A：3、9、8、13 → 平均 33/4", "B：1、7、5、10 → 平均 23/4", "C：0、5、4、8 → 平均 17/4"]),
      text(24, 252, "β 合计 73/4，不强行调整成 18。", 22, muted),
      text(24, 314, "② 另一个案例：[8;5,3,2,1] 加权投票", 21, blue),
      text(24, 355, "移除 critical 成员后，获胜联盟会失败。", 20), text(24, 390, "例如 AB 权重为 8，A、B 都是 critical。", 20),
      ...["玩家", "原始 η", "概率型 η/8", "归一化 η/10"].map((value, i) => text([53, 150, 274, 400][i]!, 450, value, 20, blue, "middle")),
      ...[5, 3, 1, 1].flatMap((count, i) => [
        text(53, 500 + i * 48, "ABCD"[i]!, 23, muted, "middle"), text(150, 500 + i * 48, count, 23, "#172b40", "middle"),
        text(274, 500 + i * 48, `${count}/8`, 23, "#172b40", "middle"), text(400, 500 + i * 48, `${count}/10`, 23, "#172b40", "middle"),
      ]),
      text(24, 705, "合计：10 次；概率型 5/4；归一化 1。", 21), text(24, 756, "排列中首次越过门槛者才叫 pivotal。", 21, green),
      text(24, 793, "Shapley–Shubik 用 24 个排列作分母：", 20, green), text(24, 830, "(14,6,2,2)/24 = (7/12,1/4,1/12,1/12)", 20, green),
      text(24, 885, "前驱子集与加入排列是不同的等权模型。", 20, muted),
    ]),
    "utility-best-response-equilibrium.svg": svg("从偏好到均衡：每一步比较什么", "偏好表示为效用，定义博弈后固定对手求最佳回应，交点为纳什均衡。支配比较是旁支，不是必要条件。主例 A 与 B 互不支配，却有 A,L 和 B,H 两个纯均衡。", 663, [
      box(24, 78, 310, ["偏好表示", "对确定结果排序"]), line(179, 159, 179, 185, muted, false, true),
      box(24, 195, 310, ["效用函数", "用数值保留偏好顺序"]), line(179, 276, 179, 302, muted, false, true),
      box(24, 312, 310, ["策略式博弈", "指定玩家、策略与收益"]), line(179, 393, 179, 419, muted, false, true),
      box(24, 429, 310, ["最佳回应", "固定对手，比较自己的收益"]), line(179, 510, 179, 536, muted, false, true),
      box(24, 546, 310, ["纳什均衡：互为最佳回应", "主例 (A,L)、(B,H)"], green),
      line(334, 352, 353, 352, muted, true, true), box(355, 310, 105, ["支配比较", "是旁支", "A 与 B", "互不支配"], orange),
    ]),
  };
}

export function figures(): Record<string, string> {
  return { ...priorityFigures(), ...additionalFigures() };
}

if (import.meta.main) {
  const check = process.argv.includes("--check");
  for (const [name, content] of Object.entries(figures())) {
    const output = path.join(root, "source/figures", name);
    if (check) {
      if (!fs.existsSync(output) || fs.readFileSync(output, "utf8") !== content) throw Error(`${name} differs: run bun run tools/generate-academic-figures.ts`);
    } else {
      fs.mkdirSync(path.dirname(output), { recursive: true });
      fs.writeFileSync(output, content);
    }
  }
  console.log(`${check ? "Verified" : "Generated"} ${Object.keys(figures()).length} academic SVG figures.`);
}
