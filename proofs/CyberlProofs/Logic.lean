namespace CyberlProofs.Logic

theorem modusPonens (p q : Prop) : p → (p → q) → q := by
  intro hp hpq
  exact hpq hp

theorem modusTollens (p q : Prop) : (p → q) → ¬q → ¬p := by
  intro hpq hnq hp
  exact hnq (hpq hp)

theorem implicationTransitive (p q r : Prop) :
    (p → q) → (q → r) → (p → r) := by
  intro hpq hqr hp
  exact hqr (hpq hp)

theorem contrapositive (p q : Prop) : (p → q) → (¬q → ¬p) := by
  exact modusTollens p q

theorem contrapositiveEquiv (p q : Prop) :
    (p → q) ↔ (¬q → ¬p) := by
  constructor
  · exact contrapositive p q
  · intro h hp
    exact Classical.byContradiction (fun hnq => h hnq hp)

theorem conjunctionSwap (p q : Prop) : p ∧ q → q ∧ p := by
  intro hpq
  constructor
  · exact hpq.right
  · exact hpq.left

theorem disjunctionSwap (p q : Prop) : p ∨ q → q ∨ p := by
  intro hpq
  cases hpq with
  | inl hp => exact Or.inr hp
  | inr hq => exact Or.inl hq

theorem notOrEquiv (p q : Prop) :
    ¬(p ∨ q) ↔ ¬p ∧ ¬q := by
  constructor
  · intro hnot
    constructor
    · intro hp
      exact hnot (Or.inl hp)
    · intro hq
      exact hnot (Or.inr hq)
  · intro h hpq
    cases h with
    | intro hnp hnq =>
        cases hpq with
        | inl hp => exact hnp hp
        | inr hq => exact hnq hq

theorem notAndEquivClassical (p q : Prop) :
    ¬(p ∧ q) ↔ ¬p ∨ ¬q := by
  constructor
  · intro hnot
    cases Classical.em p with
    | inl hp =>
        exact Or.inr (fun hq => hnot (And.intro hp hq))
    | inr hnp => exact Or.inl hnp
  · intro h hpq
    cases h with
    | inl hnp => exact hnp hpq.left
    | inr hnq => exact hnq hpq.right

theorem resolutionSound (p q r : Prop) :
    (p ∨ q) → (¬p ∨ r) → q ∨ r := by
  intro hpq hnpr
  cases hpq with
  | inl hp =>
      cases hnpr with
      | inl hnp => exact False.elim (hnp hp)
      | inr hr => exact Or.inr hr
  | inr hq => exact Or.inl hq

structure TruthRow where
  p : Bool
  q : Bool
  notP : Bool
  notQ : Bool
  conjunction : Bool
  disjunction : Bool
  xor : Bool
  implication : Bool
  biconditional : Bool
  deriving DecidableEq, Repr

def truthRow (p q : Bool) : TruthRow :=
  { p := p
    q := q
    notP := !p
    notQ := !q
    conjunction := p && q
    disjunction := p || q
    xor := (p && !q) || (!p && q)
    implication := !p || q
    biconditional := p == q }

def truthRows : List TruthRow :=
  [truthRow false false,
   truthRow false true,
   truthRow true false,
   truthRow true true]

theorem truthRowsLength : truthRows.length = 4 := rfl

theorem negationMatchesTruth (p q : Bool) :
    (truthRow p q).notP = !p ∧ (truthRow p q).notQ = !q := by
  cases p <;> cases q <;> exact And.intro rfl rfl

theorem conjunctionMatchesTruth (p q : Bool) :
    (truthRow p q).conjunction = decide (p = true ∧ q = true) := by
  cases p <;> cases q <;> rfl

theorem disjunctionMatchesTruth (p q : Bool) :
    (truthRow p q).disjunction = decide (p = true ∨ q = true) := by
  cases p <;> cases q <;> rfl

theorem xorMatchesTruth (p q : Bool) :
    (truthRow p q).xor =
      decide ((p = true ∧ q = false) ∨ (p = false ∧ q = true)) := by
  cases p <;> cases q <;> rfl

theorem implicationMatchesTruth (p q : Bool) :
    (truthRow p q).implication = decide (p = true → q = true) := by
  cases p <;> cases q <;> rfl

theorem biconditionalMatchesTruth (p q : Bool) :
    (truthRow p q).biconditional = decide (p = true ↔ q = true) := by
  cases p <;> cases q <;> rfl

end CyberlProofs.Logic
