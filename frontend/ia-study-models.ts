// Public examples from the auction and social-choice posts. Integer percentages
// keep the sequential-auction probabilities and utilities exact until display.
export const auctionBids = [0, 3, 8, 11] as const;
export const auctionValues = [3, 8] as const;
export type AuctionPriority = "A" | "B";

export function auctionOutcome(a: number, b: number, priority: AuctionPriority) {
  const aWins = a > b || (a === b && priority === "A");
  const allocations = aWins ? [1, 0] : [0, 1];
  const payments = aWins ? [b, 0] : [0, a];
  const utilities = auctionValues.map((v, i) => v * allocations[i]! - payments[i]!);
  const swapped = auctionValues.map((v, i) => v * allocations[1 - i]! - payments[1 - i]!);
  return {
    a, b, winner: aWins ? "A" : "B", payment: aWins ? b : a,
    allocations, payments, utilities, swapped,
    ef: utilities.every((value, i) => value >= swapped[i]!),
  };
}

export function auctionMatrix(priority: AuctionPriority = "A") {
  const cells = auctionBids.map(a => auctionBids.map(b => auctionOutcome(a, b, priority)));
  return cells.map(row => row.map((cell, col) => {
    const rowBest = cell.utilities[0] === Math.max(...cells.map(r => r[col]!.utilities[0]!));
    const colBest = cell.utilities[1] === Math.max(...row.map(c => c.utilities[1]!));
    return { ...cell, rowBest, colBest, ne: rowBest && colBest };
  }));
}

export const bids = Array.from({ length: 11 }, (_, i) => i);
export const sequentialValue = 9;
export const auctionMass = [[0, 10], [2, 20], [5, 40], [9, 30]] as const;
export const firstRoundMass = [[0, 25], [1, 15], [4, 35], [8, 25]] as const;

function winPercent(mass: readonly (readonly [number, number])[], bid: number) {
  return mass.reduce((sum, [opponent, probability]) => sum + (opponent < bid ? probability : 0), 0);
}

export function sequentialAuction(b1: number, b2: number) {
  const firstWin = winPercent(firstRoundMass, b1);
  const secondWin = winPercent(auctionMass, b2);
  // Complete paths have denominator 10,000; secondWin is conditional on reaching
  // round two. conditional100 is U₂(b₂), not the optimised continuation V₂.
  const paths10000 = [
    firstWin * 100,
    (100 - firstWin) * secondWin,
    (100 - firstWin) * (100 - secondWin),
  ];
  const conditional100 = secondWin * (sequentialValue - b2);
  const value10000 = paths10000[0]! * (sequentialValue - b1)
    + paths10000[1]! * (sequentialValue - b2);
  return { b1, b2, firstWin, secondWin, paths10000, conditional100, value10000 };
}

export function sequentialOptima() {
  const strategies = bids.flatMap(b1 => bids.map(b2 => sequentialAuction(b1, b2)));
  const maximum = Math.max(...strategies.map(row => row.value10000));
  return strategies.filter(row => row.value10000 === maximum);
}

// Kept as the common source for the existing static auction plots as well.
export function auctionUtilities() {
  const second = bids.map(b => {
    const wins = auctionMass.filter(([k]) => k < b);
    return {
      bid: b, winPercent: winPercent(auctionMass, b),
      fp100: wins.reduce((sum, [, p]) => sum + (sequentialValue - b) * p, 0),
      sp100: wins.reduce((sum, [k, p]) => sum + (sequentialValue - k) * p, 0),
    };
  });
  const continuation100 = Math.max(...second.map(row => row.fp100));
  const first = bids.map(b => {
    const probability = winPercent(firstRoundMass, b);
    return {
      bid: b, winPercent: probability,
      value10000: (sequentialValue - b) * probability * 100 + (100 - probability) * continuation100,
    };
  });
  return { second, first, continuation100 };
}

export type VotingProfile = readonly (readonly [number, readonly string[]])[];
export type VotingRule = "plurality" | "copeland" | "borda";
export const pluralityProfile = [[5, ["A", "B", "C"]], [4, ["B", "C", "A"]], [3, ["C", "B", "A"]]] as const;
export const cycleProfile = [[4, ["A", "B", "C"]], [6, ["B", "C", "A"]], [5, ["C", "A", "B"]]] as const;
export const condorcetProfile = [[7, ["A", "B", "C"]], [4, ["B", "C", "A"]], [2, ["B", "A", "C"]]] as const;
export const votingProfiles = [
  { label: "第一名票数案例（12 人）", groups: pluralityProfile },
  { label: "多数循环案例（15 人）", groups: cycleProfile },
  { label: "Condorcet 反例（13 人）", groups: condorcetProfile },
] as const;
export const votingRules = ["plurality", "copeland", "borda"] as const;

export function votingScores(groups: VotingProfile) {
  const candidates = ["A", "B", "C"];
  const majority = (a: string, b: string) => groups.reduce((sum, [count, order]) =>
    sum + (order.indexOf(a) < order.indexOf(b) ? count : 0), 0);
  const scores = candidates.map(name => ({
    name,
    plurality: groups.reduce((sum, [count, order]) => sum + (order[0] === name ? count : 0), 0),
    copeland: candidates.filter(other => other !== name).reduce((sum, other) =>
      sum + Math.sign(majority(name, other) - majority(other, name)), 0),
    borda: groups.reduce((sum, [count, order]) => sum + count * (3 - order.indexOf(name)), 0),
    condorcet: candidates.filter(other => other !== name).every(other => majority(name, other) > majority(other, name)),
  }));
  return { majority, scores };
}

export function votingOutcome(groups: VotingProfile, rule: VotingRule) {
  const result = votingScores(groups);
  // Stable sorting preserves the article's A, B, C order within each score tie.
  const ranked = [...result.scores].sort((a, b) => b[rule] - a[rule]);
  const ranks = [...new Set(ranked.map(row => row[rule]))]
    .map(score => ranked.filter(row => row[rule] === score).map(row => row.name));
  return { ...result, ranks, leaders: ranks[0]!, winner: ranked[0]!.name };
}
