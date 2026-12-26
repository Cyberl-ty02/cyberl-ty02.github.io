import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { assertCloseTo, assertContains, assertNotContains } from "./assertions.ts";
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
    assert.deepStrictEqual(bids, [...AUCTION_BIDS]);
    assert.strictEqual(sequentialValue, 9);
    assert.strictEqual(auctionMass.reduce((sum, [, probability]) => sum + probability, 0), 100);

    const win = AUCTION_BIDS.map(bid => winMass(auctionMass, bid));
    const fpPayment100 = AUCTION_BIDS.map(bid => bid * win[bid]!);
    const fpUtility100 = AUCTION_BIDS.map(bid =>
      auctionMass.reduce((sum, [opponent, probability]) => sum + (opponent < bid ? (sequentialValue - bid) * probability : 0), 0));
    const spPayment100 = AUCTION_BIDS.map(bid =>
      auctionMass.reduce((sum, [opponent, probability]) => sum + (opponent < bid ? opponent * probability : 0), 0));
    const spUtility100 = AUCTION_BIDS.map(bid =>
      auctionMass.reduce((sum, [opponent, probability]) => sum + (opponent < bid ? (sequentialValue - opponent) * probability : 0), 0));

    assert.deepStrictEqual(win, [0, 10, 10, 30, 30, 30, 70, 70, 70, 70, 100]);
    assert.deepStrictEqual(fpPayment100, [0, 10, 20, 90, 120, 150, 420, 490, 560, 630, 1000]);
    assert.deepStrictEqual(fpUtility100, [0, 80, 70, 180, 150, 120, 210, 140, 70, 0, -100]);
    assert.deepStrictEqual(spPayment100, [0, 0, 0, 40, 40, 40, 240, 240, 240, 240, 510]);
    assert.deepStrictEqual(spUtility100, [0, 90, 90, 230, 230, 230, 390, 390, 390, 390, 390]);

    for (const bid of AUCTION_BIDS) {
      assert.strictEqual(fpPayment100[bid]! + fpUtility100[bid]!, sequentialValue * win[bid]!);
      assert.strictEqual(spPayment100[bid]! + spUtility100[bid]!, sequentialValue * win[bid]!);
    }

    const max = (values: readonly number[]) => Math.max(...values);
    assert.deepStrictEqual(AUCTION_BIDS.filter(bid => fpUtility100[bid] === max(fpUtility100)), [6]);
    assert.deepStrictEqual(AUCTION_BIDS.filter(bid => spUtility100[bid] === max(spUtility100)), [6, 7, 8, 9, 10]);

    for (const bid of AUCTION_BIDS.slice(0, -1)) {
      const massAtBid = probabilityMassAt(auctionMass, bid);
      assert.strictEqual(fpUtility100[bid + 1]! - fpUtility100[bid]!, (sequentialValue - bid - 1) * massAtBid - win[bid]!);
      assert.strictEqual(spUtility100[bid + 1]! - spUtility100[bid]!, (sequentialValue - bid) * massAtBid);
    }

    assert.strictEqual(fpUtility100[7]! - fpUtility100[6]!, -70);
    assert.strictEqual(spUtility100[7]! - spUtility100[6]!, 0);
    assert.strictEqual(fpUtility100[10]! - fpUtility100[9]!, -100);
    assert.strictEqual(spUtility100[10]! - spUtility100[9]!, 0);
  });

  test("recomputes the sequential continuation value and effective-valuation template", () => {
    assert.strictEqual(firstRoundMass.reduce((sum, [, probability]) => sum + probability, 0), 100);
    const secondUtilities = AUCTION_BIDS.map(bid =>
      auctionMass.reduce((sum, [opponent, probability]) => sum + (opponent < bid ? (sequentialValue - bid) * probability : 0), 0));
    const continuation100 = Math.max(...secondUtilities);
    assert.strictEqual(continuation100, 210);
    assert.deepStrictEqual(AUCTION_BIDS.filter(bid => secondUtilities[bid] === continuation100), [6]);

    const firstUtilities10000 = AUCTION_BIDS.map(bid => {
      const probability = winMass(firstRoundMass, bid);
      return continuation100 * 100 + probability * (100 * (sequentialValue - bid) - continuation100);
    });
    const maximum = Math.max(...firstUtilities10000);
    assert.strictEqual(maximum, 40600);
    assert.deepStrictEqual(AUCTION_BIDS.filter(bid => firstUtilities10000[bid] === maximum), [2]);
    assert.strictEqual(firstUtilities10000[0], 21000);
    assert.strictEqual(firstUtilities10000[10], -10000);
    assert.strictEqual(100 * sequentialValue - continuation100, 690);
  });
});

