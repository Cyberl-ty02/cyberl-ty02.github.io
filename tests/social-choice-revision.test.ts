import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { assertContains } from "./assertions.ts";
import { readText } from "../tools/runtime-io.ts";

type TenthsProfile = readonly [number, number];
type Shares = readonly [number, number];

function allocateTenths(x1: number, x2: number): Shares {
  return x1 <= x2 ? [x1, 10 - x2] : [0, 0];
}

function pureNashAt(x1: number, x2: number): boolean {
  const current = allocateTenths(x1, x2);
  for (let alternative = 0; alternative <= 10; alternative += 1) {
    if (allocateTenths(alternative, x2)[0] > current[0]) return false;
    if (allocateTenths(x1, alternative)[1] > current[1]) return false;
  }
  return true;
}

function envyFreeAt(x1: number, x2: number): boolean {
  const [shareA, shareB] = allocateTenths(x1, x2);
  return shareA === shareB;
}

function paretoEfficientOnTenthsGrid(x1: number, x2: number): boolean {
  const current = allocateTenths(x1, x2);
  for (let left = 0; left <= 10; left += 1) {
    for (let right = 0; right <= 10; right += 1) {
      const candidate = allocateTenths(left, right);
      const weaklyBetter = candidate[0] >= current[0] && candidate[1] >= current[1];
      const strictlyBetter = candidate[0] > current[0] || candidate[1] > current[1];
      if (weaklyBetter && strictlyBetter) return false;
    }
  }
  return true;
}

const SINGLE_PIE_CASES: readonly {
  profile: TenthsProfile;
  shares: Shares;
  pureNE: boolean;
  paretoEfficient: boolean;
  envyFree: boolean;
}[] = [
  { profile: [0, 0], shares: [0, 10], pureNE: true, paretoEfficient: true, envyFree: false },
  { profile: [0, 10], shares: [0, 0], pureNE: false, paretoEfficient: false, envyFree: true },
  { profile: [10, 0], shares: [0, 0], pureNE: true, paretoEfficient: false, envyFree: true },
  { profile: [10, 10], shares: [10, 0], pureNE: true, paretoEfficient: true, envyFree: false },
  { profile: [5, 5], shares: [5, 5], pureNE: true, paretoEfficient: true, envyFree: true },
  { profile: [4, 6], shares: [4, 4], pureNE: false, paretoEfficient: false, envyFree: true },
  { profile: [4, 4], shares: [4, 6], pureNE: true, paretoEfficient: true, envyFree: false },
  { profile: [6, 4], shares: [0, 0], pureNE: false, paretoEfficient: false, envyFree: true },
];

type Candidate = "A" | "B" | "C" | "D";
const FOUR_CANDIDATES: readonly Candidate[] = ["A", "B", "C", "D"];

function bordaFourScore(ballots: readonly (readonly Candidate[])[]): Record<Candidate, number> {
  const scores: Record<Candidate, number> = { A: 0, B: 0, C: 0, D: 0 };
  for (const ballot of ballots) {
    ballot.forEach((candidate, index) => {
      scores[candidate] += 4 - index;
    });
  }
  return scores;
}

function pairwiseVotes(
  ballots: readonly (readonly Candidate[])[],
  left: Candidate,
  right: Candidate,
): number {
  return ballots.filter(ballot => ballot.indexOf(left) < ballot.indexOf(right)).length;
}

describe("single-pie negotiation revision cases", () => {
  test("checks every published profile and all boundary properties", () => {
    for (const item of SINGLE_PIE_CASES) {
      const [x1, x2] = item.profile;
      assert.deepStrictEqual(allocateTenths(x1, x2), item.shares);
      assert.strictEqual(pureNashAt(x1, x2), item.pureNE);
      assert.strictEqual(paretoEfficientOnTenthsGrid(x1, x2), item.paretoEfficient);
      assert.strictEqual(envyFreeAt(x1, x2), item.envyFree);
    }
  });

  test("enumerates all 121 tenths profiles against the analytic classification", () => {
    for (let x1 = 0; x1 <= 10; x1 += 1) {
      for (let x2 = 0; x2 <= 10; x2 += 1) {
        const expectedNE = x1 === x2 || (x1 === 10 && x2 === 0);
        const expectedEnvyFree = x1 > x2 || x1 + x2 === 10;
        assert.strictEqual(pureNashAt(x1, x2), expectedNE);
        assert.strictEqual(paretoEfficientOnTenthsGrid(x1, x2), x1 === x2);
        assert.strictEqual(envyFreeAt(x1, x2), expectedEnvyFree);
      }
    }
  });

  test("checks the abstract tit-for-tat target in exact tenths", () => {
    const utilityB = (y1: number, y2: number) => 5 * y1 + 3 * y2;
    const previousOwn = utilityB(6, 10);
    const opponentBefore = utilityB(4, 0);
    const opponentAfter = utilityB(6, 0);
    const concession = opponentAfter - opponentBefore;
    assert.deepStrictEqual([previousOwn, opponentBefore, opponentAfter, concession], [60, 20, 30, 10]);
    const target = previousOwn - concession;
    assert.strictEqual(target, 50);

    const candidates = [
      [7, 5],
      [8, 3],
      [6, 7],
    ] as const;
    assert.deepStrictEqual(candidates.map(([y1, y2]) => utilityB(y1, y2)), [50, 49, 51]);
    assert.deepStrictEqual(candidates.map(([y1, y2]) =>
      y1 >= 0 && y1 <= 10 && y2 >= 0 && y2 <= 10
    ), [true, true, true]);
  });
});

