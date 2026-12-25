import { describe, test } from "node:test";
import { expect } from "./expect.ts";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);

import { enhanceStudy } from "../frontend/study-explorers.ts";
import {
  auctionBids, auctionMass, auctionMatrix, auctionOutcome, auctionValues,
  firstRoundMass, sequentialAuction, sequentialOptima, votingOutcome, votingProfiles, votingRules,
} from "../frontend/ia-study-models.ts";
import type { VotingProfile } from "../frontend/ia-study-models.ts";
import { figures } from "../tools/generate-academic-figures.ts";
import { readText } from "../tools/runtime-io.ts";

const { JSDOM } = require("jsdom") as {
  JSDOM: new (html: string) => { window: Window & typeof globalThis };
};
const auctionPost = await readText(new URL(
  "../source/_posts/auction-mechanisms-equilibrium-sequential-decisions/auction-mechanisms-equilibrium-sequential-decisions.md", import.meta.url,
));
const votingPost = await readText(new URL(
  "../source/_posts/voting-social-choice-theory/voting-social-choice-theory.md", import.meta.url,
));

function tables(source: string) {
  return [...source.matchAll(/(?:^\|.*\|\n)+/gm)].map(match =>
    match[0].trim().split("\n").filter((_, i) => i !== 1)
      .map(row => row.slice(1, -1).split("|").map(cell => cell.trim())));
}