describe("voting calculation, manipulation, and axiom regressions", () => {
  test("checks score totals and fixed tie-breaking across all three rules", () => {
    const profile = expandGroups([
      [4, ["A", "B", "C"]],
      [6, ["B", "C", "A"]],
      [5, ["C", "A", "B"]],
    ]);
    assert.deepStrictEqual(tally(profile, "plurality"), { A: 4, B: 6, C: 5 });
    assert.deepStrictEqual(tally(profile, "copeland"), { A: 0, B: 0, C: 0 });
    assert.deepStrictEqual(tally(profile, "borda"), { A: 28, B: 31, C: 31 });
    assert.strictEqual(winner(profile, "plurality"), "B");
    assert.strictEqual(winner(profile, "copeland"), "A");
    assert.strictEqual(winner(profile, "borda"), "B");

    const grouped = groupBallots(profile);
    assert.strictEqual(votingOutcome(grouped, "plurality").winner, "B");
    assert.strictEqual(votingOutcome(grouped, "copeland").winner, "A");
    assert.strictEqual(votingOutcome(grouped, "borda").winner, "B");
  });

  test("verifies the two Borda IIA profiles and distinguishes deleting C", () => {
    const first = expandGroups(bordaIiaProfiles.first);
    const second = expandGroups(bordaIiaProfiles.second);
    assert.strictEqual(first.length, 4);
    assert.strictEqual(second.length, 4);
    assert.deepStrictEqual(first.map(ballot => ballot.indexOf("A") < ballot.indexOf("B")), second.map(ballot => ballot.indexOf("A") < ballot.indexOf("B")));
    assert.deepStrictEqual(tally(first, "borda"), { A: 8, B: 10, C: 6 });
    assert.deepStrictEqual(tally(second, "borda"), { A: 10, B: 8, C: 6 });
    assert.deepStrictEqual(ranking(first, "borda"), ["B", "A", "C"]);
    assert.deepStrictEqual(ranking(second, "borda"), ["A", "B", "C"]);

    const firstWithoutC = first.map(ballot => ballot.replace("C", ""));
    const secondWithoutC = second.map(ballot => ballot.replace("C", ""));
    assert.deepStrictEqual(firstWithoutC, ["AB", "AB", "BA", "BA"]);
    assert.deepStrictEqual(secondWithoutC, firstWithoutC);
    const twoCandidateBorda = (ballots: readonly string[], candidate: Candidate) =>
      ballots.reduce((sum, ballot) => sum + (ballot[0] === candidate ? 2 : 1), 0);
    assert.strictEqual(twoCandidateBorda(firstWithoutC, "A"), 6);
    assert.strictEqual(twoCandidateBorda(firstWithoutC, "B"), 6);
  });

  test("enumerates every single-voter deviation for the three published manipulation cases", () => {
    for (const item of MANIPULATION_CASES) {
      assert.strictEqual(item.base[item.manipulator], item.trueBallot);
      assert.deepStrictEqual(tally(item.base, item.rule), item.beforeScores);
      assert.strictEqual(winner(item.base, item.rule), item.before);

      const changed = [...item.base];
      changed[item.manipulator] = item.report;
      assert.deepStrictEqual(tally(changed, item.rule), item.afterScores);
      assert.strictEqual(winner(changed, item.rule), item.after);
      assert.strictEqual(votingOutcome(groupBallots(changed), item.rule).winner, item.after);
      if (item.rule === "copeland") {
        assert.strictEqual(Object.values(item.beforeScores).reduce((sum, score) => sum + score, 0), 0);
        assert.strictEqual(Object.values(item.afterScores).reduce((sum, score) => sum + score, 0), 0);
      }

      const trueOrder = [...item.trueBallot];
      assert.ok(trueOrder.indexOf(item.after) < trueOrder.indexOf(item.before));

      const beneficialReports: string[] = ALL_BALLOTS.filter(report => {
        const deviated = [...item.base];
        deviated[item.manipulator] = report;
        const newWinner = winner(deviated, item.rule);
        return trueOrder.indexOf(newWinner) < trueOrder.indexOf(item.before);
      });
      assertContains(beneficialReports, item.report);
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
      assert.ok(caseStart > -1);
      const caseEnd = article.indexOf("\n\n", caseStart);
      const caseText = article.slice(caseStart, caseEnd === -1 ? undefined : caseEnd);
      for (const scores of [item.beforeScores, item.afterScores]) {
        const values = scoreValues(scores);
        const candidates = `$(A,B,C)=(${values})$`;
        const compact = `$(${values})$`;
        assert.strictEqual(caseText.includes(candidates) || caseText.includes(compact), true);
      }
    }
    assertContains(article, "| Copeland | $(0,0,0)$ | $0+0+0=0$ |");
    assertNotContains(article, "$(A,B,C)=(0,0,2)$");

    let insideScroll = false;
    let openings = 0;
    let closings = 0;
    for (const line of article.split(/\r?\n/u)) {
      if (line.startsWith('<div class="study-table-scroll"')) {
        assert.strictEqual(insideScroll, false);
        insideScroll = true;
        openings += 1;
      } else if (line.trim() === "</div>") {
        assert.strictEqual(insideScroll, true);
        insideScroll = false;
        closings += 1;
      } else if (/^#{1,6} /u.test(line)) {
        assert.strictEqual(insideScroll, false);
      }
    }
    assert.strictEqual(insideScroll, false);
    assert.ok(openings > 0);
    assert.strictEqual(closings, openings);
  });

  test("exhaustively verifies weak Pareto, anonymity, and Copeland's Condorcet property for three voters", () => {
    const profiles: Ballot[][] = [];
    for (const first of ALL_BALLOTS) {
      for (const second of ALL_BALLOTS) {
        for (const third of ALL_BALLOTS) profiles.push([first, second, third]);
      }
    }
    assert.strictEqual(profiles.length, 216);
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
          assert.deepStrictEqual(ranking(permuted, rule), baseRanking);
        }

        for (const left of CANDIDATES) {
          for (const right of CANDIDATES) {
            if (left === right) continue;
            if (!profile.every(ballot => ballot.indexOf(left) < ballot.indexOf(right))) continue;
            assert.notStrictEqual(baseWinner, right);
            if (rule !== "plurality") {
              assert.ok(baseRanking.indexOf(left) < baseRanking.indexOf(right));
            }
          }
        }
      }

      const condorcetWinners = CANDIDATES.filter(candidate =>
        CANDIDATES.filter(other => other !== candidate)
          .every(other => pairwise(profile, candidate, other) > pairwise(profile, other, candidate)));
      assert.ok(condorcetWinners.length <= 1);
      if (condorcetWinners.length === 1) {
        assert.strictEqual(winner(profile, "copeland"), condorcetWinners[0]!);
      }
    }

    const pluralitySwfException = ["ACB", "ACB", "ACB"];
    assert.strictEqual(winner(pluralitySwfException, "plurality"), "A");
    assert.deepStrictEqual(ranking(pluralitySwfException, "plurality"), ["A", "B", "C"]);
    assert.strictEqual(pluralitySwfException.every(ballot => ballot.indexOf("C") < ballot.indexOf("B")), true);
  });

  test("distinguishes the published Plurality and Borda Condorcet counterexamples", () => {
    const pluralityFailure = expandGroups([
      [2, ["A", "C", "B"]],
      [3, ["B", "C", "A"]],
      [2, ["C", "B", "A"]],
    ]);
    assert.strictEqual(winner(pluralityFailure, "plurality"), "B");
    assert.strictEqual(pairwise(pluralityFailure, "C", "A"), 5);
    assert.strictEqual(pairwise(pluralityFailure, "C", "A") + pairwise(pluralityFailure, "A", "C"), 7);
    assert.strictEqual(pairwise(pluralityFailure, "C", "B"), 4);
    assert.strictEqual(pairwise(pluralityFailure, "B", "C"), 3);
    assert.strictEqual(winner(pluralityFailure, "copeland"), "C");

    const bordaFailure = expandGroups([
      [7, ["A", "B", "C"]],
      [4, ["B", "C", "A"]],
      [2, ["B", "A", "C"]],
    ]);
    assert.strictEqual(pairwise(bordaFailure, "A", "B"), 7);
    assert.strictEqual(pairwise(bordaFailure, "A", "C"), 9);
    assert.strictEqual(winner(bordaFailure, "copeland"), "A");
    assert.strictEqual(winner(bordaFailure, "borda"), "B");
  });
});

