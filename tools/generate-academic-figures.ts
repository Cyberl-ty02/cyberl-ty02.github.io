import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { negotiationUtilities, offerVertices, targetNegotiation, type Offer } from "../frontend/negotiation-study-models.ts";
import { auctionBids, auctionMatrix, auctionUtilities, condorcetProfile, cycleProfile, votingScores, type VotingProfile } from "../frontend/ia-study-models.ts";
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
const star = (cx: number, cy: number, radius = 5, color = green) => {
  const points = Array.from({ length: 10 }, (_, index) => {
    const length = index % 2 === 0 ? radius : radius * 0.45;
    const angle = -Math.PI / 2 + index * Math.PI / 5;
    return `${(cx + Math.cos(angle) * length).toFixed(2)},${(cy + Math.sin(angle) * length).toFixed(2)}`;
  }).join(" ");
  return `<polygon points="${points}" fill="${color}"/>`;
};
const box = (x: number, y: number, width: number, lines: string[], color = blue) =>
  rect(x, y, width, lines.length * 30 + 20, "#fff", color) + lines.map((t, i) => text(x + width / 2, y + 26 + i * 30, t, 22, color, "middle")).join("\n");
const panel = (x: number, y: number, width: number, lines: string[], color = blue) =>
  rect(x, y, width, lines.length * 26 + 18, "#fff", color) + lines.map((t, i) => text(x + width / 2, y + 23 + i * 26, t, 18, color, "middle")).join("\n");
const textLines = (
  x: number,
  y: number,
  lines: string[],
  size = 18,
  color = "#172b40",
  lineHeight = 24,
  anchor = "start",
) => lines.map((line, index) => text(x, y + index * lineHeight, line, size, color, anchor)).join("\n");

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

export const weakDeletionPayoffs = [
  [[2, 0], [0, 3]],
  [[2, 3], [-1, 0]],
  [[0, 3], [2, 0]],
] as const;

export function pureNashEquilibria(matrix: ReadonlyArray<ReadonlyArray<readonly [number, number]>>) {
  const profiles: Array<readonly [number, number]> = [];
  matrix.forEach((row, i) => row.forEach((_, j) => {
    const rowBest = matrix.every(other => other[j]![0] <= matrix[i]![j]![0]);
    const colBest = row.every(other => other[1] <= row[j]![1]);
    if (rowBest && colBest) profiles.push([i, j]);
  }));
  return profiles;
}

type TwoByTwoPayoffs = ReadonlyArray<ReadonlyArray<readonly [number, number]>>;

export function mixedStrategyBestResponse(
  matrix: TwoByTwoPayoffs,
  player: 0 | 1,
  opponentStrategyZeroProbability: number,
) {
  const payoff = (strategy: 0 | 1) => player === 0
    ? matrix[strategy]![0]![0] * opponentStrategyZeroProbability + matrix[strategy]![1]![0] * (1 - opponentStrategyZeroProbability)
    : matrix[0]![strategy]![1] * opponentStrategyZeroProbability + matrix[1]![strategy]![1] * (1 - opponentStrategyZeroProbability);
  const payoffs = [payoff(0), payoff(1)] as const;
  const best = Math.max(...payoffs);
  return ([0, 1] as const).filter(strategy => Math.abs(payoffs[strategy] - best) < Number.EPSILON * 16);
}

export function mixedIndifferenceThreshold(matrix: TwoByTwoPayoffs, player: 0 | 1) {
  const [atZero, atOne] = player === 0
    ? [matrix[0]![1]![0] - matrix[1]![1]![0], matrix[0]![0]![0] - matrix[1]![0]![0]]
    : [matrix[1]![0]![1] - matrix[1]![1]![1], matrix[0]![0]![1] - matrix[0]![1]![1]];
  return atZero === atOne ? null : atZero / (atZero - atOne);
}

export const uniqueMixedPayoffs = [
  [[3, -3], [-2, 2]],
  [[-1, 1], [4, -4]],
] as const;

export const boundaryIntervalPayoffs = [
  [[4, 2], [3, 2]],
  [[3, 1], [0, 0]],
] as const;

export const twoPureAndMixedPayoffs = [
  [[4, 3], [0, 0]],
  [[0, 0], [3, 4]],
] as const;

export function coordinationPayoffs(t: number): TwoByTwoPayoffs {
  return [
    [[t, 2], [0, 0]],
    [[0, 0], [4, t]],
  ];
}

export function coordinationThresholds(t: number) {
  return {
    rowIndifferenceQ: t === -4 ? null : 4 / (t + 4),
    columnIndifferenceP: t === -2 ? null : t / (t + 2),
  };
}

export function coordinationInteriorEquilibrium(t: number) {
  if (!(t > 0)) return null;
  return { p: t / (t + 2), q: 4 / (t + 4) };
}

export function discreteCoordinationPayoff(
  ownAction: number,
  opponentAction: number,
  b = 2,
  c = 1,
  a = 0,
) {
  const shared = Math.min(ownAction, opponentAction);
  return a + b * shared - c * (ownAction - shared);
}

export function discreteCoordinationBestResponse(
  opponentAction: number,
  n = 5,
  b = 2,
  c = 1,
  a = 0,
) {
  const actions = Array.from({ length: n }, (_, index) => index + 1);
  const payoffs = actions.map(action => discreteCoordinationPayoff(action, opponentAction, b, c, a));
  const best = Math.max(...payoffs);
  return actions.filter((_, index) => payoffs[index] === best);
}

export const symmetricCoordinationPayoffs = [
  [[6, 6], [6, 3]],
  [[3, 6], [8, 8]],
] as const;

export const multipleSpeOutcomes = {
  LX: [4, 2],
  LY: [1, 2],
  RX: [2, 3],
  RY: [5, 0],
} as const;

export const bordaIiaProfiles: Readonly<{ first: VotingProfile; second: VotingProfile }> = {
  first: [[2, ["A", "B", "C"]], [2, ["B", "C", "A"]]],
  second: [[2, ["A", "C", "B"]], [2, ["B", "A", "C"]]],
};

export const threePlayerDominancePayoffs = {
  C: [
    [[2, 1, 0], [0, 0, 0]],
    [[0, 0, 0], [1, 2, 0]],
  ],
  D: [
    [[2, 1, 5], [0, 0, 5]],
    [[0, 0, 5], [1, 2, 5]],
  ],
} as const;

export const reducedThreePlayerPayoffs = [
  [[2, 1], [0, 0]],
  [[0, 0], [1, 2]],
] as const;

export const candidateEquilibriumPayoffs = [
  [[4, -4], [-2, 2]],
  [[-2, 2], [1, -1]],
] as const;

export const completeStrategyOutcomes: Readonly<Record<string, readonly [number, number]>> = {
  "S,X": [4, 3],
  "S,Y": [4, 3],
  "G,X": [6, 2],
  "G,Y": [5, 1],
};

export const completeStrategyMatrix = [
  [[4, 3], [4, 3]],
  [[4, 3], [4, 3]],
  [[6, 2], [2, 4]],
  [[5, 1], [2, 4]],
] as const;

export const entryThreatPayoffs = [
  [[2, 6], [2, 6]],
  [[5, 4], [-1, 2]],
] as const;