describe("voting revision cases", () => {
  test("checks the four-candidate Borda total and fixed tie order", () => {
    const ballots: readonly (readonly Candidate[])[] = [
      ["A", "B", "C", "D"],
      ["A", "B", "C", "D"],
      ["B", "C", "D", "A"],
      ["B", "C", "D", "A"],
      ["C", "D", "A", "B"],
      ["D", "A", "B", "C"],
    ];
    const scores = bordaFourScore(ballots);
    assert.deepStrictEqual(scores, { A: 15, B: 17, C: 15, D: 13 });
    assert.strictEqual(Object.values(scores).reduce((sum, score) => sum + score, 0), 60);
    assert.strictEqual(ballots.length * (1 + 2 + 3 + 4), 60);
    assert.strictEqual([...FOUR_CANDIDATES].sort((left, right) =>
      scores[right] - scores[left] || FOUR_CANDIDATES.indexOf(left) - FOUR_CANDIDATES.indexOf(right)
    )[0], "B");
  });

  test("checks the four-candidate pairwise cycle and absence of a Condorcet winner", () => {
    const ballots: readonly (readonly Candidate[])[] = [
      ["A", "B", "C", "D"],
      ["B", "C", "D", "A"],
      ["C", "D", "A", "B"],
    ];
    const pair = (left: Candidate, right: Candidate) =>
      [pairwiseVotes(ballots, left, right), pairwiseVotes(ballots, right, left)] as const;
    assert.deepStrictEqual(pair("A", "B"), [2, 1]);
    assert.deepStrictEqual(pair("B", "C"), [2, 1]);
    assert.deepStrictEqual(pair("C", "A"), [2, 1]);
    assert.deepStrictEqual(pair("D", "A"), [2, 1]);
    assert.deepStrictEqual(pair("B", "D"), [2, 1]);
    assert.deepStrictEqual(pair("C", "D"), [3, 0]);

    const condorcetWinners = FOUR_CANDIDATES.filter(candidate =>
      FOUR_CANDIDATES.filter(other => other !== candidate)
        .every(other => pairwiseVotes(ballots, candidate, other) >
          pairwiseVotes(ballots, other, candidate)));
    assert.deepStrictEqual(condorcetWinners, []);
  });

  test("checks the ballot-stripping pruning example for every reported order", () => {
    const baseFirstPlace: Record<"A" | "B" | "C", number> = { A: 0, B: 2, C: 1 };
    const rankings = ["ABC", "ACB", "BAC", "BCA", "CAB", "CBA"] as const;
    const winners: string[] = [];
    for (const ranking of rankings) {
      const scores = { ...baseFirstPlace };
      scores[ranking[0] as keyof typeof scores] += 1;
      const candidates: ("A" | "B" | "C")[] = ["A", "B", "C"];
      const winner = candidates.sort((left, right) =>
        scores[right] - scores[left] || left.localeCompare(right))[0]!;
      winners.push(winner);
      assert.notStrictEqual(winner, "C");
    }
    assert.deepStrictEqual(winners, ["B", "B", "B", "B", "B", "B"]);
    assert.strictEqual(Math.max(baseFirstPlace.C + 1, 0), 2);
    assert.strictEqual(baseFirstPlace.B, 2);
  });
});

describe("revision article and index contracts", () => {
  test("keeps published examples, quick-review links, and Lean references aligned", async () => {
    const negotiation = await readText(
      "source/_posts/negotiation-fairness-bargaining/negotiation-fairness-bargaining.md",
    );
    assertContains(negotiation, "| $(0.4,0.6)$ | $(0.4,0.4)$ | 否 | 否 | 是 |");
    assertContains(negotiation, "T_B^{\\mathrm{next}}=6-1=5");
    assertContains(negotiation, "proofs/CyberlProofs/SocialChoice.lean");
    let tableWrapperOpen = false;
    let wrappedTables = 0;
    for (const line of negotiation.split(/\r?\n/u)) {
      if (line.startsWith('<div class="study-table-scroll"')) {
        tableWrapperOpen = true;
        wrappedTables += 1;
      } else if (line === "</div>") {
        tableWrapperOpen = false;
      } else if (/^\|\s*---/u.test(line)) {
        assert.strictEqual(tableWrapperOpen, true);
      }
    }
    assert.strictEqual(wrappedTables, 5);

    const voting = await readText(
      "source/_posts/voting-social-choice-theory/voting-social-choice-theory.md",
    );
    assertContains(voting, "(B_A,B_B,B_C,B_D)=(15,17,15,13)");
    assertContains(voting, "### Condorcet winner 快速判断");
    assertContains(voting, "### 投票操纵的选票剥离法");
    assertContains(voting, "noCondorcetWinner");

    const cooperative = await readText(
      "source/_posts/cooperative-games-shapley-banzhaf/cooperative-games-shapley-banzhaf.md",
    );
    assertContains(cooperative, "## 一页计算卡");
    assertContains(cooperative, "proofs/CyberlProofs/SocialChoice.lean");

    const index = await readText("source/knowledge/index.md");
    assertContains(index, "## 考试速览 / Quick Review");
    assertContains(index, "| Pure NE | strategy profile |");
    assertContains(index, "/posts/from-turing-test-to-agent-architectures/");

    const concepts = await readText(
      "source/_posts/from-turing-test-to-agent-architectures/from-turing-test-to-agent-architectures.md",
    );
    assertContains(concepts, "## Turing Test：行为证据能说明什么");
    assertContains(concepts, "## Chinese Room：符号操作与语义");
    assertContains(concepts, "## SOAR 与 CYC：认知架构和常识知识库");
    assertContains(concepts, "## Reflex Agent 与带历史的 Agent");
    assertContains(concepts, "## Brooks、Shakey 与反应式智能");
  });
});
