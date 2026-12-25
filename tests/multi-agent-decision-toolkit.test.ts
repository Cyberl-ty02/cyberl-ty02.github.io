import { describe, test } from "node:test";
import { expect } from "./expect.ts";
import { readText } from "../tools/runtime-io.ts";

import {
  auctionMass,
  bids,
  firstRoundMass,
  sequentialValue,
  votingOutcome,
  type VotingProfile,
  type VotingRule,
} from "../frontend/ia-study-models.ts";
import {
  bordaIiaProfiles,
  coordinationInteriorEquilibrium,
  coordinationPayoffs,
  coordinationThresholds,
  mixedStrategyBestResponse,
  pureNashEquilibria,
} from "../tools/generate-academic-figures.ts";

const AUCTION_BIDS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

function winMass(mass: readonly (readonly [number, number])[], bid: number) {
  return mass.reduce((sum, [opponent, probability]) => sum + (opponent < bid ? probability : 0), 0);
}

function probabilityMassAt(mass: readonly (readonly [number, number])[], opponent: number) {
  return mass.find(([value]) => value === opponent)?.[1] ?? 0;
}

const CANDIDATES = ["A", "B", "C"] as const;
type Candidate = (typeof CANDIDATES)[number];
type Ballot = string;

const ALL_BALLOTS = ["ABC", "ACB", "BAC", "BCA", "CAB", "CBA"] as const;

function pairwise(ballots: readonly Ballot[], left: Candidate, right: Candidate) {
  return ballots.filter(ballot => ballot.indexOf(left) < ballot.indexOf(right)).length;
}

function tally(ballots: readonly Ballot[], rule: VotingRule): Record<Candidate, number> {
  const scores = { A: 0, B: 0, C: 0 };
  for (const candidate of CANDIDATES) {
    if (rule === "plurality") {
      scores[candidate] = ballots.filter(ballot => ballot[0] === candidate).length;
    } else if (rule === "borda") {
      scores[candidate] = ballots.reduce((sum, ballot) => sum + 3 - ballot.indexOf(candidate), 0);
    } else {
      scores[candidate] = CANDIDATES
        .filter(other => other !== candidate)
        .reduce((sum, other) => sum + Math.sign(pairwise(ballots, candidate, other) - pairwise(ballots, other, candidate)), 0);
    }
  }
  return scores;
}

function ranking(ballots: readonly Ballot[], rule: VotingRule): Candidate[] {
  const scores = tally(ballots, rule);
  return [...CANDIDATES].sort((left, right) =>
    scores[right] - scores[left] || CANDIDATES.indexOf(left) - CANDIDATES.indexOf(right));
}

function winner(ballots: readonly Ballot[], rule: VotingRule): Candidate {
  return ranking(ballots, rule)[0]!;
}

function expandGroups(groups: VotingProfile): Ballot[] {
  return groups.flatMap(([count, order]) => Array.from({ length: count }, () => order.join("")));
}

function groupBallots(ballots: readonly Ballot[]): VotingProfile {
  const counts = new Map<Ballot, number>();
  for (const ballot of ballots) counts.set(ballot, (counts.get(ballot) ?? 0) + 1);
  return ALL_BALLOTS
    .filter(ballot => counts.has(ballot))
    .map(ballot => [counts.get(ballot)!, [...ballot]] as const);
}

const MANIPULATION_CASES: readonly {
  rule: VotingRule;
  base: readonly Ballot[];
  manipulator: number;
  trueBallot: Ballot;
  report: Ballot;
  articleHeading: string;
  before: Candidate;
  after: Candidate;
  beforeScores: Record<Candidate, number>;
  afterScores: Record<Candidate, number>;
}[] = [
  {
    rule: "plurality",
    base: ["ACB", "BCA", "BCA", "CAB"],
    manipulator: 3,
    trueBallot: "CAB",
    report: "ABC",
    articleHeading: "**案例 1：Plurality，4 人。**",
    before: "B",
    after: "A",
    beforeScores: { A: 1, B: 2, C: 1 },
    afterScores: { A: 2, B: 2, C: 0 },
  },
  {
    rule: "borda",
    base: ["CBA", "CBA", "BCA"],
    manipulator: 2,
    trueBallot: "BCA",
    report: "BAC",
    articleHeading: "**案例 2：Borda，3 人。**",
    before: "C",
    after: "B",
    beforeScores: { A: 3, B: 7, C: 8 },
    afterScores: { A: 4, B: 7, C: 7 },
  },
  {
    rule: "copeland",
    base: ["ACB", "BCA", "CAB"],
    manipulator: 0,
    trueBallot: "ACB",
    report: "ABC",
    articleHeading: "**案例 3：Copeland，3 人。**",
    before: "C",
    after: "A",
    beforeScores: { A: 0, B: -2, C: 2 },
    afterScores: { A: 0, B: 0, C: 0 },
  },
];