describe("IA models stay tied to the published original examples", () => {
  test("reproduces both split payoff tables and all published best responses", () => {
    expect(auctionPost).toContain("$v_A=3,v_B=8$");
    expect(auctionPost).toContain("$\\{0,3,8,11\\}$");
    expect(auctionValues).toEqual([3, 8]);
    expect(auctionBids).toEqual([0, 3, 8, 11]);
    const split = tables(auctionPost).filter(table => table[0]![0] === "$a\\backslash b$");
    expect(split).toHaveLength(2);
    const matrix = auctionMatrix();
    matrix.forEach((row, i) => {
      const published = split.flatMap(table => table[i + 1]!.slice(1).map(cell => {
        const match = cell.match(/^\$\((-?\d+),(-?\d+)\)\$$/)!;
        return [Number(match[1]), Number(match[2])];
      }));
      expect(row.map(cell => cell.utilities)).toEqual(published);
    });
    const responseTables = tables(auctionPost).filter(table => table[0]![0] === "对方报价");
    expect(responseTables).toHaveLength(2);
    responseTables.forEach((table, player) => table.slice(1).forEach((row, i) => {
      const published = row[1]!.split("、").map(Number);
      const computed = player === 0
        ? matrix.flatMap((r, j) => r[i]!.rowBest ? [auctionBids[j]] : [])
        : matrix[i]!.flatMap(cell => cell.colBest ? [cell.b] : []);
      expect(computed).toEqual(published);
    }));
    const profiles = matrix.flat().filter(cell => cell.ne).map(cell => [cell.a, cell.b]);
    expect(profiles).toEqual([[0, 3], [0, 8], [0, 11], [3, 8], [3, 11], [8, 0], [8, 3], [8, 11], [11, 0], [11, 3]]);
    expect(matrix.flat().filter(cell => cell.ef).map(cell => [cell.a, cell.b]))
      .toEqual([[3, 8], [3, 11], [8, 11]]);
  });

  test("enumerates all deviations under each priority rule, including zero-utility and losing outcomes", () => {
    const oracle = (a: number, b: number, priority: "A" | "B") =>
      b > a || (b === a && priority === "B") ? [0, 8 - a] : [3 - b, 0];
    for (const priority of ["A", "B"] as const) {
      const matrix = auctionMatrix(priority);
      for (const row of matrix) for (const cell of row) {
        expect(cell.utilities).toEqual(oracle(cell.a, cell.b, priority));
        const aBest = auctionBids.every(bid => oracle(bid, cell.b, priority)[0]! <= cell.utilities[0]!);
        const bBest = auctionBids.every(bid => oracle(cell.a, bid, priority)[1]! <= cell.utilities[1]!);
        expect([cell.rowBest, cell.colBest, cell.ne]).toEqual([aBest, bBest, aBest && bBest]);
        expect(cell.ef).toBe(cell.winner === "B" && cell.a >= 3 && cell.a <= 8);
        expect(cell.utilities.map((own, i) => own >= cell.swapped[i]!)).toEqual(
          cell.winner === "A" ? [cell.b <= 3, cell.b >= 8] : [cell.a >= 3, cell.a <= 8],
        );
      }
    }
    const alternate = auctionMatrix("B").flat();
    expect(alternate.filter(cell => cell.ne)).toHaveLength(12);
    expect(alternate.filter(cell => cell.ef).map(cell => [cell.a, cell.b]))
      .toEqual([[3, 3], [3, 8], [3, 11], [8, 8], [8, 11]]);
    expect(auctionOutcome(8, 3, "A")).toMatchObject({ winner: "A", payment: 3, utilities: [0, 0], ef: false });
    expect(auctionOutcome(5, 5, "A")).toMatchObject({ utilities: [-2, 0], ef: false });
    expect(auctionOutcome(5, 5, "B")).toMatchObject({ utilities: [0, 3], ef: true });
  });

  test("the new SVG uses all computed marks and leaves the existing figure set intact", () => {
    const drawing = figures()["auction-equilibrium-matrix.svg"]!;
    const matrix = auctionMatrix().flat();
    expect((drawing.match(/>★(?: ◆)?<\/text>/g) ?? []).length).toBe(matrix.filter(cell => cell.ne).length);
    expect((drawing.match(/>★ ◆<\/text>/g) ?? []).length).toBe(matrix.filter(cell => cell.ne && cell.ef).length);
    expect(drawing).toContain("赢家付对手报价");
    expect(auctionPost).toContain("/figures/auction-equilibrium-matrix.svg");
    expect(auctionPost).toContain("/figures/sequential-auction-decision-tree.svg");
  });

  test("derives the distributions from the published tables and checks all 121 strategies by event enumeration", () => {
    const sourceTables = tables(auctionPost);
    const first = sourceTables.find(table => table[0]![0] === "$Y_1$")!;
    const firstMass = first[0]!.slice(1).map((bid, i) => [Number(bid), Math.round(100 * Number(first[1]![i + 1]))]);
    const second = sourceTables.find(table => table[0]![0] === "$k$")!;
    const secondMass = second[0]!.slice(1).map((bid, i) => [Number(bid), Math.round(100 * Number(second[1]![i + 1]))]);
    expect<number[][]>(firstRoundMass.map(([bid, probability]) => [bid, probability])).toEqual(firstMass);
    expect<number[][]>(auctionMass.map(([bid, probability]) => [bid, probability])).toEqual(secondMass);
    const observed: ReturnType<typeof sequentialAuction>[] = [];
    for (let b1 = 0; b1 <= 10; b1++) for (let b2 = 0; b2 <= 10; b2++) {
      const paths = [0, 0, 0];
      let total = 0;
      for (const [y1, p1] of firstMass) for (const [y2, p2] of secondMass) {
        const path = b1 > y1! ? 0 : b2 > y2! ? 1 : 2;
        const probability = p1! * p2!;
        paths[path]! += probability;
        total += probability * (path === 0 ? 9 - b1 : path === 1 ? 9 - b2 : 0);
      }
      const d = sequentialAuction(b1, b2);
      expect(d.value10000).toBe(total);
      expect(d.paths10000).toEqual(paths);
      expect(paths.reduce((sum, value) => sum + value)).toBe(10000);
      expect(d.conditional100).toBe(secondMass.reduce((sum, [y, p]) => sum + (b2 > y! ? (9 - b2) * p! : 0), 0));
      observed.push(d);
    }
    const optima = observed.filter(row => row.value10000 === Math.max(...observed.map(row => row.value10000)));
    expect(sequentialOptima()).toEqual(optima);
    expect(optima).toEqual([expect.objectContaining({
      b1: 2, b2: 6, conditional100: 210, value10000: 40600, paths10000: [4000, 4200, 1800],
    })]);
    expect(sequentialAuction(0, 0)).toMatchObject({ value10000: 0, conditional100: 0, paths10000: [0, 0, 10000] });
    expect(sequentialAuction(10, 10)).toMatchObject({ value10000: -10000, conditional100: -100, paths10000: [10000, 0, 0] });
  });

  test("computes every rule from the three public profiles, preserving raw ties before fixed-order selection", () => {
    const publicProfiles: VotingProfile[] = tables(votingPost)
      .filter(table => table[0]![0] === "人数" &&
        table.slice(1).every(row => (row[1]?.match(/[A-D]/g) ?? []).length === 3))
      .map(table =>
        table.slice(1).map(row => [Number(row[0]), row[1]!.match(/[ABC]/g)!] as const));
    expect<readonly VotingProfile[]>(votingProfiles.map(profile => profile.groups)).toEqual(publicProfiles);
    const expected = [
      { plurality: [5, 4, 3], copeland: [-2, 2, 0], borda: [22, 28, 22], winners: ["A", "B", "B"], condorcet: "B" },
      { plurality: [4, 6, 5], copeland: [0, 0, 0], borda: [28, 31, 31], winners: ["B", "A", "B"], condorcet: undefined },
      { plurality: [7, 6, 0], copeland: [2, 0, -2], borda: [29, 32, 17], winners: ["A", "A", "B"], condorcet: "A" },
    ];
    votingProfiles.forEach((profile, i) => {
      const ballots = profile.groups.flatMap(([count, order]) => Array.from({ length: count }, () => order));
      for (const [j, rule] of votingRules.entries()) {
        const d = votingOutcome(profile.groups, rule);
        expect(d.scores.map(row => row[rule])).toEqual(expected[i]![rule]);
        expect(d.winner).toBe(expected[i]!.winners[j]!);
        expect(d.scores.find(row => row.condorcet)?.name).toBe(expected[i]!.condorcet);
        for (const a of ["A", "B", "C"]) for (const b of ["A", "B", "C"].filter(name => name !== a)) {
          expect(d.majority(a, b)).toBe(ballots.filter(order => order.indexOf(a as "A") < order.indexOf(b as "A")).length);
        }
        expect(d.scores.reduce((sum, row) => sum + row.copeland, 0)).toBe(0);
        expect(d.scores.reduce((sum, row) => sum + row.borda, 0)).toBe(ballots.length * 6);
      }
    });
    expect(votingOutcome(votingProfiles[1].groups, "copeland").ranks).toEqual([["A", "B", "C"]]);
    expect(votingOutcome(votingProfiles[1].groups, "borda").ranks).toEqual([["B", "C"], ["A"]]);
    expect(votingOutcome(votingProfiles[0].groups, "borda").ranks).toEqual([["B"], ["A", "C"]]);
  });
});

