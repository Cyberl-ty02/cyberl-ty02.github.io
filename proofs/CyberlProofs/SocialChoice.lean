namespace CyberlProofs.SocialChoice

def sumOneTo : Nat → Nat
  | 0 => 0
  | n + 1 => sumOneTo n + (n + 1)

theorem twoSumOneTo (n : Nat) : 2 * sumOneTo n = n * (n + 1) := by
  induction n with
  | zero => rfl
  | succ n ih =>
      change 2 * (sumOneTo n + (n + 1)) = (n + 1) * (n + 1 + 1)
      rw [Nat.mul_add, ih]
      calc
        n * (n + 1) + 2 * (n + 1) = (n + 2) * (n + 1) := by
          rw [← Nat.add_mul]
        _ = (n + 1) * (n + 2) := Nat.mul_comm (n + 2) (n + 1)
        _ = (n + 1) * (n + 1 + 1) := by
          rw [show n + 1 + 1 = n + 2 by omega]

theorem bordaFourTotal : 6 * sumOneTo 4 = 60 := by decide

def allocationTenths (x1 x2 : Nat) : Nat × Nat :=
  if x1 ≤ x2 then (x1, 10 - x2) else (0, 0)

def envyFreeTenths (x1 x2 : Nat) : Bool :=
  let shares := allocationTenths x1 x2
  shares.1 == shares.2

theorem allocationZeroZero : allocationTenths 0 0 = (0, 10) := by decide
theorem allocationHalfHalf : allocationTenths 5 5 = (5, 5) := by decide
theorem allocationFourSix : allocationTenths 4 6 = (4, 4) := by decide
theorem allocationSixFour : allocationTenths 6 4 = (0, 0) := by decide

theorem notEnvyFreeZeroZero : envyFreeTenths 0 0 = false := by decide
theorem envyFreeHalfHalf : envyFreeTenths 5 5 = true := by decide
theorem envyFreeFourSix : envyFreeTenths 4 6 = true := by decide
theorem envyFreeSixFour : envyFreeTenths 6 4 = true := by decide
theorem notEnvyFreeFourFour : envyFreeTenths 4 4 = false := by decide

inductive Candidate where
  | A
  | B
  | C
  | D
  deriving DecidableEq

def position : Candidate → List Candidate → Nat
  | _, [] => 0
  | candidate, head :: tail =>
      if candidate = head then 0 else position candidate tail + 1

def before (x y : Candidate) (ballot : List Candidate) : Bool :=
  decide (position x ballot < position y ballot)

def majorityProfile : List (List Candidate) :=
  [ [Candidate.A, Candidate.B, Candidate.C, Candidate.D]
  , [Candidate.B, Candidate.C, Candidate.D, Candidate.A]
  , [Candidate.C, Candidate.D, Candidate.A, Candidate.B]
  ]

def countBefore : List (List Candidate) → Candidate → Candidate → Nat
  | [], _, _ => 0
  | ballot :: rest, x, y =>
      (if before x y ballot then 1 else 0) + countBefore rest x y

def beatsIn (profile : List (List Candidate)) (x y : Candidate) : Bool :=
  if x = y then false
  else decide (countBefore profile x y > countBefore profile y x)

def beats (x y : Candidate) : Bool :=
  beatsIn majorityProfile x y

def condorcetAtIn (profile : List (List Candidate)) : Candidate → Bool
  | Candidate.A =>
      beatsIn profile Candidate.A Candidate.B &&
        beatsIn profile Candidate.A Candidate.C &&
        beatsIn profile Candidate.A Candidate.D
  | Candidate.B =>
      beatsIn profile Candidate.B Candidate.A &&
        beatsIn profile Candidate.B Candidate.C &&
        beatsIn profile Candidate.B Candidate.D
  | Candidate.C =>
      beatsIn profile Candidate.C Candidate.A &&
        beatsIn profile Candidate.C Candidate.B &&
        beatsIn profile Candidate.C Candidate.D
  | Candidate.D =>
      beatsIn profile Candidate.D Candidate.A &&
        beatsIn profile Candidate.D Candidate.B &&
        beatsIn profile Candidate.D Candidate.C