describe("auction expected-payment and sequential-decision toolkit", () => {
  test("cross-checks every expected payment, utility, and EP+EU identity by integer weights", () => {
    expect(bids).toEqual([...AUCTION_BIDS]);
    expect(sequentialValue).toBe(9);
    expect(auctionMass.reduce((sum, [, probability]) => sum + probability, 0)).toBe(100);

    const win = AUCTION_BIDS.map(bid => winMass(auctionMass, bid));
    const fpPayment100 = AUCTION_BIDS.map(bid => bid * win[bid]!);
    const fpUtility100 = AUCTION_BIDS.map(bid =>
      auctionMass.reduce((sum, [opponent, probability]) => sum + (opponent < bid ? (sequentialValue - bid) * probability : 0), 0));
    const spPayment100 = AUCTION_BIDS.map(bid =>
      auctionMass.reduce((sum, [opponent, probability]) => sum + (opponent < bid ? opponent * probability : 0), 0));
    const spUtility100 = AUCTION_BIDS.map(bid =>
      auctionMass.reduce((sum, [opponent, probability]) => sum + (opponent < bid ? (sequentialValue - opponent) * probability : 0), 0));

    expect(win).toEqual([0, 10, 10, 30, 30, 30, 70, 70, 70, 70, 100]);
    expect(fpPayment100).toEqual([0, 10, 20, 90, 120, 150, 420, 490, 560, 630, 1000]);
    expect(fpUtility100).toEqual([0, 80, 70, 180, 150, 120, 210, 140, 70, 0, -100]);
    expect(spPayment100).toEqual([0, 0, 0, 40, 40, 40, 240, 240, 240, 240, 510]);
    expect(spUtility100).toEqual([0, 90, 90, 230, 230, 230, 390, 390, 390, 390, 390]);

    for (const bid of AUCTION_BIDS) {
      expect(fpPayment100[bid]! + fpUtility100[bid]!).toBe(sequentialValue * win[bid]!);
      expect(spPayment100[bid]! + spUtility100[bid]!).toBe(sequentialValue * win[bid]!);
    }

    const max = (values: readonly number[]) => Math.max(...values);
    expect(AUCTION_BIDS.filter(bid => fpUtility100[bid] === max(fpUtility100))).toEqual([6]);
    expect(AUCTION_BIDS.filter(bid => spUtility100[bid] === max(spUtility100))).toEqual([6, 7, 8, 9, 10]);

    for (const bid of AUCTION_BIDS.slice(0, -1)) {
      const massAtBid = probabilityMassAt(auctionMass, bid);
      expect(fpUtility100[bid + 1]! - fpUtility100[bid]!)
        .toBe((sequentialValue - bid - 1) * massAtBid - win[bid]!);
      expect(spUtility100[bid + 1]! - spUtility100[bid]!)
        .toBe((sequentialValue - bid) * massAtBid);
    }

    expect(fpUtility100[7]! - fpUtility100[6]!).toBe(-70);
    expect(spUtility100[7]! - spUtility100[6]!).toBe(0);
    expect(fpUtility100[10]! - fpUtility100[9]!).toBe(-100);
    expect(spUtility100[10]! - spUtility100[9]!).toBe(0);
  });

  test("recomputes the sequential continuation value and effective-valuation template", () => {
    expect(firstRoundMass.reduce((sum, [, probability]) => sum + probability, 0)).toBe(100);
    const secondUtilities = AUCTION_BIDS.map(bid =>
      auctionMass.reduce((sum, [opponent, probability]) => sum + (opponent < bid ? (sequentialValue - bid) * probability : 0), 0));
    const continuation100 = Math.max(...secondUtilities);
    expect(continuation100).toBe(210);
    expect(AUCTION_BIDS.filter(bid => secondUtilities[bid] === continuation100)).toEqual([6]);

    const firstUtilities10000 = AUCTION_BIDS.map(bid => {
      const probability = winMass(firstRoundMass, bid);
      return continuation100 * 100 + probability * (100 * (sequentialValue - bid) - continuation100);
    });
    const maximum = Math.max(...firstUtilities10000);
    expect(maximum).toBe(40600);
    expect(AUCTION_BIDS.filter(bid => firstUtilities10000[bid] === maximum)).toEqual([2]);
    expect(firstUtilities10000[0]).toBe(21000);
    expect(firstUtilities10000[10]).toBe(-10000);
    expect(100 * sequentialValue - continuation100).toBe(690);
  });
});

