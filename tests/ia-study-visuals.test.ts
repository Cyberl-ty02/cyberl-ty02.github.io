import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { assertContains } from "./assertions.ts";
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
    assertContains(auctionPost, "$v_A=3,v_B=8$");
    assertContains(auctionPost, "$\\{0,3,8,11\\}$");
    assert.deepStrictEqual(auctionValues, [3, 8]);
    assert.deepStrictEqual(auctionBids, [0, 3, 8, 11]);
    const split = tables(auctionPost).filter(table => table[0]![0] === "$a\\backslash b$");
    assert.strictEqual(split.length, 2);
    const matrix = auctionMatrix();
    matrix.forEach((row, i) => {
      const published = split.flatMap(table => table[i + 1]!.slice(1).map(cell => {
        const match = cell.match(/^\$\((-?\d+),(-?\d+)\)\$$/)!;
        return [Number(match[1]), Number(match[2])];
      }));
      assert.deepStrictEqual(row.map(cell => cell.utilities), published);
    });
    const responseTables = tables(auctionPost).filter(table => table[0]![0] === "对方报价");
    assert.strictEqual(responseTables.length, 2);
    responseTables.forEach((table, player) => table.slice(1).forEach((row, i) => {
      const published = row[1]!.split("、").map(Number);
      const computed = player === 0
        ? matrix.flatMap((r, j) => r[i]!.rowBest ? [auctionBids[j]] : [])
        : matrix[i]!.flatMap(cell => cell.colBest ? [cell.b] : []);
      assert.deepStrictEqual(computed, published);
    }));
    const profiles = matrix.flat().filter(cell => cell.ne).map(cell => [cell.a, cell.b]);
    assert.deepStrictEqual(profiles, [[0, 3], [0, 8], [0, 11], [3, 8], [3, 11], [8, 0], [8, 3], [8, 11], [11, 0], [11, 3]]);
    assert.deepStrictEqual(matrix.flat().filter(cell => cell.ef).map(cell => [cell.a, cell.b]), [[3, 8], [3, 11], [8, 11]]);
  });

  test("enumerates all deviations under each priority rule, including zero-utility and losing outcomes", () => {
    const oracle = (a: number, b: number, priority: "A" | "B") =>
      b > a || (b === a && priority === "B") ? [0, 8 - a] : [3 - b, 0];
    for (const priority of ["A", "B"] as const) {
      const matrix = auctionMatrix(priority);
      for (const row of matrix) for (const cell of row) {
        assert.deepStrictEqual(cell.utilities, oracle(cell.a, cell.b, priority));
        const aBest = auctionBids.every(bid => oracle(bid, cell.b, priority)[0]! <= cell.utilities[0]!);
        const bBest = auctionBids.every(bid => oracle(cell.a, bid, priority)[1]! <= cell.utilities[1]!);
        assert.deepStrictEqual([cell.rowBest, cell.colBest, cell.ne], [aBest, bBest, aBest && bBest]);
        assert.strictEqual(cell.ef, cell.winner === "B" && cell.a >= 3 && cell.a <= 8);
        assert.deepStrictEqual(cell.utilities.map((own, i) => own >= cell.swapped[i]!), cell.winner === "A" ? [cell.b <= 3, cell.b >= 8] : [cell.a >= 3, cell.a <= 8]);
      }
    }
    const alternate = auctionMatrix("B").flat();
    assert.strictEqual(alternate.filter(cell => cell.ne).length, 12);
    assert.deepStrictEqual(alternate.filter(cell => cell.ef).map(cell => [cell.a, cell.b]), [[3, 3], [3, 8], [3, 11], [8, 8], [8, 11]]);
    const highAuction = auctionOutcome(8, 3, "A");
    assert.strictEqual(highAuction.winner, "A");
    assert.strictEqual(highAuction.payment, 3);
    assert.deepStrictEqual(highAuction.utilities, [0, 0]);
    assert.strictEqual(highAuction.ef, false);
    const lowA = auctionOutcome(5, 5, "A");
    assert.deepStrictEqual(lowA.utilities, [-2, 0]);
    assert.strictEqual(lowA.ef, false);
    const lowB = auctionOutcome(5, 5, "B");
    assert.deepStrictEqual(lowB.utilities, [0, 3]);
    assert.strictEqual(lowB.ef, true);
  });

  test("the new SVG uses all computed marks and leaves the existing figure set intact", () => {
    const drawing = figures()["auction-equilibrium-matrix.svg"]!;
    const matrix = auctionMatrix().flat();
    assert.strictEqual((drawing.match(/>★(?: ◆)?<\/text>/g) ?? []).length, matrix.filter(cell => cell.ne).length);
    assert.strictEqual((drawing.match(/>★ ◆<\/text>/g) ?? []).length, matrix.filter(cell => cell.ne && cell.ef).length);
    assertContains(drawing, "赢家付对手报价");
    assertContains(auctionPost, "/figures/auction-equilibrium-matrix.svg");
    assertContains(auctionPost, "/figures/sequential-auction-decision-tree.svg");
  });

  test("derives the distributions from the published tables and checks all 121 strategies by event enumeration", () => {
    const sourceTables = tables(auctionPost);
    const first = sourceTables.find(table => table[0]![0] === "$Y_1$")!;
    const firstMass = first[0]!.slice(1).map((bid, i) => [Number(bid), Math.round(100 * Number(first[1]![i + 1]))]);
    const second = sourceTables.find(table => table[0]![0] === "$k$")!;
    const secondMass = second[0]!.slice(1).map((bid, i) => [Number(bid), Math.round(100 * Number(second[1]![i + 1]))]);
    assert.deepStrictEqual(firstRoundMass.map(([bid, probability]) => [bid, probability]), firstMass);
    assert.deepStrictEqual(auctionMass.map(([bid, probability]) => [bid, probability]), secondMass);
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
      assert.strictEqual(d.value10000, total);
      assert.deepStrictEqual(d.paths10000, paths);
      assert.strictEqual(paths.reduce((sum, value) => sum + value), 10000);
      assert.strictEqual(d.conditional100, secondMass.reduce((sum, [y, p]) => sum + (b2 > y! ? (9 - b2) * p! : 0), 0));
      observed.push(d);
    }
    const optima = observed.filter(row => row.value10000 === Math.max(...observed.map(row => row.value10000)));
    assert.deepStrictEqual(sequentialOptima(), optima);
    assert.strictEqual(optima.length, 1);
    const optimum = optima[0]!;
    assert.strictEqual(optimum.b1, 2);
    assert.strictEqual(optimum.b2, 6);
    assert.strictEqual(optimum.conditional100, 210);
    assert.strictEqual(optimum.value10000, 40600);
    assert.deepStrictEqual(optimum.paths10000, [4000, 4200, 1800]);
    const zeroBids = sequentialAuction(0, 0);
    assert.strictEqual(zeroBids.value10000, 0);
    assert.strictEqual(zeroBids.conditional100, 0);
    assert.deepStrictEqual(zeroBids.paths10000, [0, 0, 10000]);
    const highBids = sequentialAuction(10, 10);
    assert.strictEqual(highBids.value10000, -10000);
    assert.strictEqual(highBids.conditional100, -100);
    assert.deepStrictEqual(highBids.paths10000, [10000, 0, 0]);
  });

  test("computes every rule from the three public profiles, preserving raw ties before fixed-order selection", () => {
    const publicProfiles: VotingProfile[] = tables(votingPost)
      .filter(table => table[0]![0] === "人数" &&
        table.slice(1).every(row => (row[1]?.match(/[A-D]/g) ?? []).length === 3))
      .map(table =>
        table.slice(1).map(row => [Number(row[0]), row[1]!.match(/[ABC]/g)!] as const));
    assert.deepStrictEqual(votingProfiles.map(profile => profile.groups), publicProfiles);
    const expected = [
      { plurality: [5, 4, 3], copeland: [-2, 2, 0], borda: [22, 28, 22], winners: ["A", "B", "B"], condorcet: "B" },
      { plurality: [4, 6, 5], copeland: [0, 0, 0], borda: [28, 31, 31], winners: ["B", "A", "B"], condorcet: undefined },
      { plurality: [7, 6, 0], copeland: [2, 0, -2], borda: [29, 32, 17], winners: ["A", "A", "B"], condorcet: "A" },
    ];
    votingProfiles.forEach((profile, i) => {
      const ballots = profile.groups.flatMap(([count, order]) => Array.from({ length: count }, () => order));
      for (const [j, rule] of votingRules.entries()) {
        const d = votingOutcome(profile.groups, rule);
        assert.deepStrictEqual(d.scores.map(row => row[rule]), expected[i]![rule]);
        assert.strictEqual(d.winner, expected[i]!.winners[j]!);
        assert.strictEqual(d.scores.find(row => row.condorcet)?.name, expected[i]!.condorcet);
        for (const a of ["A", "B", "C"]) for (const b of ["A", "B", "C"].filter(name => name !== a)) {
          assert.strictEqual(d.majority(a, b), ballots.filter(order => order.indexOf(a as "A") < order.indexOf(b as "A")).length);
        }
        assert.strictEqual(d.scores.reduce((sum, row) => sum + row.copeland, 0), 0);
        assert.strictEqual(d.scores.reduce((sum, row) => sum + row.borda, 0), ballots.length * 6);
      }
    });
    assert.deepStrictEqual(votingOutcome(votingProfiles[1].groups, "copeland").ranks, [["A", "B", "C"]]);
    assert.deepStrictEqual(votingOutcome(votingProfiles[1].groups, "borda").ranks, [["B", "C"], ["A"]]);
    assert.deepStrictEqual(votingOutcome(votingProfiles[0].groups, "borda").ranks, [["B"], ["A", "C"]]);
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
      assert.strictEqual(root.querySelectorAll(".study-controls").length, 1);
      assertContains(root.textContent, "静态计算仍保留");
    }
  });

  test("changes priority, calculates the selected payment, toggles independent markings and restores the original case", () => {
    const { root, dom, input, text } = widget("auction-matrix");
    const [priority, a, b] = root.querySelectorAll("select");
    assertContains(text(), "10 个纯策略 NE，3 个 EF，交集 3 个");
    assert.strictEqual(root.querySelectorAll(".study-ne").length, 10);
    assert.strictEqual(root.querySelectorAll(".study-ef").length, 3);
    assert.ok(root.querySelectorAll("[data-row-best]").length > 0);
    assert.ok(root.querySelectorAll("[data-column-best]").length > 0);
    input(priority!, "B 优先");
    assertContains(text(), "12 个纯策略 NE，5 个 EF，交集 5 个");
    input(a!, "3"); input(b!, "3");
    assertContains(text(), "B 获胜，支付 3；收益 (0,5)；是 NE，是 EF");
    const marks = [...root.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')];
    marks.forEach(control => { control.checked = false; });
    marks[4]!.checked = true;
    marks[4]!.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    assert.strictEqual(root.querySelectorAll(".study-ne").length, 5);
    assert.strictEqual(root.querySelectorAll(".study-ef").length, 5);
    assert.strictEqual(root.querySelector("[data-row-best]"), null);
    assert.strictEqual(root.querySelector("[data-column-best]"), null);
    root.querySelector<HTMLButtonElement>('button[aria-label^="A 报价 11，B 报价 11"]')!.click();
    assertContains(text(), "B 获胜，支付 11；收益 (0,-3)；不是 NE，不是 EF");
    const reset = [...root.querySelectorAll("button")].find(button => button.textContent === "恢复原始案例")!;
    reset.click();
    assert.strictEqual(priority!.selectedIndex, 0);
    assert.deepStrictEqual([a!.value, b!.value], ["3", "8"]);
    assert.strictEqual(marks.every(control => control.checked), true);
    assert.strictEqual(root.querySelectorAll('[aria-pressed="true"]').length, 1);
  });

  test("keeps current conditional utility separate from V2 at both boundaries and resets to the unique optimum", () => {
    const { root, input, text } = widget("sequential-auction");
    const [first, second] = root.querySelectorAll("input");
    assertContains(text(), "EU(2,6)=4.06");
    assertContains(text(), "第二轮赢 42.00%");
    input(first!, "0"); input(second!, "0");
    assertContains(text(), "U₂(0)=0.00；优化后的续局值 V₂=2.10");
    assertContains(text(), "EU(0,0)=0.00");
    input(first!, "10"); input(second!, "10");
    assertContains(text(), "U₂(10)=-1.00");
    assertContains(text(), "EU(10,10)=-1.00");
    root.querySelector("button")!.click();
    assert.deepStrictEqual([first!.value, second!.value], ["2", "6"]);
    assertContains(text(), "EU(2,6)=4.06");
  });

  test("preserves raw ties, fixed-order winners and negative Copeland bars when profiles and rules change", () => {
    const { root, input, text } = widget("voting");
    const [profile, rule] = root.querySelectorAll("select");
    assertContains(text(), "原始排序：A = B = C");
    assertContains(text(), "赢家：A");
    assertContains(text(), "Condorcet 赢家：不存在");
    input(rule!, "Borda");
    assertContains(text(), "原始领先并列：B、C");
    assertContains(text(), "赢家：B");
    input(profile!, votingProfiles[2].label);
    input(rule!, "Copeland");
    assertContains(text(), "Condorcet 赢家：A");
    const negative = root.querySelector('rect[data-score="-2"]')!;
    const positive = root.querySelector('rect[data-score="2"]')!;
    assert.ok(Number(negative.getAttribute("x")) < Number(positive.getAttribute("x")));
    assert.ok(Number(negative.getAttribute("width")) > 0);
    assertContains(root.querySelectorAll("tbody")[1]!.textContent, "-2");
    root.querySelector("button")!.click();
    assert.deepStrictEqual([profile!.selectedIndex, rule!.selectedIndex], [1, 1]);
    assertContains(text(), "原始排序：A = B = C");
  });
});