def condorcetAt (x : Candidate) : Bool :=
  condorcetAtIn majorityProfile x

def hasCondorcetWinnerIn (profile : List (List Candidate)) : Bool :=
  condorcetAtIn profile Candidate.A ||
    condorcetAtIn profile Candidate.B ||
    condorcetAtIn profile Candidate.C ||
    condorcetAtIn profile Candidate.D

def hasCondorcetWinner : Bool :=
  hasCondorcetWinnerIn majorityProfile

theorem aBeatsB : beats Candidate.A Candidate.B = true := by decide
theorem bBeatsC : beats Candidate.B Candidate.C = true := by decide
theorem cBeatsA : beats Candidate.C Candidate.A = true := by decide
theorem dBeatsA : beats Candidate.D Candidate.A = true := by decide
theorem bBeatsD : beats Candidate.B Candidate.D = true := by decide
theorem cBeatsD : beats Candidate.C Candidate.D = true := by decide

theorem majorityCycle :
    beats Candidate.A Candidate.B = true ∧
    beats Candidate.B Candidate.C = true ∧
    beats Candidate.C Candidate.A = true := by decide

theorem noCondorcetWinner : hasCondorcetWinner = false := by decide

def consensusProfile : List (List Candidate) :=
  [ [Candidate.A, Candidate.B, Candidate.C, Candidate.D]
  , [Candidate.A, Candidate.B, Candidate.C, Candidate.D]
  , [Candidate.A, Candidate.B, Candidate.C, Candidate.D]
  ]

theorem consensusHasCondorcetWinner :
    hasCondorcetWinnerIn consensusProfile = true := by decide

def bit (mask i : Nat) : Nat :=
  (mask / (2 ^ i)) % 2

def weightedSum (mask : Nat) : Nat :=
  bit mask 0 * 5 + bit mask 1 * 3 + bit mask 2 * 2 + bit mask 3 * 1

def winning (mask : Nat) : Bool :=
  decide (8 ≤ weightedSum mask)

def countWhere (predicate : Nat → Bool) : List Nat → Nat
  | [] => 0
  | mask :: masks =>
      (if predicate mask then 1 else 0) + countWhere predicate masks

def winningCoalitionCount : Nat :=
  countWhere winning (List.range 16)

def isSwingFor (player mask : Nat) : Bool :=
  (bit mask player == 0) &&
    (!winning mask) &&
    winning (mask + 2 ^ player)

def swingCount (player : Nat) : Nat :=
  countWhere (isSwingFor player) (List.range 16)

theorem winningCoalitionCountValue : winningCoalitionCount = 5 := by decide
theorem swingCountA : swingCount 0 = 5 := by decide
theorem swingCountB : swingCount 1 = 3 := by decide
theorem swingCountC : swingCount 2 = 1 := by decide
theorem swingCountD : swingCount 3 = 1 := by decide

def tuValue : Nat → Nat
  | 0 => 0
  | 1 => 3
  | 2 => 1
  | 3 => 10
  | 4 => 0
  | 5 => 8
  | 6 => 5
  | 7 => 18
  | _ => 0

def marginal (player mask : Nat) : Nat :=
  tuValue (mask + 2 ^ player) - tuValue mask

def marginalInOrderAux (player : Nat) : List Nat → Nat → Nat
  | [], _ => 0
  | p :: ps, mask =>
      if p = player then
        marginal player mask
      else
        marginalInOrderAux player ps (mask + 2 ^ p)

def marginalInOrder (order : List Nat) (player : Nat) : Nat :=
  marginalInOrderAux player order 0

def perm3 : List (List Nat) :=
  [ [0, 1, 2]
  , [0, 2, 1]
  , [1, 0, 2]
  , [1, 2, 0]
  , [2, 0, 1]
  , [2, 1, 0]
  ]

def sumOrderMarginals (player : Nat) : List (List Nat) → Nat
  | [] => 0
  | order :: orders =>
      marginalInOrder order player + sumOrderMarginals player orders

def shapleyNumerator (player : Nat) : Nat :=
  sumOrderMarginals player perm3