describe("IA controls and retained fallbacks", () => {
  function widget(name: string) {
    const dom = new JSDOM("<details open><summary>探索器</summary><p>静态计算仍保留</p></details>");
    const root = dom.window.document.querySelector("details")!;
    root.dataset.studyVisual = name;
    enhanceStudy(root);
    const input = (control: HTMLInputElement | HTMLSelectElement, value: string) => {
      control.value = value;
      control.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    };
    return { root, dom, input, text: () => root.querySelector("output")!.textContent! };
  }

  test("all eleven renderers mount once and retain static text", () => {
    for (const name of [
      "bayes", "entropy", "knn", "mlp", "logic-connectives", "alpha-beta",
      "search-stepper", "search-complexity",
      "auction-matrix", "sequential-auction", "voting",
    ]) {
      const { root } = widget(name);
      enhanceStudy(root);
      expect(root.querySelectorAll(".study-controls")).toHaveLength(1);
      expect(root.textContent).toContain("静态计算仍保留");
    }
  });

  test("changes priority, calculates the selected payment, toggles independent markings and restores the original case", () => {
    const { root, dom, input, text } = widget("auction-matrix");
    const [priority, a, b] = root.querySelectorAll("select");
    expect(text()).toContain("10 个纯策略 NE，3 个 EF，交集 3 个");
    expect(root.querySelectorAll(".study-ne")).toHaveLength(10);
    expect(root.querySelectorAll(".study-ef")).toHaveLength(3);
    expect(root.querySelectorAll("[data-row-best]").length).toBeGreaterThan(0);
    expect(root.querySelectorAll("[data-column-best]").length).toBeGreaterThan(0);
    input(priority!, "B 优先");
    expect(text()).toContain("12 个纯策略 NE，5 个 EF，交集 5 个");
    input(a!, "3"); input(b!, "3");
    expect(text()).toContain("B 获胜，支付 3；收益 (0,5)；是 NE，是 EF");
    const marks = [...root.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')];
    marks.forEach(control => { control.checked = false; });
    marks[4]!.checked = true;
    marks[4]!.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    expect(root.querySelectorAll(".study-ne")).toHaveLength(5);
    expect(root.querySelectorAll(".study-ef")).toHaveLength(5);
    expect(root.querySelector("[data-row-best]")).toBeNull();
    expect(root.querySelector("[data-column-best]")).toBeNull();
    root.querySelector<HTMLButtonElement>('button[aria-label^="A 报价 11，B 报价 11"]')!.click();
    expect(text()).toContain("B 获胜，支付 11；收益 (0,-3)；不是 NE，不是 EF");
    const reset = [...root.querySelectorAll("button")].find(button => button.textContent === "恢复原始案例")!;
    reset.click();
    expect(priority!.selectedIndex).toBe(0);
    expect([a!.value, b!.value]).toEqual(["3", "8"]);
    expect(marks.every(control => control.checked)).toBe(true);
    expect(root.querySelectorAll('[aria-pressed="true"]')).toHaveLength(1);
  });

  test("keeps current conditional utility separate from V2 at both boundaries and resets to the unique optimum", () => {
    const { root, input, text } = widget("sequential-auction");
    const [first, second] = root.querySelectorAll("input");
    expect(text()).toContain("EU(2,6)=4.06");
    expect(text()).toContain("第二轮赢 42.00%");
    input(first!, "0"); input(second!, "0");
    expect(text()).toContain("U₂(0)=0.00；优化后的续局值 V₂=2.10");
    expect(text()).toContain("EU(0,0)=0.00");
    input(first!, "10"); input(second!, "10");
    expect(text()).toContain("U₂(10)=-1.00");
    expect(text()).toContain("EU(10,10)=-1.00");
    root.querySelector("button")!.click();
    expect([first!.value, second!.value]).toEqual(["2", "6"]);
    expect(text()).toContain("EU(2,6)=4.06");
  });

  test("preserves raw ties, fixed-order winners and negative Copeland bars when profiles and rules change", () => {
    const { root, input, text } = widget("voting");
    const [profile, rule] = root.querySelectorAll("select");
    expect(text()).toContain("原始排序：A = B = C");
    expect(text()).toContain("赢家：A");
    expect(text()).toContain("Condorcet 赢家：不存在");
    input(rule!, "Borda");
    expect(text()).toContain("原始领先并列：B、C");
    expect(text()).toContain("赢家：B");
    input(profile!, votingProfiles[2].label);
    input(rule!, "Copeland");
    expect(text()).toContain("Condorcet 赢家：A");
    const negative = root.querySelector('rect[data-score="-2"]')!;
    const positive = root.querySelector('rect[data-score="2"]')!;
    expect(Number(negative.getAttribute("x"))).toBeLessThan(Number(positive.getAttribute("x")));
    expect(Number(negative.getAttribute("width"))).toBeGreaterThan(0);
    expect(root.querySelectorAll("tbody")[1]!.textContent).toContain("-2");
    root.querySelector("button")!.click();
    expect([profile!.selectedIndex, rule!.selectedIndex]).toEqual([1, 1]);
    expect(text()).toContain("原始排序：A = B = C");
  });
});
