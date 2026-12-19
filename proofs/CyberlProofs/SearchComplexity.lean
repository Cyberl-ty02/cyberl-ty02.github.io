namespace CyberlProofs.SearchComplexity

def rangeSum (f : Nat → Nat) : Nat → Nat
  | 0 => f 0
  | n + 1 => rangeSum f n + f (n + 1)

def geom (b d : Nat) : Nat :=
  rangeSum (fun i => b ^ i) d

def idsByRounds (b d : Nat) : Nat :=
  rangeSum (fun round => geom b round) d

def idsByLayers (b d : Nat) : Nat :=
  rangeSum (fun depth => (d - depth + 1) * b ^ depth) d

def bfsFrontierGenerated (b d m : Nat) : Nat :=
  geom b d + if d < m then (b ^ d - 1) * b else 0

def bfsFrontierStorage (b d m : Nat) : Nat :=
  b ^ d + if d < m then (b ^ d - 1) * (b - 1) else 0

def ceilDiv (nodes rate : Nat) : Nat :=
  (nodes + rate - 1) / rate

theorem geomZero (b : Nat) : geom b 0 = 1 := rfl

theorem geomSucc (b d : Nat) :
    geom b (d + 1) = geom b d + b ^ (d + 1) := rfl

theorem rangeSumAdd (f g : Nat → Nat) (n : Nat) :
    rangeSum (fun i => f i + g i) n = rangeSum f n + rangeSum g n := by
  induction n with
  | zero => rfl
  | succ n ih =>
      change rangeSum (fun i => f i + g i) n + (f (n + 1) + g (n + 1)) =
        (rangeSum f n + f (n + 1)) + (rangeSum g n + g (n + 1))
      rw [ih]
      omega

theorem rangeSumCongr (f g : Nat → Nat) (n : Nat)
    (h : ∀ i, i ≤ n → f i = g i) :
    rangeSum f n = rangeSum g n := by
  induction n with
  | zero => exact h 0 (Nat.le_refl 0)
  | succ n ih =>
      change rangeSum f n + f (n + 1) = rangeSum g n + g (n + 1)
      rw [ih (fun i hi => h i (Nat.le_trans hi (Nat.le_succ n)))]
      rw [h (n + 1) (Nat.le_refl (n + 1))]

theorem geomOne (d : Nat) : geom 1 d = d + 1 := by
  induction d with
  | zero => rfl
  | succ d ih =>
      change geom 1 d + 1 ^ (d + 1) = d + 1 + 1
      rw [ih, Nat.one_pow]

theorem geomClosed (b d : Nat) (hb : 1 ≤ b) :
    (b - 1) * geom b d + 1 = b ^ (d + 1) := by
  induction d with
  | zero =>
      rw [geomZero, Nat.mul_one, Nat.pow_one]
      exact Nat.sub_add_cancel hb
  | succ d ih =>
      rw [geomSucc]
      calc
        (b - 1) * (geom b d + b ^ (d + 1)) + 1
            = ((b - 1) * geom b d + 1) +
                (b - 1) * b ^ (d + 1) := by
              rw [Nat.mul_add]
              omega
        _ = b ^ (d + 1) + (b - 1) * b ^ (d + 1) := by
              rw [ih]
        _ = 1 * b ^ (d + 1) + (b - 1) * b ^ (d + 1) := by
              rw [Nat.one_mul]
        _ = (1 + (b - 1)) * b ^ (d + 1) := by
              rw [Nat.add_mul]
        _ = b * b ^ (d + 1) := by
              rw [Nat.add_comm 1 (b - 1), Nat.sub_add_cancel hb]
        _ = b ^ (d + 2) := by
              rw [Nat.pow_succ]
              exact Nat.mul_comm b (b ^ (d + 1))

theorem geomSuccGt (b d : Nat) (hb : 1 ≤ b) :
    geom b d < geom b (d + 1) := by
  rw [geomSucc]
  exact Nat.lt_add_of_pos_right (Nat.pow_pos hb)

theorem geomMonotone (b : Nat) (hb : 1 ≤ b) {n m : Nat} (hnm : n ≤ m) :
    geom b n ≤ geom b m := by
  induction hnm with
  | refl => exact Nat.le_refl (geom b n)
  | step _ ih =>
      exact Nat.le_trans ih (Nat.le_of_lt (geomSuccGt b _ hb))

theorem idsByRoundsSucc (b d : Nat) :
    idsByRounds b (d + 1) = idsByRounds b d + geom b (d + 1) := rfl

private theorem idsByLayersPrefix (b d : Nat) :
    rangeSum (fun depth => (d + 1 - depth + 1) * b ^ depth) d =
      idsByLayers b d + geom b d := by
  unfold idsByLayers geom
  rw [← rangeSumAdd]
  apply rangeSumCongr
  intro depth hdepth
  have hsub : d + 1 - depth + 1 = (d - depth + 1) + 1 := by
    omega
  rw [hsub, Nat.add_mul, Nat.one_mul]

theorem idsByRoundsEqLayers (b d : Nat) :
    idsByRounds b d = idsByLayers b d := by
  induction d with
  | zero => rfl
  | succ d ih =>
      rw [idsByRoundsSucc, ih, geomSucc]
      change idsByLayers b d + (geom b d + b ^ (d + 1)) =
        rangeSum (fun depth => (d + 1 - depth + 1) * b ^ depth) (d + 1)
      rw [rangeSum, idsByLayersPrefix]
      have hlast :
          (d + 1 - (d + 1) + 1) * b ^ (d + 1) = b ^ (d + 1) := by
        rw [Nat.sub_self, Nat.zero_add, Nat.one_mul]
      rw [hlast, Nat.add_assoc]

theorem idsByRoundsOneDouble (d : Nat) :
    2 * idsByRounds 1 d = (d + 1) * (d + 2) := by
  induction d with
  | zero => rfl
  | succ d ih =>
      rw [idsByRoundsSucc, geomOne, Nat.mul_add, ih]
      calc
        (d + 1) * (d + 2) + 2 * (d + 2)
            = ((d + 1) + 2) * (d + 2) := by
              rw [← Nat.add_mul]
        _ = (d + 3) * (d + 2) := by
              rw [show (d + 1) + 2 = d + 3 by omega]
        _ = (d + 2) * (d + 3) := Nat.mul_comm (d + 3) (d + 2)

theorem ceilDivLeIff (nodes rate limit : Nat) (hrate : 0 < rate) :
    ceilDiv nodes rate ≤ limit ↔ nodes ≤ limit * rate := by
  unfold ceilDiv
  rw [Nat.div_le_iff_le_mul hrate]
  omega

theorem bfsFrontierGeneratedBoundary (b d : Nat) :
    bfsFrontierGenerated b d d = geom b d := by
  unfold bfsFrontierGenerated
  rw [ite_eq_right (Nat.lt_irrefl d), Nat.add_zero]

theorem bfsFrontierStorageBoundary (b d : Nat) :
    bfsFrontierStorage b d d = b ^ d := by
  unfold bfsFrontierStorage
  rw [ite_eq_right (Nat.lt_irrefl d), Nat.add_zero]

end CyberlProofs.SearchComplexity