def subsetsFor (player : Nat) : List Nat :=
  match player with
  | 0 => [0, 2, 4, 6]
  | 1 => [0, 1, 4, 5]
  | _ => [0, 1, 2, 3]

def sumSubsetMarginals (player : Nat) : List Nat → Nat
  | [] => 0
  | mask :: masks =>
      marginal player mask + sumSubsetMarginals player masks

def banzhafNumerator (player : Nat) : Nat :=
  sumSubsetMarginals player (subsetsFor player)

theorem shapleyNumeratorA : shapleyNumerator 0 = 49 := by decide
theorem shapleyNumeratorB : shapleyNumerator 1 = 34 := by decide
theorem shapleyNumeratorC : shapleyNumerator 2 = 25 := by decide

theorem banzhafNumeratorA : banzhafNumerator 0 = 33 := by decide
theorem banzhafNumeratorB : banzhafNumerator 1 = 23 := by decide
theorem banzhafNumeratorC : banzhafNumerator 2 = 17 := by decide

theorem shapleyTotalEfficient :
    shapleyNumerator 0 + shapleyNumerator 1 + shapleyNumerator 2 = 6 * tuValue 7 := by
  decide

theorem banzhafTotalNotEfficient :
    banzhafNumerator 0 + banzhafNumerator 1 + banzhafNumerator 2 = 73 ∧
    4 * tuValue 7 = 72 := by
  decide

def insertEverywhere (x : Nat) : List Nat → List (List Nat)
  | [] => [[x]]
  | y :: ys =>
      (x :: y :: ys) :: (insertEverywhere x ys).map (fun order => y :: order)

def flatMapInsert (x : Nat) : List (List Nat) → List (List Nat)
  | [] => []
  | order :: orders => insertEverywhere x order ++ flatMapInsert x orders

def permutationsOf : List Nat → List (List Nat)
  | [] => [[]]
  | x :: xs => flatMapInsert x (permutationsOf xs)

def isPivotalInOrder (player : Nat) : List Nat → Nat → Bool
  | [], _ => false
  | p :: ps, mask =>
      if p = player then
        (!winning mask) && winning (mask + 2 ^ p)
      else
        isPivotalInOrder player ps (mask + 2 ^ p)

def isPivotalFor (player : Nat) (order : List Nat) : Bool :=
  isPivotalInOrder player order 0

def countPivotal (player : Nat) : List (List Nat) → Nat
  | [] => 0
  | order :: orders =>
      (if isPivotalFor player order then 1 else 0) + countPivotal player orders

def pivotalCount (player : Nat) : Nat :=
  countPivotal player (permutationsOf [0, 1, 2, 3])

theorem pivotalCountA : pivotalCount 0 = 14 := by decide
theorem pivotalCountB : pivotalCount 1 = 6 := by decide
theorem pivotalCountC : pivotalCount 2 = 2 := by decide
theorem pivotalCountD : pivotalCount 3 = 2 := by decide

theorem pivotalTotal :
    pivotalCount 0 + pivotalCount 1 + pivotalCount 2 + pivotalCount 3 = 24 := by
  decide

theorem pieBestBounds (x y : Nat) (hx : x ≤ 10) (hy : y ≤ 10) :
    ((allocationTenths x y).1 = y ∧ (allocationTenths x y).2 = 10 - x) ↔
      x = y ∨ (x = 10 ∧ y = 0) := by
  by_cases h : x ≤ y <;> simp [allocationTenths, h] <;> omega

theorem pieFullShare (x y : Nat) (hy : y ≤ 10) :
    (allocationTenths x y).1 + (allocationTenths x y).2 = 10 ↔ x = y := by
  by_cases h : x ≤ y <;> simp [allocationTenths, h] <;> omega

theorem pieEqualShare (x y : Nat) (hy : y ≤ 10) :
    (allocationTenths x y).1 = (allocationTenths x y).2 ↔ y < x ∨ x + y = 10 := by
  by_cases h : x ≤ y <;> simp [allocationTenths, h] <;> omega

end CyberlProofs.SocialChoice