describe("voting calculation, manipulation, and axiom regressions", () => {
  test("checks score totals and fixed tie-breaking across all three rules", () => {
    const profile = expandGroups([
      [4, ["A", "B", "C"]],
      [6, ["B", "C", "A"]],
      [5, ["C", "A", "B"]],
    ]);
    expect(tally(profile, "plurality")).toEqual({ A: 4, B: 6, C: 5 });
    expect(tally(profile, "copeland")).toEqual({ A: 0, B: 0, C: 0 });
    expect(tally(profile, "borda")).toEqual({ A: 28, B: 31, C: 31 });
    expect(winner(profile, "plurality")).toBe("B");
    expect(winner(profile, "copeland")).toBe("A");
    expect(winner(profile, "borda")).toBe("B");

    const grouped = groupBallots(profile);
    expect(votingOutcome(grouped, "plurality").winner).toBe("B");
    expect(votingOutcome(grouped, "copeland").winner).toBe("A");
    expect(votingOutcome(grouped, "borda").winner).toBe("B");
  });

  test("verifies the two Borda IIA profiles and distinguishes deleting C", () => {
    const first = expandGroups(bordaIiaProfiles.first);
    const second = expandGroups(bordaIiaProfiles.second);
    expect(first).toHaveLength(4);
    expect(second).toHaveLength(4);
    expect(first.map(ballot => ballot.indexOf("A") < ballot.indexOf("B")))
      .toEqual(second.map(ballot => ballot.indexOf("A") < ballot.indexOf("B")));
    expect(tally(first, "borda")).toEqual({ A: 8, B: 10, C: 6 });
    expect(tally(second, "borda")).toEqual({ A: 10, B: 8, C: 6 });
    expect(ranking(first, "borda")).toEqual(["B", "A", "C"]);
    expect(ranking(second, "borda")).toEqual(["A", "B", "C"]);

    const firstWithoutC = first.map(ballot => ballot.replace("C", ""));
    const secondWithoutC = second.map(ballot => ballot.replace("C", ""));
    expect(firstWithoutC).toEqual(["AB", "AB", "BA", "BA"]);
    expect(secondWithoutC).toEqual(firstWithoutC);
    const twoCandidateBorda = (ballots: readonly string[], candidate: Candidate) =>
      ballots.reduce((sum, ballot) => sum + (ballot[0] === candidate ? 2 : 1), 0);
    expect(twoCandidateBorda(firstWithoutC, "A")).toBe(6);
    expect(twoCandidateBorda(firstWithoutC, "B")).toBe(6);
  });

  test("enumerates every single-voter deviation for the three published manipulation cases", () => {
    for (const item of MANIPULATION_CASES) {
      expect(item.base[item.manipulator]).toBe(item.trueBallot);
      expect(tally(item.base, item.rule)).toEqual(item.beforeScores);
      expect(winner(item.base, item.rule)).toBe(item.before);

      const changed = [...item.base];
      changed[item.manipulator] = item.report;
      expect(tally(changed, item.rule)).toEqual(item.afterScores);
      expect(winner(changed, item.rule)).toBe(item.after);
      expect(votingOutcome(groupBallots(changed), item.rule).winner).toBe(item.after);
      if (item.rule === "copeland") {
        expect(Object.values(item.beforeScores).reduce((sum, score) => sum + score, 0)).toBe(0);
        expect(Object.values(item.afterScores).reduce((sum, score) => sum + score, 0)).toBe(0);
      }

      const trueOrder = [...item.trueBallot];
      expect(trueOrder.indexOf(item.after)).toBeLessThan(trueOrder.indexOf(item.before));

      const beneficialReports: string[] = ALL_BALLOTS.filter(report => {
        const deviated = [...item.base];
        deviated[item.manipulator] = report;
        const newWinner = winner(deviated, item.rule);
        return trueOrder.indexOf(newWinner) < trueOrder.indexOf(item.before);
      });
      expect(beneficialReports).toContain(item.report);
    }
  });

  test("keeps the published manipulation vectors and table wrappers aligned", async () => {
    const article = await readText(
      "source/_posts/voting-social-choice-theory/voting-social-choice-theory.md",
    );
    const scoreValues = (scores: Record<Candidate, number>) =>
      CANDIDATES.map(candidate => scores[candidate]).join(",");

    for (const item of MANIPULATION_CASES) {
      const caseStart = article.indexOf(item.articleHeading);
      expect(caseStart).toBeGreaterThan(-1);
      const caseEnd = article.indexOf("\n\n", caseStart);
      const caseText = article.slice(caseStart, caseEnd === -1 ? undefined : caseEnd);
      for (const scores of [item.beforeScores, item.afterScores]) {
        const values = scoreValues(scores);
        const candidates = `$(A,B,C)=(${values})$`;
        const compact = `$(${values})$`;
        expect(caseText.includes(candidates) || caseText.includes(compact)).toBe(true);
      }
    }
    expect(article).toContain("| Copeland | $(0,0,0)$ | $0+0+0=0$ |");
    expect(article).not.toContain("$(A,B,C)=(0,0,2)$");

    let insideScroll = false;
    let openings = 0;
    let closings = 0;
    for (const line of article.split(/\r?\n/u)) {
      if (line.startsWith('<div class="study-table-scroll"')) {
        expect(insideScroll).toBe(false);
        insideScroll = true;
        openings += 1;
      } else if (line.trim() === "</div>") {
        expect(insideScroll).toBe(true);
        insideScroll = false;
        closings += 1;
      } else if (/^#{1,6} /u.test(line)) {
        expect(insideScroll).toBe(false);
      }
    }
    expect(insideScroll).toBe(false);
    expect(openings).toBeGreaterThan(0);
    expect(closings).toBe(openings);
  });

  test("exhaustively verifies weak Pareto, anonymity, and Copeland's Condorcet property for three voters", () => {
    const profiles: Ballot[][] = [];
    for (const first of ALL_BALLOTS) {
      for (const second of ALL_BALLOTS) {
        for (const third of ALL_BALLOTS) profiles.push([first, second, third]);
      }
    }
    expect(profiles).toHaveLength(216);
    const voterPermutations = [
      [0, 1, 2], [0, 2, 1], [1, 0, 2],
      [1, 2, 0], [2, 0, 1], [2, 1, 0],
    ] as const;

    for (const profile of profiles) {
      for (const rule of ["plurality", "copeland", "borda"] as const) {
        const baseRanking = ranking(profile, rule);
        const baseWinner = baseRanking[0]!;
        for (const permutation of voterPermutations) {
          const permuted = permutation.map(index => profile[index]!);
          expect(ranking(permuted, rule)).toEqual(baseRanking);
        }

        for (const left of CANDIDATES) {
          for (const right of CANDIDATES) {
            if (left === right) continue;
            if (!profile.every(ballot => ballot.indexOf(left) < ballot.indexOf(right))) continue;
            expect(baseWinner).not.toBe(right);
            if (rule !== "plurality") {
              expect(baseRanking.indexOf(left)).toBeLessThan(baseRanking.indexOf(right));
            }
          }
        }
      }

      const condorcetWinners = CANDIDATES.filter(candidate =>
        CANDIDATES.filter(other => other !== candidate)
          .every(other => pairwise(profile, candidate, other) > pairwise(profile, other, candidate)));
      expect(condorcetWinners.length).toBeLessThanOrEqual(1);
      if (condorcetWinners.length === 1) {
        expect(winner(profile, "copeland")).toBe(condorcetWinners[0]!);
      }
    }

    const pluralitySwfException = ["ACB", "ACB", "ACB"];
    expect(winner(pluralitySwfException, "plurality")).toBe("A");
    expect(ranking(pluralitySwfException, "plurality")).toEqual(["A", "B", "C"]);
    expect(pluralitySwfException.every(ballot => ballot.indexOf("C") < ballot.indexOf("B"))).toBe(true);
  });

  test("distinguishes the published Plurality and Borda Condorcet counterexamples", () => {
    const pluralityFailure = expandGroups([
      [2, ["A", "C", "B"]],
      [3, ["B", "C", "A"]],
      [2, ["C", "B", "A"]],
    ]);
    expect(winner(pluralityFailure, "plurality")).toBe("B");
    expect(pairwise(pluralityFailure, "C", "A")).toBe(5);
    expect(pairwise(pluralityFailure, "C", "A") + pairwise(pluralityFailure, "A", "C")).toBe(7);
    expect(pairwise(pluralityFailure, "C", "B")).toBe(4);
    expect(pairwise(pluralityFailure, "B", "C")).toBe(3);
    expect(winner(pluralityFailure, "copeland")).toBe("C");

    const bordaFailure = expandGroups([
      [7, ["A", "B", "C"]],
      [4, ["B", "C", "A"]],
      [2, ["B", "A", "C"]],
    ]);
    expect(pairwise(bordaFailure, "A", "B")).toBe(7);
    expect(pairwise(bordaFailure, "A", "C")).toBe(9);
    expect(winner(bordaFailure, "copeland")).toBe("A");
    expect(winner(bordaFailure, "borda")).toBe("B");
  });
});

