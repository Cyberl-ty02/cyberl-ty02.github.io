import { describe, test } from "node:test";
import { expect } from "./expect.ts";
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
      expect(allocateTenths(x1, x2)).toEqual(item.shares);
      expect(pureNashAt(x1, x2)).toBe(item.pureNE);
      expect(paretoEfficientOnTenthsGrid(x1, x2)).toBe(item.paretoEfficient);
      expect(envyFreeAt(x1, x2)).toBe(item.envyFree);
    }
  });

  test("enumerates all 121 tenths profiles against the analytic classification", () => {
    for (let x1 = 0; x1 <= 10; x1 += 1) {
      for (let x2 = 0; x2 <= 10; x2 += 1) {
        const expectedNE = x1 === x2 || (x1 === 10 && x2 === 0);
        const expectedEnvyFree = x1 > x2 || x1 + x2 === 10;
        expect(pureNashAt(x1, x2)).toBe(expectedNE);
        expect(paretoEfficientOnTenthsGrid(x1, x2)).toBe(x1 === x2);
        expect(envyFreeAt(x1, x2)).toBe(expectedEnvyFree);
      }
    }
  });

  test("checks the abstract tit-for-tat target in exact tenths", () => {
    const utilityB = (y1: number, y2: number) => 5 * y1 + 3 * y2;
    const previousOwn = utilityB(6, 10);
    const opponentBefore = utilityB(4, 0);
    const opponentAfter = utilityB(6, 0);
    const concession = opponentAfter - opponentBefore;
    expect([previousOwn, opponentBefore, opponentAfter, concession]).toEqual([60, 20, 30, 10]);
    const target = previousOwn - concession;
    expect(target).toBe(50);

    const candidates = [
      [7, 5],
      [8, 3],
      [6, 7],
    ] as const;
    expect(candidates.map(([y1, y2]) => utilityB(y1, y2))).toEqual([50, 49, 51]);
    expect(candidates.map(([y1, y2]) =>
      y1 >= 0 && y1 <= 10 && y2 >= 0 && y2 <= 10
    )).toEqual([true, true, true]);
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
    expect(scores).toEqual({ A: 15, B: 17, C: 15, D: 13 });
    expect(Object.values(scores).reduce((sum, score) => sum + score, 0)).toBe(60);
    expect(ballots.length * (1 + 2 + 3 + 4)).toBe(60);
    expect([...FOUR_CANDIDATES].sort((left, right) =>
      scores[right] - scores[left] || FOUR_CANDIDATES.indexOf(left) - FOUR_CANDIDATES.indexOf(right)
    )[0]).toBe("B");
  });

  test("checks the four-candidate pairwise cycle and absence of a Condorcet winner", () => {
    const ballots: readonly (readonly Candidate[])[] = [
      ["A", "B", "C", "D"],
      ["B", "C", "D", "A"],
      ["C", "D", "A", "B"],
    ];
    const pair = (left: Candidate, right: Candidate) =>
      [pairwiseVotes(ballots, left, right), pairwiseVotes(ballots, right, left)] as const;
    expect(pair("A", "B")).toEqual([2, 1]);
    expect(pair("B", "C")).toEqual([2, 1]);
    expect(pair("C", "A")).toEqual([2, 1]);
    expect(pair("D", "A")).toEqual([2, 1]);
    expect(pair("B", "D")).toEqual([2, 1]);
    expect(pair("C", "D")).toEqual([3, 0]);

    const condorcetWinners = FOUR_CANDIDATES.filter(candidate =>
      FOUR_CANDIDATES.filter(other => other !== candidate)
        .every(other => pairwiseVotes(ballots, candidate, other) >
          pairwiseVotes(ballots, other, candidate)));
    expect(condorcetWinners).toEqual([]);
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
      expect(winner).not.toBe("C");
    }
    expect(winners).toEqual(["B", "B", "B", "B", "B", "B"]);
    expect(Math.max(baseFirstPlace.C + 1, 0)).toBe(2);
    expect(baseFirstPlace.B).toBe(2);
  });
});

describe("revision article and index contracts", () => {
  test("keeps published examples, quick-review links, and Lean references aligned", async () => {
    const negotiation = await readText(
      "source/_posts/negotiation-fairness-bargaining/negotiation-fairness-bargaining.md",
    );
    expect(negotiation).toContain("| $(0.4,0.6)$ | $(0.4,0.4)$ | 否 | 否 | 是 |");
    expect(negotiation).toContain("T_B^{\\mathrm{next}}=6-1=5");
    expect(negotiation).toContain("proofs/CyberlProofs/SocialChoice.lean");
    let tableWrapperOpen = false;
    let wrappedTables = 0;
    for (const line of negotiation.split(/\r?\n/u)) {
      if (line.startsWith('<div class="study-table-scroll"')) {
        tableWrapperOpen = true;
        wrappedTables += 1;
      } else if (line === "</div>") {
        tableWrapperOpen = false;
      } else if (/^\|\s*---/u.test(line)) {
        expect(tableWrapperOpen).toBe(true);
      }
    }
    expect(wrappedTables).toBe(5);

    const voting = await readText(
      "source/_posts/voting-social-choice-theory/voting-social-choice-theory.md",
    );
    expect(voting).toContain("(B_A,B_B,B_C,B_D)=(15,17,15,13)");
    expect(voting).toContain("### Condorcet winner 快速判断");
    expect(voting).toContain("### 投票操纵的选票剥离法");
    expect(voting).toContain("noCondorcetWinner");

    const cooperative = await readText(
      "source/_posts/cooperative-games-shapley-banzhaf/cooperative-games-shapley-banzhaf.md",
    );
    expect(cooperative).toContain("## 一页计算卡");
    expect(cooperative).toContain("proofs/CyberlProofs/SocialChoice.lean");

    const index = await readText("source/knowledge/index.md");
    expect(index).toContain("## 考试速览 / Quick Review");
    expect(index).toContain("| Pure NE | strategy profile |");
    expect(index).toContain("/posts/from-turing-test-to-agent-architectures/");

    const concepts = await readText(
      "source/_posts/from-turing-test-to-agent-architectures/from-turing-test-to-agent-architectures.md",
    );
    expect(concepts).toContain("## Turing Test：行为证据能说明什么");
    expect(concepts).toContain("## Chinese Room：符号操作与语义");
    expect(concepts).toContain("## SOAR 与 CYC：认知架构和常识知识库");
    expect(concepts).toContain("## Reflex Agent 与带历史的 Agent");
    expect(concepts).toContain("## Brooks、Shakey 与反应式智能");
  });
});