describe("parameterized coordination game regressions", () => {
  test("classifies every pure equilibrium across positive, zero, and negative parameters", () => {
    for (const parameter of [-6, -4, -3, -2, -1, -0.25]) {
      assert.deepStrictEqual(pureNashEquilibria(coordinationPayoffs(parameter)), [[1, 0]]);
    }
    assert.deepStrictEqual(pureNashEquilibria(coordinationPayoffs(0)), [[0, 0], [1, 0], [1, 1]]);
    for (const parameter of [0.25, 1, 2, 6, 20]) {
      assert.deepStrictEqual(pureNashEquilibria(coordinationPayoffs(parameter)), [[0, 0], [1, 1]]);
    }
  });

  test("verifies exact interior probabilities, best-response jumps, and boundary cases", () => {
    for (const parameter of [0.25, 1, 2, 6, 20]) {
      const matrix = coordinationPayoffs(parameter);
      const interior = coordinationInteriorEquilibrium(parameter)!;
      const thresholds = coordinationThresholds(parameter);
      assertCloseTo(interior.p, parameter / (parameter + 2), 12);
      assertCloseTo(interior.q, 4 / (parameter + 4), 12);
      assert.ok(interior.p > 0);
      assert.ok(interior.p < 1);
      assert.ok(interior.q > 0);
      assert.ok(interior.q < 1);
      assertCloseTo(thresholds.columnIndifferenceP, interior.p, 12);
      assertCloseTo(thresholds.rowIndifferenceQ, interior.q, 12);

      const rowAtInterior = parameter * interior.q;
      const rowAlternative = 4 * (1 - interior.q);
      const columnAtInterior = 2 * interior.p;
      const columnAlternative = parameter * (1 - interior.p);
      assertCloseTo(rowAtInterior, rowAlternative, 12);
      assertCloseTo(columnAtInterior, columnAlternative, 12);

      assert.deepStrictEqual(mixedStrategyBestResponse(matrix, 0, interior.q - 0.001), [1]);
      assert.deepStrictEqual(mixedStrategyBestResponse(matrix, 0, interior.q), [0, 1]);
      assert.deepStrictEqual(mixedStrategyBestResponse(matrix, 0, interior.q + 0.001), [0]);
      assert.deepStrictEqual(mixedStrategyBestResponse(matrix, 1, interior.p - 0.001), [1]);
      assert.deepStrictEqual(mixedStrategyBestResponse(matrix, 1, interior.p), [0, 1]);
      assert.deepStrictEqual(mixedStrategyBestResponse(matrix, 1, interior.p + 0.001), [0]);
    }

    assert.strictEqual(coordinationInteriorEquilibrium(0), null);
    assert.strictEqual(coordinationInteriorEquilibrium(-1), null);
    assert.deepStrictEqual(coordinationThresholds(0), { rowIndifferenceQ: 1, columnIndifferenceP: 0 });
    assert.deepStrictEqual(coordinationThresholds(-4), { rowIndifferenceQ: null, columnIndifferenceP: 2 });
    assert.deepStrictEqual(coordinationThresholds(-2), { rowIndifferenceQ: 2, columnIndifferenceP: null });

    const zeroMatrix = coordinationPayoffs(0);
    assert.deepStrictEqual(mixedStrategyBestResponse(zeroMatrix, 0, 0.4), [1]);
    assert.deepStrictEqual(mixedStrategyBestResponse(zeroMatrix, 1, 0), [0, 1]);
    assert.deepStrictEqual(mixedStrategyBestResponse(zeroMatrix, 0, 1), [0, 1]);
    assert.deepStrictEqual(mixedStrategyBestResponse(zeroMatrix, 1, 0.4), [0]);
  });

  test("checks strict dominance for every negative parameter on a rational grid", () => {
    for (const parameter of [-6, -4, -3, -2, -1, -0.25]) {
      for (let step = 0; step <= 100; step += 1) {
        const probability = step / 100;
        assert.ok((4 * (1 - probability)) > (parameter * probability));
        assert.ok((2 * probability) > (parameter * (1 - probability)));
      }
    }
  });
});