describe("parameterized coordination game regressions", () => {
  test("classifies every pure equilibrium across positive, zero, and negative parameters", () => {
    for (const parameter of [-6, -4, -3, -2, -1, -0.25]) {
      expect(pureNashEquilibria(coordinationPayoffs(parameter))).toEqual([[1, 0]]);
    }
    expect(pureNashEquilibria(coordinationPayoffs(0))).toEqual([[0, 0], [1, 0], [1, 1]]);
    for (const parameter of [0.25, 1, 2, 6, 20]) {
      expect(pureNashEquilibria(coordinationPayoffs(parameter))).toEqual([[0, 0], [1, 1]]);
    }
  });

  test("verifies exact interior probabilities, best-response jumps, and boundary cases", () => {
    for (const parameter of [0.25, 1, 2, 6, 20]) {
      const matrix = coordinationPayoffs(parameter);
      const interior = coordinationInteriorEquilibrium(parameter)!;
      const thresholds = coordinationThresholds(parameter);
      expect(interior.p).toBeCloseTo(parameter / (parameter + 2), 12);
      expect(interior.q).toBeCloseTo(4 / (parameter + 4), 12);
      expect(interior.p).toBeGreaterThan(0);
      expect(interior.p).toBeLessThan(1);
      expect(interior.q).toBeGreaterThan(0);
      expect(interior.q).toBeLessThan(1);
      expect(thresholds.columnIndifferenceP).toBeCloseTo(interior.p, 12);
      expect(thresholds.rowIndifferenceQ).toBeCloseTo(interior.q, 12);

      const rowAtInterior = parameter * interior.q;
      const rowAlternative = 4 * (1 - interior.q);
      const columnAtInterior = 2 * interior.p;
      const columnAlternative = parameter * (1 - interior.p);
      expect(rowAtInterior).toBeCloseTo(rowAlternative, 12);
      expect(columnAtInterior).toBeCloseTo(columnAlternative, 12);

      expect(mixedStrategyBestResponse(matrix, 0, interior.q - 0.001)).toEqual([1]);
      expect(mixedStrategyBestResponse(matrix, 0, interior.q)).toEqual([0, 1]);
      expect(mixedStrategyBestResponse(matrix, 0, interior.q + 0.001)).toEqual([0]);
      expect(mixedStrategyBestResponse(matrix, 1, interior.p - 0.001)).toEqual([1]);
      expect(mixedStrategyBestResponse(matrix, 1, interior.p)).toEqual([0, 1]);
      expect(mixedStrategyBestResponse(matrix, 1, interior.p + 0.001)).toEqual([0]);
    }

    expect(coordinationInteriorEquilibrium(0)).toBeNull();
    expect(coordinationInteriorEquilibrium(-1)).toBeNull();
    expect(coordinationThresholds(0)).toEqual({ rowIndifferenceQ: 1, columnIndifferenceP: 0 });
    expect(coordinationThresholds(-4)).toEqual({ rowIndifferenceQ: null, columnIndifferenceP: 2 });
    expect(coordinationThresholds(-2)).toEqual({ rowIndifferenceQ: 2, columnIndifferenceP: null });

    const zeroMatrix = coordinationPayoffs(0);
    expect(mixedStrategyBestResponse(zeroMatrix, 0, 0.4)).toEqual([1]);
    expect(mixedStrategyBestResponse(zeroMatrix, 1, 0)).toEqual([0, 1]);
    expect(mixedStrategyBestResponse(zeroMatrix, 0, 1)).toEqual([0, 1]);
    expect(mixedStrategyBestResponse(zeroMatrix, 1, 0.4)).toEqual([0]);
  });

  test("checks strict dominance for every negative parameter on a rational grid", () => {
    for (const parameter of [-6, -4, -3, -2, -1, -0.25]) {
      for (let step = 0; step <= 100; step += 1) {
        const probability = step / 100;
        expect(4 * (1 - probability)).toBeGreaterThan(parameter * probability);
        expect(2 * probability).toBeGreaterThan(parameter * (1 - probability));
      }
    }
  });
});