export function multistageBackwardInduction() {
  const stages = [
    { stage: 3, player: 1, stop: [4, 5] as const, continuation: [6, 6] as const },
    { stage: 2, player: 0, stop: [5, 1] as const, continuation: [6, 6] as const },
    { stage: 1, player: 1, stop: [4, 7] as const, continuation: [6, 6] as const },
  ];
  let value: readonly [number, number] = [0, 0];
  const rows = stages.map((item) => {
    value = item.continuation[item.player]! >= item.stop[item.player]! ? item.continuation : item.stop;
    return { ...item, value };
  }).reverse();
  return { rows, value };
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
      out.push(
        text(left + 10, top + 28, "(", 23),
        text(left + 26, top + 28, p[0], 23, marked && row[r]![c] ? blue : "#172b40"),
        text(left + 53, top + 28, ",", 23),
        text(left + 68, top + 28, p[1], 23, marked && col[r]![c] ? orange : "#172b40"),
        text(left + 84, top + 28, ")", 23),
      );
      if (marked && row[r]![c]) out.push(line(left + 24, top + 44, left + 43, top + 44, blue));
      if (marked && col[r]![c]) out.push(line(left + 66, top + 43, left + 80, top + 43, orange), line(left + 66, top + 48, left + 80, top + 48, orange));
      if (ne) out.push(star(left + 101, top + 13));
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
        text(left + 72, top + 28, ")", 21),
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
    ...([[185, "(6,2,4)"], [260, "(2,5,4)"], [343, "(4,3,3)"], [414, "(1,0,1)"]] as const).map(([x, payoff]) => text(x, 555, payoff, 20, "#172b40", "middle")),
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

function continuousNegotiationFigures() {
  const polygon = (points: string) => `<polygon points="${points}" fill="#dceafa" stroke="${blue}" stroke-width="2"/>`;
  const trace = (points: string, color = green, dashed = false) =>
    `<polyline points="${points}" fill="none" stroke="${color}" stroke-width="4"${dashed ? ' stroke-dasharray="7 5"' : ""}/>`;
  const vertices = offerVertices.map(negotiationUtilities);
  const coordinates = (points: readonly Offer[], x: (n: number) => number, y: (n: number) => number) =>
    points.map(([a, b]) => `${x(a).toFixed(2)},${y(b).toFixed(2)}`).join(" ");
  const spaces = [text(24, 75, "① 至 ④ 对应同一份报价", 20, muted)];
  for (const utilities of [false, true]) {
    const top = utilities ? 441 : 124;
    const points = utilities ? vertices : offerVertices;
    const unit = 224 / (utilities ? 16 : 1);
    const x = (n: number) => 122 + n * unit, y = (n: number) => top + 224 - n * unit;
    spaces.push(line(122, y(0), 377, y(0), muted, false, true), line(122, y(0), 122, top - 23, muted, false, true),
      text(394, y(0) - 8, utilities ? "uA" : "x₁", 20), text(96, top + 32, utilities ? "uB" : "x₂", 20, muted, "end"),
      polygon(coordinates(points, x, y)), trace(coordinates(points.slice(0, 3), x, y)));
    points.forEach(([a, b], i) => {
      const right = i === 1 || i === 2;
      const dy = utilities ? [-15, -18, 24, 8][i]! : [24, 24, -17, -17][i]!;
      spaces.push(dot(x(a), y(b), 5, blue), text(utilities && i === 3 ? 111 : x(a) + (right ? 9 : -9), y(b) + dy,
        `${"①②③④"[i]} (${a},${b})`, 18, blue, right ? "start" : "end"));
    });
  }
  spaces.push(text(234, 236, "可行报价 X", 22, blue, "middle"), text(240, 403, "按两人的权重换算 ↓", 19, muted, "middle"),
    text(240, 708, "蓝色区域为可行效用集 S", 20, blue, "middle"), text(240, 742, "绿色粗线标出有效报价及其像", 19, green, "middle"));
  const x = (n: number) => 56 + 23 * n, y = (n: number) => 451 - 22 * n;
  const [a, b] = targetNegotiation(10).utilities;
  const frontier = [text(24, 72, "B 的最高效用 f(t)", 20, muted),
    line(x(0), y(0), 448, y(0), muted, false, true), line(x(0), y(0), x(0), 86, muted, false, true),
    polygon(coordinates(vertices, x, y)), trace(coordinates(vertices.slice(0, 3), x, y)),
    line(x(a), y(0), x(a), y(b), orange, true), line(x(0), y(b), x(a), y(b), orange, true),
    dot(x(a), y(b), 6, orange), dot(x(12), y(9), 5, green),
    text(36, y(16), 16, 18, muted, "middle"), text(26, y(b), "61/6", 17, orange, "middle"),
    text(155, 112, "斜率 −7/12", 19, blue), text(306, 177, "(10, 61/6)", 18, orange, "middle"),
    line(179, 126, x(5), y(16 - 35 / 12) - 5, blue), line(306, 192, x(a), y(b) - 10, orange), text(348, 235, "(12, 9)", 18, green),
    text(371, 290, "斜率 −9/4", 18, blue), line(390, 305, x(14) + 4, y(4.5), blue),
    ...[0, 10, 12, 16].map(t => text(x(t), 474, t, 18, t === 10 ? orange : muted, "middle")),
    text(446, 474, "t", 19), text(24, 514, "0 ≤ t ≤ 12　　f(t) = 16 − 7t/12", 20, green),
    text(24, 549, "12 < t ≤ 16　 f(t) = 36 − 9t/4", 20, green), text(24, 586, "虚线读数：A 得到 10，B 最多得到 61/6。", 19, muted)];
  const welfare = [text(24, 72, "横轴 uA，纵轴 uB，范围均为 0 至 16", 19, muted)];
  const product = 12769 / 336;
  const curves: [string, number, Offer[], string, string][] = [
    ["总和", 12, [[5, 16], [16, 5]], "uA + uB = 21", "折点 (12, 9)"],
    ["最低效用", 192 / 19, [[192 / 19, 16], [192 / 19, 192 / 19], [16, 192 / 19]], "min = 192/19", "两人各得 192/19"],
    ["增益乘积", 127 / 14, Array.from({ length: 121 }, (_, i) => {
      const u = 1 + product / 10 + (15 - product / 10) * i / 120;
      return [u, 6 + product / (u - 1)];
    }), "d = (1, 6)", "乘积 12769/336"],
  ];
  curves.forEach(([title, target, curve, formula, result], i) => {
    const top = 117 + 242 * i;
    const px = (n: number) => 43 + 12 * n, py = (n: number) => top + 192 - 12 * n;
    const [u, v] = targetNegotiation(target).utilities;
    welfare.push(line(43, py(0), 246, py(0)), line(43, py(0), 43, top - 8),
      text(24, top, 16, 16, muted, "middle"), text(26, py(0), 0, 16, muted, "middle"), text(235, py(0) + 18, 16, 16, muted, "middle"),
      polygon(coordinates(vertices, px, py)), trace(coordinates(curve, px, py), orange, true),
      star(px(u), py(v), 12, green), text(266, top + 27, title, 22, blue),
      text(266, top + 72, formula, 19, orange), text(266, top + 112, result, 19, green));
    if (i === 2) welfare.push(line(px(1), py(0), px(1), top, muted, true), line(43, py(6), px(16), py(6), muted, true), dot(px(1), py(6), 4, muted));
  });
  welfare.push(text(24, 846, "虚线为等值线，星号为最优接触点。", 20, muted));
  return {
    "continuous-negotiation-spaces.svg": svg("报价与效用的仿射映射", "单位正方形的四角依次映到 (0,16)、(12,9)、(16,0)、(4,7)。", 774, spaces),
    "continuous-negotiation-frontier.svg": svg("目标效用与两段前沿", "目标 10 的最优报价为 (5/6,0)，前沿在 (12,9) 改变斜率。", 615, frontier),
    "continuous-negotiation-welfare.svg": svg("三种福利等值线", "总和直线、最低效用 L 形与相对 (1,6) 的增益双曲线分别接触不同的有效点。", 877, welfare),
  };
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

function socialChoiceAxiomsFigure() {
  const score = (profile: VotingProfile, candidate: string) =>
    votingScores(profile).scores.find(row => row.name === candidate)!.borda;
  const firstScores = ["A", "B", "C"].map(name => `${name}=${score(bordaIiaProfiles.first, name)}`).join("，");
  const secondScores = ["A", "B", "C"].map(name => `${name}=${score(bordaIiaProfiles.second, name)}`).join("，");
  const out = [
    rect(24, 52, 432, 242),
    text(40, 76, "① 弱帕累托：一致偏好不能被反向忽略", 19, blue),
    rect(40, 94, 400, 44, "#edf4fb", blue),
    text(240, 116, "所有投票者 i：x ≻ y", 20, blue, "middle"),
    line(132, 138, 112, 162, muted, false, true),
    line(348, 138, 368, 162, muted, false, true),
    rect(40, 168, 196, 62, "#fff", green),
    text(138, 188, "SCF：不能选 y", 18, green, "middle"),
    text(138, 212, "SWF：群体排序 x 在 y 前", 16, green, "middle"),
    rect(244, 168, 196, 62, "#fff", orange),
    text(342, 188, "弱偏好域扩展", 18, orange, "middle"),
    text(342, 211, "所有人 x≽y 且至少一人 x≻y", 15, orange, "middle"),
    text(40, 252, "适用条件：先固定偏好域和输出类型；本文使用严格选票。", 16, muted),
    text(40, 276, "它约束偏好聚合，不把不同人的效用直接相加。", 16, muted),

    rect(24, 310, 432, 420),
    text(40, 334, "② 无关选项独立性（IIA）：固定候选集", 19, blue),
    text(40, 361, "比较两个剖面中每个人对 A、B 的相对顺序。", 17, muted),
    rect(40, 378, 400, 78, "#edf4fb", blue),
    text(54, 400, "P₁：2×A>B>C，2×B>C>A", 17),
    text(54, 431, `Borda：${firstScores} → 群体 B>A>C`, 17, blue),
    rect(40, 468, 400, 78, "#fff2e8", orange),
    text(54, 490, "P₂：2×A>C>B，2×B>A>C", 17),
    text(54, 521, `Borda：${secondScores} → 群体 A>B>C`, 17, orange),
    rect(40, 558, 400, 64, "#e4f4eb", green),
    text(54, 580, "每位投票者对 A、B 的相对顺序在两剖面完全相同。", 16, green),
    text(54, 604, "群体排序却从 B>A 翻成 A>B，违反 Borda SWF 的 IIA。", 15, green),
    text(40, 646, "删除 C 会把候选集变成 {A,B}，属于另一项收缩检验。", 16, muted),
    text(40, 672, "删去 C 后两剖面都成为 2×A>B、2×B>A。", 16, muted),
    text(40, 698, "IIA 本身保持候选集固定，只比较 x、y 的个体顺序。", 16, muted),
  ];
  return svg("弱帕累托与 IIA 的约束差异", "上半图说明若所有投票者都把 x 排在 y 之前，SCF 不能选择 y，SWF 必须把 x 排在 y 前；允许弱偏好时还需至少一人严格偏好。下半图给出两个四选民剖面：每位投票者对 A、B 的相对顺序完全相同，但 Borda 群体排序从 B>A 翻成 A>B，因此 Borda SWF 违反 IIA。删除 C 会改变候选集和计分，属于另一项检验。", 752, out);
}

function bestResponseCorrespondenceFigure() {
  const panels = [
    {
      top: 78,
      title: "A. 唯一内部完全混合均衡",
      matrix: uniqueMixedPayoffs,
      equilibria: [[1 / 2, 3 / 5]],
      note: "p=1/2，q=3/5",
    },
    {
      top: 330,
      title: "B. 边界上的连续均衡区间",
      matrix: boundaryIntervalPayoffs,
      equilibria: [[1, 0], [1, 1]],
      note: "{ (p,q) | p=1，0≤q≤1 }",
    },
    {
      top: 582,
      title: "C. 两个纯均衡加一个内部混合均衡",
      matrix: twoPureAndMixedPayoffs,
      equilibria: [[0, 0], [4 / 7, 3 / 7], [1, 1]],
      note: "(0,0)、(4/7,3/7)、(1,1)",
    },
  ] as const;
  const out: string[] = [text(24, 65, "p=行玩家选 U 的概率，q=列玩家选 L 的概率。", 20, muted)];
  for (const panel of panels) {
    const left = 112, right = 410, top = panel.top + 82, bottom = panel.top + 180;
    const x = (value: number) => left + value * (right - left);
    const y = (value: number) => bottom - value * (bottom - top);
    out.push(
      rect(24, panel.top, 432, 238),
      text(38, panel.top + 26, panel.title, 21, blue),
      line(left, bottom, right, bottom), line(left, bottom, left, top),
      text(right + 8, bottom + 8, "p", 18, muted),
      text(70, top - 18, "q", 18, muted, "end"),
      text(left, bottom + 8, "0", 17, muted, "middle"), text(right, bottom + 8, "1", 17, muted, "middle"),
      text(left - 10, bottom, "0", 17, muted, "end"), text(left - 10, top, "1", 17, muted, "end"),
    );
    const rowAtZero = mixedStrategyBestResponse(panel.matrix, 0, 0);
    const rowAtOne = mixedStrategyBestResponse(panel.matrix, 0, 1);
    const rowThreshold = mixedIndifferenceThreshold(panel.matrix, 0);
    if (rowAtZero.length === 1 && rowAtOne.length === 1 && rowAtZero[0] === rowAtOne[0]) {
      const p = rowAtZero[0] === 0 ? 1 : 0;
      out.push(line(x(p), top, x(p), bottom, blue));
    } else if (rowThreshold !== null && rowThreshold >= 0 && rowThreshold <= 1) {
      const pAtZero = rowAtZero[0] === 0 ? 1 : 0;
      const pAtOne = rowAtOne[0] === 0 ? 1 : 0;
      out.push(
        line(x(pAtZero), bottom, x(pAtZero), y(rowThreshold), blue),
        line(x(0), y(rowThreshold), x(1), y(rowThreshold), blue, true),
        line(x(pAtOne), y(rowThreshold), x(pAtOne), top, blue),
      );
    }
    const colAtZero = mixedStrategyBestResponse(panel.matrix, 1, 0);
    const colAtOne = mixedStrategyBestResponse(panel.matrix, 1, 1);
    const colThreshold = mixedIndifferenceThreshold(panel.matrix, 1);
    if (colAtZero.length === 1 && colAtOne.length === 1 && colAtZero[0] === colAtOne[0]) {
      const q = colAtZero[0] === 0 ? 1 : 0;
      out.push(line(x(0), y(q), x(1), y(q), orange));
    } else if (colThreshold !== null && colThreshold >= 0 && colThreshold <= 1) {
      const qAtZero = colAtZero[0] === 0 ? 1 : 0;
      const qAtOne = colAtOne[0] === 0 ? 1 : 0;
      if (colThreshold > 0) out.push(line(x(0), y(qAtZero), x(colThreshold), y(qAtZero), orange));
      out.push(line(x(colThreshold), y(1), x(colThreshold), y(0), orange, true));
      if (colThreshold < 1) out.push(line(x(colThreshold), y(qAtOne), x(1), y(qAtOne), orange));
    }
    for (const [p, q] of panel.equilibria) out.push(dot(x(p), y(q), 6, green));
    if (panel.equilibria.length === 2 && panel.equilibria[0]![0] === panel.equilibria[1]![0]) {
      out.push(`<line x1="${x(panel.equilibria[0]![0])}" y1="${y(panel.equilibria[0]![1])}" x2="${x(panel.equilibria[1]![0])}" y2="${y(panel.equilibria[1]![1])}" stroke="${green}" stroke-width="5" stroke-linecap="round"/>`);
    }
    out.push(text(38, panel.top + 219, `均衡：${panel.note}`, 19, green));
  }
  out.push(
    text(24, 846, "蓝：行玩家 BR；橙：列玩家 BR；绿点：交集。", 19, muted),
    text(24, 876, "B 中的绿色竖线段表示闭区间上的全部边界均衡。", 19, muted),
    text(24, 906, "端点与并列最佳回应都保留，不擅自破平。", 19, muted),
  );
  return svg("三类最佳回应对应关系", "三个坐标图以 p 为行玩家选 U 的概率、q 为列玩家选 L 的概率。A 只有内部完全混合交点，B 在 p=1 的边界上形成连续闭区间，C 有两个纯均衡和一个内部混合均衡。蓝橙虚线与实线分别表示两方最佳回应对应关系，绿点或线段是交集。", 930, out);
}

function parameterizedCoordinationFigure() {
  const t = 2;
  const left = 50;
  const right = 214;
  const top = 132;
  const bottom = 264;
  const xValue = (value: number) => left + value * (right - left);
  const yPayoff = (value: number) => bottom - value / 4.5 * (bottom - top);
  const polyline = (points: readonly (readonly [number, number])[], color: string) =>
    `<polyline points="${points.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ")}" fill="none" stroke="${color}" stroke-width="2"/>`;
  const curve = (fn: (value: number) => number, color: string) =>
    polyline(Array.from({ length: 41 }, (_, i) => {
      const value = i / 40;
      return [xValue(value), yPayoff(fn(value))] as const;
    }), color);
  const parameterX = (value: number) => 72 + value / 6 * 364;
  const parameterY = (value: number) => 588 - value * 162;
  const parameterCurve = (fn: (value: number) => number, color: string) =>
    polyline(Array.from({ length: 121 }, (_, i) => {
      const parameter = 0.04 + i / 120 * 5.96;
      return [parameterX(parameter), parameterY(fn(parameter))] as const;
    }), color);

  const out: string[] = [
    text(24, 62, "p=P(U)，q=P(L)；每个面板固定同一个参数 t=2。", 17, muted),

    rect(24, 82, 210, 238),
    text(38, 104, "行玩家：固定 q", 19, blue),
    line(left, bottom, right, bottom),
    line(left, bottom, left, top),
    curve(q => 2 * q, blue),
    curve(q => 4 * (1 - q), orange),
    line(xValue(2 / 3), top, xValue(2 / 3), bottom, green, true),
    dot(xValue(2 / 3), yPayoff(4 / 3), 5, green),
    text(124, 280, "U=2q，D=4(1−q)", 15, muted, "middle"),
    text(124, 304, "q=2/3，交点收益 4/3", 15, green, "middle"),

    rect(246, 82, 210, 238),
    text(260, 104, "列玩家：固定 p", 19, orange),
    line(272, bottom, 434, bottom),
    line(272, bottom, 272, top),
    polyline([[272, bottom], [434, bottom - 2 / 4.5 * (bottom - top)]], blue),
    polyline([[272, bottom - 2 / 4.5 * (bottom - top)], [434, bottom]], orange),
    line(272 + 0.5 * (434 - 272), top, 272 + 0.5 * (434 - 272), bottom, green, true),
    dot(272 + 0.5 * (434 - 272), bottom - 1 / 4.5 * (bottom - top), 5, green),
    text(346, 280, "L=2p，R=2(1−p)", 15, muted, "middle"),
    text(346, 304, "p=1/2，交点收益 1", 15, green, "middle"),

    text(24, 342, "t>0：q<q* 选 D，q>q* 选 U；p<p* 选 R，p>p* 选 L。", 15, muted),
    text(24, 364, "阈值 q*=4/(t+4)，p*=t/(t+2)；等号处可取任意混合。", 15, muted),

    rect(24, 378, 432, 272),
    text(40, 402, "t>0 时的内部混合均衡概率", 19, blue),
    line(72, 588, 436, 588),
    line(72, 588, 72, 426),
    text(64, 588, "0", 14, muted, "end"),
    text(64, 507, "1/2", 14, muted, "end"),
    text(64, 426, "1", 14, muted, "end"),
    text(72, 608, "0", 14, muted, "middle"),
    text(193, 608, "2", 14, muted, "middle"),
    text(315, 608, "4", 14, muted, "middle"),
    text(436, 608, "6", 14, muted, "middle"),
    text(442, 434, "概率", 15, muted, "end"),
    text(434, 576, "t", 16, muted, "end"),
    parameterCurve(value => value / (value + 2), blue),
    parameterCurve(value => 4 / (value + 4), orange),
    dot(parameterX(t), parameterY(t / (t + 2)), 5, blue),
    dot(parameterX(t), parameterY(4 / (t + 4)), 5, orange),
    text(207, 494, "p(2)=1/2", 15, blue),
    text(207, 452, "q(2)=2/3", 15, orange),
    text(40, 638, "蓝：p(t)；橙：q(t)。t→0⁺ 时趋近 (0,1)。", 15, muted),

    text(24, 678, "t>0：纯 NE (U,L)、(D,R)，另有唯一内部混合 NE。", 17, green),
    text(24, 706, "t=0：全部 NE 是 {(p,1)} ∪ {(0,q)}，0≤p,q≤1。", 17, muted),
    text(24, 734, "t<0：D 严格支配 U，L 严格支配 R，唯一 NE 为 (D,L)。", 17, muted),
    text(24, 762, "t=−4 或 −2 使一条无差异式退化为常数，结论不变。", 16, muted),
  ];
  return svg("参数化协调博弈：分段最佳回应与均衡分布", "收益矩阵为 U/L=(t,2)、U/R=(0,0)、D/L=(0,0)、D/R=(4,t)。固定 t=2 时，行玩家选 U 与 D 的期望效用交于 q=2/3，列玩家选 L 与 R 的期望效用交于 p=1/2。t>0 时存在两个纯 NE 和唯一内部混合均衡 p=t/(t+2)、q=4/(t+4)。t=0 时均衡退化为两条边界线；t<0 时 D 严格支配 U、L 严格支配 R，唯一 NE 为 (D,L)。", 792, out);
}

function threePlayerReductionFigure() {
  const out = [
    text(24, 69, "玩家 3 选 C 时，所有位置第三坐标为 0。", 20, muted),
    text(24, 100, "改选 D 后，所有位置第三坐标严格变为 5。", 20, green),
  ];
  for (const [x, label, value, color] of [[52, "C", "0", muted], [260, "D", "5", green]] as const) {
    out.push(rect(x, 126, 168, 154, "#fff", color), text(x + 84, 154, `玩家 3：${label}`, 22, color, "middle"));
    for (let row = 0; row < 2; row += 1) {
      for (let col = 0; col < 2; col += 1) {
        out.push(rect(x + 18 + col * 64, 176 + row * 44, 60, 36), text(x + 48 + col * 64, 194 + row * 44, value, 22, color, "middle"));
      }
    }
  }
  out.push(
    line(222, 202, 252, 202, muted, false, true),
    text(237, 188, "严格支配", 17, green, "middle"),
    text(24, 314, "固定玩家 3 的唯一剩余策略 D，读取前两位收益：", 20),
    text(58, 348, "U/L=(2,1)，U/R=(0,0)", 20, muted),
    text(58, 376, "D/L=(0,0)，D/R=(1,2)", 20, muted),
    box(24, 414, 432, ["纯策略 NE：(U,L,D) 与 (D,R,D)", "混合：P(U)=2/3，P(L)=1/3，P(D)=1"]),
    text(24, 528, "原博弈的全部 NE 都把概率 0 给被严格支配的 C。", 20, green),
    text(24, 562, "删除玩家 3 的策略后，最终组合仍须恢复其坐标。", 20, muted),
  );
  return svg("三玩家严格支配降维", "玩家 3 的 D 在四个前两位策略组合上都给出 5，严格高于 C 的 0。删除 C 后得到 2×2 协调博弈，纯均衡为 U,L,D 与 D,R,D；混合均衡为行玩家 U 概率 2/3、列玩家 L 概率 1/3、玩家 3 取 D。", 590, out);
}

function completeStrategyFigure() {
  const out = [
    textLines(24, 65, [
      "根节点选 S 或 G；若到达 L，再选 X 或 Y。",
      "完整策略须同时规定根行动与 L 后行动。",
    ], 18, muted, 24),

    rect(24, 112, 432, 350, "#edf4fb", "#c7d7e6"),
    text(40, 137, "① 实际路径与完整条件计划", 20, blue),
    rect(198, 158, 84, 44, "#fff", blue),
    text(240, 181, "玩家 1", 20, blue, "middle"),

    line(224, 202, 120, 260, muted, false, true),
    line(256, 202, 394, 260, muted, false, true),
    text(145, 224, "S", 20, "#172b40", "middle"),
    text(338, 224, "G", 20, "#172b40", "middle"),

    rect(50, 260, 140, 48, "#fff", green),
    text(120, 285, "终点 (4,3)", 20, green, "middle"),
    text(120, 322, "S 后不再行动", 17, muted, "middle"),

    rect(330, 260, 128, 48, "#fff", blue),
    text(394, 285, "玩家 2", 20, blue, "middle"),

    line(355, 308, 250, 365, muted, false, true),
    line(420, 308, 430, 365, muted, false, true),
    text(285, 333, "L", 20, "#172b40", "middle"),
    text(435, 333, "R", 20, "#172b40", "middle"),

    rect(160, 365, 180, 48, "#fff", blue),
    text(250, 390, "玩家 1（L 后）", 19, blue, "middle"),
    rect(365, 365, 90, 48, "#fff", muted),
    text(410, 390, "(2,4)", 19, muted, "middle"),

    line(210, 413, 135, 460, muted, false, true),
    line(270, 413, 320, 460, muted, false, true),
    text(155, 438, "X", 20, "#172b40", "middle"),
    text(304, 438, "Y", 20, "#172b40", "middle"),

    rect(75, 460, 120, 48, "#fff", green),
    text(135, 485, "(6,2)", 20, green, "middle"),
    text(135, 518, "X 最优", 17, green, "middle"),
    rect(275, 460, 100, 48, "#fff", muted),
    text(325, 485, "(5,1)", 20, muted, "middle"),

    rect(24, 548, 432, 300, "#fff", "#c7d7e6"),
    text(40, 574, "② 完整策略式收益矩阵", 20, blue),
    text(40, 599, "行：玩家 1 完整策略；列：玩家 2 行动", 17, muted),

    ...[
      ["策略 / 行动", "L", "R"],
      ["S, X", "(4,3)", "(4,3) ★"],
      ["S, Y", "(4,3)", "(4,3) ★"],
      ["G, X", "(6,2)", "(2,4)"],
      ["G, Y", "(5,1)", "(2,4)"],
    ].flatMap((row, rowIndex) => row.map((value, columnIndex) => {
      const x = 40 + columnIndex * 132;
      const y = 616 + rowIndex * 38;
      const isHeader = rowIndex === 0;
      const isMarked = rowIndex === 1 || rowIndex === 2;
      return rect(
          x,
          y,
          128,
          34,
          isHeader ? "#dce9f6" : isMarked && columnIndex === 2 ? "#e4f4eb" : "#fff",
          isHeader ? blue : isMarked && columnIndex === 2 ? green : "#b7c8d9",
        ) + text(
          x + 64,
          y + 17,
          value,
          isHeader ? 18 : 17,
          isHeader ? blue : isMarked && columnIndex === 2 ? green : "#172b40",
          "middle",
        );
    })),
    rect(40, 804, 240, 38, "#fff", green),
    text(160, 822, "★ R 列中的两个纯策略 NE", 16, green, "middle"),

    textLines(24, 855, [
      "NE：((S,X),R) 与 ((S,Y),R)",
      "SPE：只保留 ((S,X),R)；实际均衡路径从 S 结束。",
      "S 后不会到达 L，但完整策略仍须规定 L 后的 X/Y。",
    ], 18, green, 25),

    text(24, 950, "不同完整策略组合可以产生同一个 outcome。", 17, muted),
  ];
  return svg("完整策略、收益矩阵与实际路径", "玩家 1 在根节点选择 S 或 G；若进入 L，再选择 X 或 Y。玩家 2 在 G 后选择 L 或 R。收益始终按玩家 1、玩家 2 排列。收益矩阵有两个纯策略 NE，但 L 后的 Y 不是玩家 1 的最优回应，因此只有 S,X 与 R 构成唯一纯策略 SPE。实际均衡路径在根节点选择 S 后结束。", 984, out);
}

function credibleAndMultistageFigure() {
  const { rows } = multistageBackwardInduction();
  const reverseRows = [...rows].reverse();
  const decisionText = [
    "5 < 6：Continue",
    "5 < 6：Continue",
    "7 > 6：Stop",
  ];
  const valueText = ["V3=(6,6)", "V2=(6,6)", "V1=(4,7)"];
  const continuationText = ["Continue = V4 = (6,6)", "Continue = V3 = (6,6)", "Continue = V2 = (6,6)"];
  return svg("可信行动与多阶段逆向归纳", "上图市场进入博弈中，E 选择 Out 或 In；若选择 In，I 选择 A 或 F。选择 F 时 I 得 2，低于选择 A 的 4，因此 F 是不可信威胁。纯 NE 为 Out,F 与 In,A，唯一纯 SPE 为 In,A。下图从终止值 V4=(6,6) 开始，按 Stage 3、Stage 2、Stage 1 的顺序比较当前玩家的自身收益。前两阶段选择 Continue，第一阶段玩家 2 选择 Stop。实际路径在第一阶段停止，但完整策略仍规定后续未到达阶段的条件行动。", 1115, [
    textLines(24, 66, [
      "① 市场进入：在 In 后的子博弈检查 A/F。",
      "记号为 Out/In 与 A/F；每格收益按 (E,I) 排列。",
    ], 18, muted, 24),

    rect(187, 112, 106, 44, "#fff", blue),
    text(240, 135, "进入者 E", 19, blue, "middle"),
    line(213, 156, 120, 202, muted, false, true),
    line(267, 156, 365, 202, muted, false, true),
    text(145, 178, "Out", 18, "#172b40", "middle"),
    text(342, 178, "In", 18, "#172b40", "middle"),

    rect(55, 202, 130, 46, "#fff", muted),
    text(120, 225, "(2,6)", 19, muted, "middle"),
    rect(305, 202, 120, 46, "#fff", orange),
    text(365, 225, "在位者 I", 19, orange, "middle"),

    line(328, 248, 275, 294, muted, false, true),
    line(402, 248, 428, 294, muted, false, true),
    text(280, 274, "A", 18, "#172b40", "middle"),
    text(432, 274, "F", 18, "#172b40", "middle"),
    rect(225, 294, 100, 46, "#fff", green),
    text(275, 317, "(5,4)", 19, green, "middle"),
    rect(378, 294, 78, 46, "#fff", orange),
    text(417, 317, "(−1,2)", 18, orange, "middle"),

    textLines(24, 370, [
      "纯 NE：(Out,F) 与 (In,A)",
      "唯一纯 SPE：(In,A)；F 是不可信威胁。",
    ], 18, green, 25),

    text(24, 431, "② 多阶段逆向递推", 20, blue),
    text(24, 457, "计算顺序：Stage 3 → Stage 2 → Stage 1", 18, blue),
    rect(166, 478, 148, 34, "#e4f4eb", green),
    text(240, 495, "终止值 V4=(6,6)", 18, green, "middle"),

    ...reverseRows.flatMap((row, index) => {
      const top = 528 + index * 130;
      const player = row.player + 1;
      return [
        rect(24, top, 432, 110, index === 2 ? "#fff7ef" : "#fff", index === 2 ? orange : "#c7d7e6"),
        text(40, top + 25, `Stage ${row.stage} · 玩家 ${player}`, 19, index === 2 ? orange : blue),
        text(40, top + 57, `Stop = (${row.stop.join(",")})`, 18, muted),
        text(40, top + 86, continuationText[index]!, 18, muted),
        rect(245, top + 18, 194, 76, index === 2 ? "#fff7ef" : "#edf4fb", index === 2 ? orange : "#c7d7e6"),
        text(342, top + 42, decisionText[index]!, 18, index === 2 ? orange : green, "middle"),
        text(342, top + 70, `${valueText[index]}`, 20, green, "middle"),
        ...(index < reverseRows.length - 1 ? [
          line(450, top + 114, 450, top + 125, muted, false, true),
        ] : []),
      ];
    }),

    textLines(24, 930, [
      "计算方向从最后阶段向前；",
      "博弈时间仍从 Stage 1 向后。",
      "实际路径在 Stage 1 停止；",
      "完整 SPE 仍规定 Stage 2、Stage 3 的 Continue。",
    ], 17, muted, 30),
    textLines(24, 1054, [
      "每个阶段只比较当前决策者",
      "自己的收益分量，不比较收益总和。",
    ], 17, green, 30),
  ]);
}

function coalitionalCoreRegion() {
  const [, minA, minB, minSum, minC, ac, bc, total] = coalitionValues;
  const maxA = total - bc;
  const maxB = total - ac;
  const maxSum = total - minC;
  const vertices = [
    [minA, minSum - minA], [minA, maxB], [maxSum - maxB, maxB],
    [maxA, maxSum - maxA], [maxA, minB], [minSum - minB, minB],
  ] as const;
  const x = (a: number) => 62 + 24 * a;
  const y = (b: number) => 330 - 22 * b;
  const rows = marginalRows();
  const shapley = (player: number) =>
    rows.reduce((sum, row) => sum + row.contributions[player]!, 0) / rows.length;

  return svg("三人 TU 博弈的 Core", "效率等式消去 C 的收益后，绿色多边形表示所有通过联盟约束的分配。圆点为 Shapley 分配，叉号为被 AB 阻挡的分配 (4,2,12)。", 499, [
    text(24, 74, "用 xC = 18 − xA − xB 消去一个坐标", 21, muted),
    line(x(0), y(0), x(15), y(0), muted, false, true),
    line(x(0), y(0), x(0), y(11), muted, false, true),
    text(x(15), y(0) + 24, "xA", 19, muted, "middle"),
    text(x(0) + 13, y(11) + 18, "xB", 19, muted),
    ...[3, 8, 13].flatMap(a => [
      line(x(a), y(0), x(a), y(0) + 6),
      text(x(a), y(0) + 24, a, 19, muted, "middle"),
    ]),
    ...[1, 5, 10].flatMap(b => [
      line(x(0) - 6, y(b), x(0), y(b)),
      text(x(0) - 13, y(b), b, 19, muted, "end"),
    ]),
    `<polygon points="${vertices.map(([a, b]) => `${x(a)},${y(b)}`).join(" ")}" fill="#dceee3" stroke="${green}" stroke-width="2"/>`,
    dot(x(shapley(0)), y(shapley(1)), 6, blue),
    line(x(4) - 6, y(2) - 6, x(4) + 6, y(2) + 6, orange),
    line(x(4) - 6, y(2) + 6, x(4) + 6, y(2) - 6, orange),
    text(24, 395, "绿区含边界：所有联盟约束均成立", 21, green),
    dot(31, 431, 6, blue),
    text(49, 431, "Shapley 分配在 Core 内", 21, blue),
    text(24, 465, "× (4, 2, 12) 被 AB 阻挡", 21, orange),
  ]);
}

function discreteCoordinationFigure() {
  const n = 5;
  const cell = 58;
  const left = 100;
  const top = 112;
  const right = left + (n - 1) * cell;
  const bottom = top + (n - 1) * cell;
  const x = (action: number) => left + (action - 1) * cell;
  const y = (action: number) => top + (action - 1) * cell;
  const out = [
    text(24, 66, "n=5 的离散策略网格：左上角 (1,1)，右下角 (5,5)。", 18, muted),
    `<polygon points="${left},${top} ${left},${bottom} ${right},${bottom}" fill="#dceff2" stroke="${blue}" stroke-width="2"/>`,
    `<polygon points="${left},${top} ${right},${top} ${right},${bottom}" fill="#e8edf2" stroke="${blue}" stroke-width="2"/>`,
  ];
  for (let i = 0; i <= n - 1; i += 1) {
    out.push(
      line(left + i * cell, top, left + i * cell, bottom, "#b9c9d8"),
      line(left, top + i * cell, right, top + i * cell, "#b9c9d8"),
    );
  }
  out.push(
    line(left, top, right, bottom, blue, true),
    text(314, 163, "x₁ > x₂", 18, muted, "middle"),
    text(314, 188, "自己选得较大：超出部分受罚", 15, muted, "middle"),
    text(150, 290, "x₁ < x₂", 18, blue, "middle"),
    text(150, 315, "自己选得较小：共同收益下降", 15, blue, "middle"),
  );
  for (let action = 1; action <= n; action += 1) {
    out.push(
      dot(x(action), y(action), 6, green),
      text(x(action), bottom + 24, action, 18, muted, "middle"),
      text(left - 17, y(action), action, 18, muted, "end"),
    );
  }
  out.push(
    text(right + 10, bottom + 24, "x₁ →", 19, muted),
    text(left - 54, top, "x₂ ↓", 19, muted, "middle"),
    dot(31, 489, 6, green),
    text(49, 489, "绿色点：BRᵢ(k)=k，正好位于 x₁=x₂ 的纯策略 NE。", 18, muted),
    line(31, 523, 69, 523, blue, true),
    text(82, 523, "虚线只标对角线；整片区域不等于均衡集合。", 18, muted),
    text(24, 562, "x₁<x₂：共同收益中的较小值下降；x₁>x₂：额外选择受罚。", 17, muted),
  );
  return svg(
    "离散协调博弈：对角线上的纯策略均衡",
    "五个动作的网格中，左上角是 (1,1)，横轴为玩家 1 的行动 x1，纵轴为玩家 2 的行动 x2。青色区域表示 x1<x2，灰色区域表示 x1>x2。五个绿色圆点位于 x1=x2 上，表示在 b,c>0 时匹配对手行动是唯一最佳回应。",
    590,
    out,
  );
}

function coordinationMixedPlot(
  top: number,
  title: string,
  parameter: string,
  series: readonly [string, string, string][],
) {
  const left = 62;
  const right = 412;
  const plotTop = top + 68;
  const bottom = top + 252;
  const x = (value: number) => left + (right - left) * value;
  const y = (value: number) => bottom - value / 8 * (bottom - plotTop);
  const out = [
    text(24, top, title, 21),
    text(24, top + 28, series[0]![0], 18, series[0]![2]),
    text(224, top + 28, series[1]![0], 18, series[1]![2]),
    line(left, bottom, right, bottom),
    line(left, bottom, left, plotTop),
  ];
  for (const value of [0, 2, 4, 6, 8]) {
    out.push(
      line(left, y(value), right, y(value), "#c9d5e1", true),
      text(left - 12, y(value), value, 17, muted, "end"),
    );
  }
  for (const value of [0, 2 / 5, 1]) {
    out.push(
      line(x(value), bottom, x(value), bottom + 6),
      text(x(value), bottom + 24, value === 2 / 5 ? "2/5" : String(value), 18, muted, "middle"),
    );
  }
  out.push(
    text(right + 12, bottom + 22, parameter, 20, muted),
    line(left, y(6), right, y(6), blue),
    line(left, y(8), right, y(3), orange, true),
    line(x(2 / 5), plotTop, x(2 / 5), bottom, green, true),
    dot(x(2 / 5), y(6), 6, green),
    text(24, top + 302, `${parameter}=2/5 时两条期望效用都等于 6。`, 19, green),
    text(24, top + 330, "交点只说明一名玩家无差异；双方同时满足才是混合 NE。", 16, muted),
  );
  return out;
}

function mixedCoordinationIndifferenceFigure() {
  const out = [
    ...coordinationMixedPlot(68, "行玩家：给定列玩家选 A 的概率 q", "q", [
      ["实线：A 得 6", "实线：A 得 6", blue],
      ["虚线：B 得 8−5q", "虚线：B 得 8−5q", orange],
    ]),
    ...coordinationMixedPlot(440, "列玩家：给定行玩家选 A 的概率 p", "p", [
      ["实线：A 得 6", "实线：A 得 6", blue],
      ["虚线：B 得 8−5p", "虚线：B 得 8−5p", orange],
    ]),
    text(24, 818, "行玩家无差异解出 q=2/5。", 18, muted),
    text(24, 846, "列玩家无差异解出 p=2/5。", 18, muted),
  ];
  return svg(
    "协调博弈的无差异直线",
    "收益矩阵为 A,A=(6,6)、A,B=(6,3)、B,A=(3,6)、B,B=(8,8)。玩家 1 选 A 的收益恒为 6，选 B 的期望收益是 8−5q；玩家 2 对称。两个交点都在对手选 A 概率 2/5 处，期望收益均为 6。",
    872,
    out,
  );
}

function mixedCoordinationProbabilitySpaceFigure() {
  const left = 92;
  const top = 104;
  const size = 296;
  const right = left + size;
  const bottom = top + size;
  const x = (value: number) => left + size * value;
  const y = (value: number) => bottom - size * value;
  const out = [
    text(24, 66, "横轴 p=P(P1 选 A)，纵轴 q=P(P2 选 A)。", 18, muted),
    rect(left, top, size, size, "#f8fbfe", blue),
    line(left, bottom, right, bottom),
    line(left, bottom, left, top),
    line(x(0), y(0), x(1), y(1), blue, true),
  ];
  for (const value of [0, 2 / 5, 1]) {
    out.push(
      line(x(value), bottom, x(value), bottom + 6),
      line(left - 6, y(value), left, y(value)),
      text(x(value), bottom + 24, value === 2 / 5 ? "2/5" : String(value), 17, muted, "middle"),
      text(left - 12, y(value), value === 2 / 5 ? "2/5" : String(value), 17, muted, "end"),
    );
  }
  out.push(
    text(right + 10, bottom + 24, "p", 20, muted),
    text(left - 56, top, "q", 20, muted, "middle"),
    rect(126, 177, 228, 42, "#fff", "#c7d7e6"),
    text(240, 198, "对角线 p=q 只是候选区域", 16, blue, "middle"),
    dot(x(0), y(0), 7, green),
    text(105, 382, "(0,0)  B,B", 18, green),
    dot(x(2 / 5), y(2 / 5), 7, green),
    text(225, 272, "(2/5,2/5)", 18, green),
    dot(x(1), y(1), 7, green),
    text(374, 90, "(1,1)  A,A", 18, green, "end"),
    text(24, 458, "三个绿点才是全部 NE；对角线其余位置仍可能偏离。", 19, green),
    text(24, 490, "(0,0) 与 (1,1) 是纯策略均衡，也是退化的混合策略。", 18, muted),
    text(24, 522, "内部均衡由双方无差异条件得到，概率不必等于 1/2。", 18, muted),
    text(24, 554, "本矩阵不存在单方混合、另一方纯策略的额外边界均衡。", 18, muted),
  );
  return svg(
    "协调博弈的概率空间与三个纳什均衡",
    "单位正方形中横轴 p 是玩家 1 选 A 的概率，纵轴 q 是玩家 2 选 A 的概率。虚线 p=q 仅是候选区域，不能整条标为均衡。三个绿色点分别是纯策略 B,B 对应的 (0,0)、内部完全混合均衡 (2/5,2/5) 与纯策略 A,A 对应的 (1,1)。",
    580,
    out,
  );
}

function multipleSpeFigure() {
  const red = "#b42318";
  const gold = "#a87516";
  const outcomeBox = (x: number, y: number, payoff: readonly [number, number]) =>
    rect(x, y, 42, 38, "#fff", blue) +
    text(x + 21, y + 19, payoff[0], 19, blue, "middle") +
    rect(x + 44, y, 42, 38, "#fff", red) +
    text(x + 65, y + 19, payoff[1], 19, red, "middle");
  const out = [
    text(24, 67, "蓝框：玩家 1 收益；红框：玩家 2 收益。", 16, muted),
    rect(198, 112, 84, 44, "#fff", blue),
    text(240, 134, "玩家 1", 19, blue, "middle"),
    line(220, 156, 110, 205, muted, false, true),
    line(260, 156, 350, 205, muted, false, true),
    text(142, 180, "L", 19, "#172b40", "middle"),
    text(337, 180, "R", 19, "#172b40", "middle"),
    rect(62, 205, 96, 44, "#fff", blue),
    text(110, 227, "玩家 2", 18, blue, "middle"),
    rect(294, 205, 96, 44, "#fff", blue),
    text(342, 227, "玩家 2", 18, blue, "middle"),
    line(90, 249, 68, 320, muted, false, true),
    line(130, 249, 180, 320, muted, false, true),
    line(320, 249, 318, 320, muted, false, true),
    line(370, 249, 422, 320, muted, false, true),
    text(60, 286, "X ✓", 17, green, "middle"),
    text(176, 286, "Y ✓", 17, green, "middle"),
    text(304, 286, "X ✓", 17, green, "middle"),
    text(430, 286, "Y", 17, orange, "middle"),
    outcomeBox(24, 322, multipleSpeOutcomes.LX),
    outcomeBox(136, 322, multipleSpeOutcomes.LY),
    outcomeBox(272, 322, multipleSpeOutcomes.RX),
    outcomeBox(376, 322, multipleSpeOutcomes.RY),
    text(68, 382, "(L,X)", 17, muted, "middle"),
    text(180, 382, "(L,Y)", 17, muted, "middle"),
    text(316, 382, "(R,X)", 17, muted, "middle"),
    text(420, 382, "(R,Y)", 17, muted, "middle"),
    rect(24, 420, 432, 90, "#fff", gold),
    text(38, 446, "候选 1：(L,(X,X))  ✓ SPE", 19, green),
    text(38, 472, "L 子树：X=Y=2；R 子树：X=3>Y=0。", 17, muted),
    text(38, 496, "玩家 1：L 得 4 > 改走 R（按 X）得 2。", 17, muted),
    rect(24, 526, 432, 90, "#fff", gold),
    text(38, 552, "候选 2：(R,(Y,X))  ✓ SPE", 19, green),
    text(38, 578, "L 子树：X=Y=2；R 子树：X=3>Y=0。", 17, muted),
    text(38, 602, "玩家 1：R 得 2 > 改走 L（按 Y）得 1。", 17, muted),
    text(24, 654, "两个 SPE 都检查了未到达子博弈；并列行动不能删除。", 16, green),
  ];
  return svg(
    "多 SPE 示例：候选完整策略与逐节点检验",
    "玩家 1 先选 L 或 R；到达任一节点后，玩家 2 选 X 或 Y。收益为 L,X=(4,2)、L,Y=(1,2)、R,X=(2,3)、R,Y=(5,0)。在 L 子树中 X 与 Y 并列最佳，在 R 子树中 X 严格最佳。完整策略 (L,(X,X)) 与 (R,(Y,X)) 都满足 SPE，括号内行动顺序为 L 后、R 后。",
    680,
    out,
  );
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
    "discrete-coordination-best-response.svg": discreteCoordinationFigure(),
    "mixed-coordination-indifference.svg": mixedCoordinationIndifferenceFigure(),
    "mixed-coordination-probability-space.svg": mixedCoordinationProbabilitySpaceFigure(),
    "multiple-spe-equilibria.svg": multipleSpeFigure(),
    "best-response-correspondence-intervals.svg": bestResponseCorrespondenceFigure(),
    "parameterized-coordination-equilibria.svg": parameterizedCoordinationFigure(),
    "three-player-dominance-reduction.svg": threePlayerReductionFigure(),
    "complete-strategies-and-outcomes.svg": completeStrategyFigure(),
    "credible-actions-and-multistage-recursion.svg": credibleAndMultistageFigure(),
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
    "social-choice-weak-pareto-iia.svg": socialChoiceAxiomsFigure(),
    "coalitional-core-feasible-region.svg": coalitionalCoreRegion(),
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

function logicModelFilterFigure() {
  const assignments = ["000", "001", "010", "011", "100", "101", "110", "111"];
  const out = [text(24, 76, "8 个赋值 → 保留 KB 模型", 20, muted)];
  assignments.forEach((value, index) => {
    const active = value === "010" || value === "101";
    out.push(
      rect(24 + index * 54, 98, 46, 40, active ? "#e8f3ed" : "#fff", active ? green : "#c7d7e6"),
      text(47 + index * 54, 118, value, 17, active ? green : muted, "middle"),
    );
  });
  out.push(
    text(24, 166, "KB 模型只有 010 与 101。", 20, green),
    panel(24, 200, 432, ["α：两个 KB 模型都满足", "所以 KB ⊨ α"], green),
    panel(24, 288, 432, ["β：101 满足 KB 且 β=0", "反模型 101 → KB ⊭ β"], orange),
    panel(24, 376, 432, ["γ：010 满足 KB 且 γ=0", "反模型 010 → KB ⊭ γ"], orange),
    text(24, 482, "可满足：一个模型；后承不成立：一个反模型。", 18, muted),
    text(24, 512, "反模型必须满足 KB，并使查询为假。", 18, muted),
  );
  return svg(
    "模型筛选与后承反模型",
    "三个规则组成知识库 K1=A 或 B、K2=A 蕴含 C、K3=C 蕴含非 B。八个赋值中只有 010 与 101 满足 KB。查询 alpha=A 当且仅当非 B 被两个模型满足；beta=A 蕴含 B 被 101 反驳；gamma=B 蕴含 C 被 010 反驳。",
    550,
    out,
  );
}

function resolutionReusedUnitBranchesFigure() {
  const out = [
    text(24, 76, "目标：由 KB 证明 P（加入 ¬P）", 19, muted),
    panel(120, 104, 240, ["C1：¬P（目标否定）"]),
    line(240, 148, 132, 190, muted, false, true),
    line(240, 148, 348, 190, muted, false, true),
    panel(24, 198, 196, ["C1 + C2 → C6：Q", "C2：P ∨ Q"]),
    panel(260, 198, 196, ["C1 + C3 → C7：R", "C3：P ∨ R"]),
    line(122, 268, 122, 316, muted, false, true),
    line(358, 268, 358, 316, muted, false, true),
    panel(24, 324, 196, ["C6 + C4 → C8：S", "C4：¬Q ∨ S"]),
    panel(260, 324, 196, ["C7 + C5 → C9：¬S", "C5：¬R ∨ ¬S"]),
    line(122, 394, 210, 450, muted, false, true),
    line(358, 394, 270, 450, muted, false, true),
    panel(120, 458, 240, ["C8 + C9 → □", "空子句"], green),
    text(24, 570, "C1 可同时复用；两条分支在最后汇合。", 18, muted),
    text(24, 600, "每一步只消去一对互补文字。", 18, muted),
  ];
  return svg(
    "归结中的复用单位子句与两条分支",
    "知识库为 P 或 Q、P 或 R、非 Q 或 S、非 R 或非 S，目标是证明 P。加入非 P 后，同一子句 C1 分别与 C2、C3 归结得到 Q 与 R，再得到 S 与非 S，最后归结出空子句。",
    630,
    out,
  );
}

function resolutionWrongVsCorrectFigure() {
  const out = [
    text(24, 78, "✗ 错误：一次消去两对", 20, orange),
    panel(24, 96, 432, [
      "(P ∨ Q) 与 (¬P ∨ ¬Q)",
      "同时删去 P/¬P 和 Q/¬Q → □",
      "错误：原集合可满足",
    ], orange),
    text(24, 228, "✓ 正确：每一步只消去一对", 20, green),
    panel(24, 246, 432, [
      "按 P 归结 → Q ∨ ¬Q（永真）",
      "按 Q 归结 → P ∨ ¬P（永真）",
      "两个结果都不是空子句",
    ], green),
    text(24, 380, "反例赋值：P=1,Q=0 或 P=0,Q=1。", 19, muted),
    text(24, 412, "永真子句不约束赋值；空子句才表示假。", 18, muted),
  ];
  return svg(
    "正确与错误归结对照",
    "子句 P 或 Q 与非 P 或非 Q 可同时满足。正确归结一次只消去一对互补文字，得到永真子句 Q 或非 Q，或者 P 或非 P。把两对同时删去并得到空子句是错误的，因为赋值 P=1,Q=0 或 P=0,Q=1 都满足原集合。",
    455,
    out,
  );
}

function minimalDecisionTreeComparisonFigure() {
  const out = [
    text(24, 76, "根选 x：5 个节点（最优）", 20, green),
    line(240, 142, 110, 190, muted, false, true),
    line(240, 142, 350, 190, muted, false, true),
    text(160, 160, "0", 16, muted, "middle"),
    text(310, 160, "1", 16, muted, "middle"),
    dot(240, 122, 20, blue, true),
    text(240, 122, "x", 20, blue, "middle"),
    dot(100, 210, 20, green),
    text(100, 210, "A", 20, "#fff", "middle"),
    dot(350, 210, 20, blue, true),
    text(350, 210, "y", 20, blue, "middle"),
    line(350, 230, 300, 275, muted, false, true),
    line(350, 230, 410, 275, muted, false, true),
    text(312, 246, "0", 16, muted, "middle"),
    text(397, 246, "1", 16, muted, "middle"),
    dot(290, 295, 20, green),
    text(290, 295, "B", 20, "#fff", "middle"),
    dot(420, 295, 20, green),
    text(420, 295, "C", 20, "#fff", "middle"),
    line(24, 332, 456, 332, "#d5dfe9"),
    text(24, 360, "根选 y：7 个节点", 20, orange),
    line(240, 426, 110, 470, muted, false, true),
    line(240, 426, 370, 470, muted, false, true),
    text(160, 440, "0", 16, muted, "middle"),
    text(315, 440, "1", 16, muted, "middle"),
    dot(240, 406, 20, blue, true),
    text(240, 406, "y", 20, blue, "middle"),
    dot(110, 490, 20, blue, true),
    text(110, 490, "x", 20, blue, "middle"),
    dot(370, 490, 20, blue, true),
    text(370, 490, "x", 20, blue, "middle"),
    line(110, 510, 55, 550, muted, false, true),
    line(110, 510, 165, 550, muted, false, true),
    line(370, 510, 315, 550, muted, false, true),
    line(370, 510, 425, 550, muted, false, true),
    text(70, 524, "0", 15, muted, "middle"),
    text(152, 524, "1", 15, muted, "middle"),
    text(330, 524, "0", 15, muted, "middle"),
    text(410, 524, "1", 15, muted, "middle"),
    dot(55, 570, 20, green),
    text(55, 570, "A", 20, "#fff", "middle"),
    dot(165, 570, 20, green),
    text(165, 570, "B", 20, "#fff", "middle"),
    dot(315, 570, 20, green),
    text(315, 570, "A", 20, "#fff", "middle"),
    dot(425, 570, 20, green),
    text(425, 570, "C", 20, "#fff", "middle"),
    text(24, 628, "3 类至少 3 叶；满二叉树至少 2×3−1=5 节点。", 17, muted),
    text(24, 656, "根 x 达到下界；根 y 的两个分支都还要测试 x。", 17, muted),
  ];
  return svg(
    "最少节点决策树：根选 x 与根选 y",
    "四行数据为 (x,y) 取值 (0,0),(0,1),(1,0),(1,1)，类别依次 A,A,B,C。根选 x 时 x=0 直接为 A，x=1 再测试 y，共 5 个节点。根选 y 时两条分支都还要测试 x，共 7 个节点。三个类别至少需要三个叶，因此满二叉树下界是 5。",
    680,
    out,
  );
}

function logicReviewFigures() {
  return {
    "logic-model-filter.svg": logicModelFilterFigure(),
    "resolution-reused-unit-branches.svg": resolutionReusedUnitBranchesFigure(),
    "resolution-wrong-vs-correct.svg": resolutionWrongVsCorrectFigure(),
    "minimal-decision-tree-comparison.svg": minimalDecisionTreeComparisonFigure(),
  };
}

function foaiFigures() {
  const node = (x: number, y: number, label: string, color: string, fill = color) =>
    dot(x, y, 22, color, fill === "#fff") +
    text(x, y, label, 19, fill === "#fff" ? color : "#fff", "middle");

  return {
    "bayesian-network-d-separation.svg": svg(
      "证据如何打开或阻断贝叶斯网络中的路径",
      "左图没有证据，X 指向 D、Y 指向 D，D 是指向 H 的碰撞点，X 到 Y 的路径在 D 处阻断。右图观察 D，外框标出证据，X 到 Y 经 D 的路径打开；箭头方向保持不变。",
      540,
      [
        rect(16, 56, 216, 316, "#fff", "#b7c8d9"),
        rect(248, 56, 216, 316, "#fff", orange, true),
        text(124, 80, "No evidence", 20, blue, "middle"),
        text(356, 80, "Observe D", 20, orange, "middle"),
        node(68, 150, "X", blue),
        node(180, 150, "Y", blue),
        node(124, 238, "D", blue),
        node(124, 326, "H", blue),
        line(82, 170, 110, 217, blue, false, true),
        line(166, 170, 138, 217, blue, false, true),
        line(124, 260, 124, 298, blue, false, true),
        text(124, 190, "unobserved", 16, muted, "middle"),
        text(124, 360, "path blocked", 16, blue, "middle"),
        node(300, 150, "X", blue),
        node(412, 150, "Y", blue),
        rect(322, 208, 68, 60, "#fff4e6", orange, true),
        node(356, 238, "D", orange),
        node(356, 326, "H", blue),
        line(314, 170, 342, 217, orange, false, true),
        line(398, 170, 370, 217, orange, false, true),
        line(356, 260, 356, 298, blue, false, true),
        text(356, 190, "evidence: D = 1", 15, orange, "middle"),
        text(356, 360, "path open", 16, orange, "middle"),
        text(24, 404, "Conditioning on a common effect can", 18, green),
        text(24, 432, "make independent causes dependent.", 18, green),
        text(24, 474, "箭头保持原方向：X → D ← Y，D → H。", 17, muted),
        text(24, 506, "外框与文字同时标出证据 D=1。", 17, muted),
      ],
    ),
    "csp-ac3-domain-revision.svg": svg(
      "CSP 前向检查、弧修订方向与三角两色反例",
      "V=1 后前向检查使 U 与 W 都只剩 2。弧 Z 到 W 表示用 W 的支持修订 Z，删去 Z=2 后 Z 只剩 1 和 3；W=2 不删。三点两色三角形每条弧都有局部支持，但不存在全局合法着色。",
      750,
      [
        text(24, 68, "① 指定 V=1 并做一步前向检查", 18, blue),
        rect(16, 88, 92, 56, "#fff", blue),
        text(62, 107, "U", 18, blue, "middle"),
        text(62, 129, "{2}", 18, blue, "middle"),
        rect(132, 88, 92, 56, "#fff", green),
        text(178, 107, "V = 1", 18, green, "middle"),
        text(178, 129, "assigned", 16, green, "middle"),
        rect(248, 88, 92, 56, "#fff", blue),
        text(294, 107, "W", 18, blue, "middle"),
        text(294, 129, "{2}", 18, blue, "middle"),
        rect(364, 88, 92, 56, "#fff", blue),
        text(410, 107, "Z", 18, blue, "middle"),
        text(410, 129, "{1,2,3}", 17, blue, "middle"),
        line(108, 116, 132, 116, muted),
        line(224, 116, 248, 116, muted),
        line(340, 116, 364, 116, muted),
        text(120, 102, "≠", 17, blue, "middle"),
        text(236, 102, "≠", 17, blue, "middle"),
        text(352, 102, "≠", 17, blue, "middle"),
        text(24, 170, "U、W 各删 1；Z 尚未被缩小后的 W 重新检查", 16, muted),
        text(24, 198, "② 弧 Z → W：用 W 的支持修订 Z", 18, orange),
        text(352, 220, "箭头 Z → W", 15, orange, "middle"),
        `<path d="M410 252 L410 234 L294 234 L294 248" fill="none" stroke="${orange}" stroke-width="2" marker-end="url(#arrow)"/>`,
        rect(16, 252, 92, 56, "#fff", blue),
        text(62, 271, "U", 18, blue, "middle"),
        text(62, 293, "{2}", 18, blue, "middle"),
        rect(132, 252, 92, 56, "#fff", green),
        text(178, 271, "V = 1", 18, green, "middle"),
        text(178, 293, "assigned", 16, green, "middle"),
        rect(248, 252, 92, 56, "#fff", blue),
        text(294, 271, "W", 18, blue, "middle"),
        text(294, 293, "{2}", 18, blue, "middle"),
        rect(364, 252, 92, 56, "#fff4e6", orange),
        text(410, 271, "Z", 18, orange, "middle"),
        text(410, 293, "{1,3}", 18, orange, "middle"),
        line(108, 280, 132, 280, muted),
        line(224, 280, 248, 280, muted),
        line(340, 280, 364, 280, muted),
        text(120, 266, "≠", 17, blue, "middle"),
        text(236, 266, "≠", 17, blue, "middle"),
        text(352, 266, "≠", 17, blue, "middle"),
        text(24, 334, "Z=2 在 W={2} 中无支持，删去 Z=2；", 16, orange),
        text(24, 356, "W=2 仍由 Z=1 或 Z=3 支持。", 16, orange),
        text(24, 400, "③ 三点两色：每弧有支持却无全局解", 18, blue),
        line(224, 480, 170, 544, muted),
        line(256, 480, 310, 544, muted),
        line(178, 562, 302, 562, muted),
        text(177, 494, "≠", 18, blue, "middle"),
        text(303, 494, "≠", 18, blue, "middle"),
        text(240, 548, "≠", 18, blue, "middle"),
        node(240, 462, "A", blue),
        node(154, 562, "B", green),
        node(326, 562, "C", orange),
        text(240, 606, "每个值域 {红, 蓝}；每条边要求异色", 17, muted, "middle"),
        text(240, 632, "每条弧都有局部支持，但三点两色必有点同色相邻。", 16, green, "middle"),
        text(24, 688, "A value is removed only if it has no supporting", 17, green),
        text(24, 716, "value in the neighbouring domain.", 17, green),
      ],
    ),
  };
}

function localSearchFigures() {
  // The counts describe the release snapshot, not a constraint on future builds.
  const axis = (y: number, widths: number[], labels: string[]) => {
    const colors = [blue, green, orange];
    const x = (unit: number) => 40 + unit * 80;
    return [
      ...widths.map((n, i) => {
        const left = x(widths.slice(0, i).reduce((a, b) => a + b, 0));
        return rect(left + 2, y, 80 * n - 4, 60, "#fff", colors[i])
          + text(left + 40 * n, y + 30, labels[i]!, 22, colors[i], "middle");
      }),
      ...Array.from({ length: 6 }, (_, i) => text(x(i), y + 80, i, 18, muted, "middle")),
    ];
  };
  return {
    "local-search-index.svg": svg("哪些页面进入搜索结果？", "发布时原生索引共 71 条。按公开路由筛选后保留 50 篇文章和 2 个页面，去掉 13 个脚本、5 个样式和 1 个旧跳转。浏览器仅在非空查询时请求索引。", 528, [
      text(24, 79, "构建时  ·  Hexo + Kratos-Rebirth", 20, muted),
      box(24, 106, 432, ["local 生成原生索引，共 71 条"]),
      line(240, 156, 240, 180), line(128, 180, 352, 180),
      ...[128, 352].map(x => line(x, 180, x, 202, muted, false, true)),
      box(24, 210, 208, ["保留 52 条", "50 篇文章", "知识索引、伙伴页"], green),
      box(248, 210, 208, ["排除 19 条", "13 个 JS、5 个 CSS", "1 个旧跳转"], orange),
      line(128, 320, 128, 351, green, false, true),
      text(146, 342, "校验字段、唯一性与覆盖范围", 18, muted),
      box(24, 360, 432, ["search-index.json"], green),
      line(128, 410, 128, 462, muted, true, true), text(149, 436, "浏览器首次提交非空查询", 19, muted),
      box(24, 468, 432, ["本地匹配 → 排序 → 摘要与高亮"]),
    ]),
    "local-search-offsets.svg": svg("同为 5 个码元，位置却变了", "每格宽度表示一个 UTF-16 码元。连字从一格展开到两格，末尾数学粗体 A 从两格缩至一格，笑脸的区间从 [1,3) 移到 [2,4)。", 450, [
      text(24, 79, "原文  ·  横轴为 UTF-16 偏移", 20, muted),
      ...axis(102, [1, 2, 2], ["ﬁ", "😀", "𝐀"]),
      line(120, 199, 200, 253, green, true, true), line(280, 199, 360, 253, green, true, true),
      text(24, 228, "NFKC", 20, blue),
      ...axis(263, [2, 2, 1], ["fi", "😀", "A"]),
      text(24, 386, "命中 [2, 4)  →  回到原文 [1, 3)", 22, green),
      text(24, 421, "从左数，连字多占一格，末尾再少一格。", 19, muted),
    ]),
    "local-search-generation.svg": svg("两个查询只下载一次索引", "同一表单先搜 BFS 再搜 RAG。两次查询共用一个尚未完成的请求。索引就绪时，只有第二次查询的代次仍匹配，且输出节点必须仍连接到文档。", 505, [
      text(24, 78, "时间向下  ·  初始缓存为空", 20, muted),
      ...["BFS", "共享请求", "RAG"].flatMap((label, i) => {
        const x = 84 + i * 156;
        return [text(x, 123, label, 22, blue, "middle"), line(x, 148, x, 365, muted, true)];
      }),
      dot(84, 177), line(90, 177, 234, 177, blue, false, true), text(161, 158, "发起", 18, blue, "middle"),
      text(84, 204, "代次 1", 20, blue, "middle"),
      dot(396, 236), line(390, 236, 246, 236, blue, false, true), text(317, 217, "复用", 18, blue, "middle"),
      text(396, 263, "代次 2", 20, blue, "middle"),
      box(173, 272, 134, ["索引就绪"]),
      line(240, 322, 84, 365, muted, false, true), line(240, 322, 396, 365, muted, false, true),
      box(24, 374, 190, ["1 ≠ 2", "丢弃旧结果"], orange),
      box(266, 374, 190, ["2 = 2", "节点在时显示"], green),
      text(24, 482, "若已离页，两次查询都不能写入旧节点。", 19, muted),
    ]),
  };
}

function cstpFigures() {
  return {
    "cstp-comment-count.svg": svg("零条评论，还是没查到？", "同一批请求查询甲、乙两页。甲返回零、乙缺行时两页都显示零。如果乙返回负数，整批无效，两页都显示横线。换页后旧结果不写回。", 492, [
      box(24, 68, 432, ["请求甲、乙两页的评论数"]),
      line(240, 118, 240, 148, muted, false, true),
      text(258, 133, "响应类型为 unknown", 16, muted),
      box(24, 154, 432, ["检查整批记录", "路径有效且不重复，计数合法"]),
      line(240, 234, 240, 256), line(126, 256, 354, 256),
      ...[126, 354].map(center => line(center, 256, center, 279, muted, false, true)),
      box(24, 285, 204, ["甲为 0，乙缺行", "整批有效", "甲 0　乙 0"], green),
      box(252, 285, 204, ["甲为 0，乙为 −1", "整批无效", "甲 —　乙 —"], orange),
      ...[126, 354].map(center => line(center, 395, center, 426, muted, false, true)),
      box(24, 432, 432, ["只在当前视图仍有效时写入页面"]),
    ]),
    "cstp-mathml.svg": svg("同一条公式，两份阅读结果", "KaTeX 同时输出供视觉排版的 HTML 和包含表示树与原始 TeX 的 MathML。两种写法的可见公式都在，旧写法净化后丢失约束子树，新写法保留。", 516, [
      box(24, 64, 432, ["KaTeX 渲染议价目标"]),
      line(240, 114, 240, 138), line(126, 138, 354, 138),
      ...[126, 354].map(center => line(center, 138, center, 161, muted, false, true)),
      box(24, 167, 204, ["HTML", "可见排版"]),
      box(252, 167, 204, ["MathML", "表示树与原文"]),
      ...[126, 354].map(center => line(center, 247, center, 272, muted, false, true)),
      rect(24, 278, 432, 46, "#e5edf6", blue),
      text(240, 301, "同一套 DOMPurify 配置", 21, blue, "middle"),
      text(24, 359, "净化后", 19, muted),
      text(184, 359, "可见公式", 19, muted, "middle"),
      text(360, 359, "约束子树", 19, muted, "middle"),
      ...["旧写法", "新写法"].flatMap((label, index) => {
        const top = 378 + index * 62;
        return [
          rect(20, top, 440, 52),
          text(33, top + 26, label, 20),
          text(184, top + 26, "保留", 21, green, "middle"),
          text(360, top + 26, index === 0 ? "丢失" : "保留", 21, index === 0 ? orange : green, "middle"),
        ];
      }),
    ]),
  };
}

export function figures(): Record<string, string> {
  return {
    ...priorityFigures(),
    ...additionalFigures(),
    ...logicReviewFigures(),
    ...foaiFigures(),
    ...continuousNegotiationFigures(),
    ...localSearchFigures(),
    ...cstpFigures(),
  };
}

if (import.meta.main) {
  const check = process.argv.includes("--check");
  for (const [name, content] of Object.entries(figures())) {
    const output = path.join(root, "source/figures", name);
    if (check) {
      if (!fs.existsSync(output) || fs.readFileSync(output, "utf8") !== content) throw Error(`${name} differs: run node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON tools/generate-academic-figures.ts`);
    } else {
      fs.mkdirSync(path.dirname(output), { recursive: true });
      fs.writeFileSync(output, content);
    }
  }
  console.log(`${check ? "Verified" : "Generated"} ${Object.keys(figures()).length} academic SVG figures.`);
}
