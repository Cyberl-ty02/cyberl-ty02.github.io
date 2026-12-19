import CyberlProofs.Logic
import CyberlProofs.SearchComplexity

open CyberlProofs.Logic
open CyberlProofs.SearchComplexity

namespace CyberlProofs.Reference

def boolJson (value : Bool) : String :=
  if value then "true" else "false"

def truthRowJson (row : TruthRow) : String :=
  "{" ++
  "\"p\":" ++ boolJson row.p ++ "," ++
  "\"q\":" ++ boolJson row.q ++ "," ++
  "\"notP\":" ++ boolJson row.notP ++ "," ++
  "\"notQ\":" ++ boolJson row.notQ ++ "," ++
  "\"conjunction\":" ++ boolJson row.conjunction ++ "," ++
  "\"disjunction\":" ++ boolJson row.disjunction ++ "," ++
  "\"xor\":" ++ boolJson row.xor ++ "," ++
  "\"implication\":" ++ boolJson row.implication ++ "," ++
  "\"biconditional\":" ++ boolJson row.biconditional ++ "}"

def logicJson : String :=
  "[" ++ truthRowJson (truthRow false false) ++ "," ++
    truthRowJson (truthRow false true) ++ "," ++
    truthRowJson (truthRow true false) ++ "," ++
    truthRowJson (truthRow true true) ++ "]"

structure ComplexityCase where
  name : String
  b : Nat
  d : Nat
  m : Nat
  costStep : Nat
  generatedPerSecond : Nat
  timeLimit : Nat
  memoryCapacity : Nat
  frontier : Bool

def complexityJson (item : ComplexityCase) : String :=
  let levelD := item.b ^ item.d
  let extraGenerated := if item.d < item.m then (levelD - 1) * item.b else 0
  let extraStorage := if item.d < item.m then (levelD - 1) * (item.b - 1) else 0
  let bfsGenerated := geom item.b item.d + extraGenerated
  let dfsGenerated := geom item.b item.m
  let idsGenerated := idsByRounds item.b item.d
  let bfsStandardStorage := levelD
  let dfsStandardStorage := item.b * item.m + 1
  let idsStandardStorage := item.b * item.d + 1
  let bfsFrontier := levelD + extraStorage
  let dfsFrontier := 1 + (item.b - 1) * item.m
  let idsFrontier := 1 + (item.b - 1) * item.d
  let chosenBfsGenerated :=
    if item.frontier then bfsGenerated else geom item.b item.d
  let chosenBfsStorage :=
    if item.frontier then bfsFrontier else bfsStandardStorage
  let chosenDfsStorage :=
    if item.frontier then dfsFrontier else dfsStandardStorage
  let chosenIdsStorage :=
    if item.frontier then idsFrontier else idsStandardStorage
  let bfsSeconds := ceilDiv chosenBfsGenerated item.generatedPerSecond
  let dfsSeconds := ceilDiv dfsGenerated item.generatedPerSecond
  let idsSeconds := ceilDiv idsGenerated item.generatedPerSecond
  let optimalCost := item.costStep * item.d
  let modelName := if item.frontier then "frontier" else "standard"
  "{" ++
  "\"name\":\"" ++ item.name ++ "\"," ++
  "\"b\":\"" ++ toString item.b ++ "\"," ++
  "\"d\":\"" ++ toString item.d ++ "\"," ++
  "\"m\":\"" ++ toString item.m ++ "\"," ++
  "\"costStep\":\"" ++ toString item.costStep ++ "\"," ++
  "\"generatedPerSecond\":\"" ++ toString item.generatedPerSecond ++ "\"," ++
  "\"timeLimit\":\"" ++ toString item.timeLimit ++ "\"," ++
  "\"memoryCapacity\":\"" ++ toString item.memoryCapacity ++ "\"," ++
  "\"model\":\"" ++ modelName ++ "\"," ++
  "\"generatedBfs\":\"" ++ toString chosenBfsGenerated ++ "\"," ++
  "\"generatedDfs\":\"" ++ toString dfsGenerated ++ "\"," ++
  "\"generatedIds\":\"" ++ toString idsGenerated ++ "\"," ++
  "\"storageBfs\":\"" ++ toString chosenBfsStorage ++ "\"," ++
  "\"storageDfs\":\"" ++ toString chosenDfsStorage ++ "\"," ++
  "\"storageIds\":\"" ++ toString chosenIdsStorage ++ "\"," ++
  "\"secondsBfs\":\"" ++ toString bfsSeconds ++ "\"," ++
  "\"secondsDfs\":\"" ++ toString dfsSeconds ++ "\"," ++
  "\"secondsIds\":\"" ++ toString idsSeconds ++ "\"," ++
  "\"optimalCost\":\"" ++ toString optimalCost ++ "\"," ++
  "\"timeFitsBfs\":" ++ boolJson (decide (bfsSeconds ≤ item.timeLimit)) ++ "," ++
  "\"timeFitsDfs\":" ++ boolJson (decide (dfsSeconds ≤ item.timeLimit)) ++ "," ++
  "\"timeFitsIds\":" ++ boolJson (decide (idsSeconds ≤ item.timeLimit)) ++ "," ++
  "\"memoryFitsBfs\":" ++
    boolJson (decide (chosenBfsStorage ≤ item.memoryCapacity)) ++ "," ++
  "\"memoryFitsDfs\":" ++
    boolJson (decide (chosenDfsStorage ≤ item.memoryCapacity)) ++ "," ++
  "\"memoryFitsIds\":" ++
    boolJson (decide (chosenIdsStorage ≤ item.memoryCapacity)) ++ "}"

def caseStandard : ComplexityCase :=
  { name := "b2-d3-m5-standard"
    b := 2, d := 3, m := 5, costStep := 1
    generatedPerSecond := 10, timeLimit := 1, memoryCapacity := 8
    frontier := false }

def caseFrontier : ComplexityCase :=
  { name := "b2-d3-m5-frontier"
    b := 2, d := 3, m := 5, costStep := 2
    generatedPerSecond := 10, timeLimit := 3, memoryCapacity := 15
    frontier := true }

def caseBoundary : ComplexityCase :=
  { name := "b2-d3-m3-frontier"
    b := 2, d := 3, m := 3, costStep := 1
    generatedPerSecond := 1, timeLimit := 100, memoryCapacity := 8
    frontier := true }

def caseChain : ComplexityCase :=
  { name := "b1-d3-m5-frontier"
    b := 1, d := 3, m := 5, costStep := 1
    generatedPerSecond := 1, timeLimit := 10, memoryCapacity := 1
    frontier := true }

def caseRoot : ComplexityCase :=
  { name := "b2-d0-m0-frontier"
    b := 2, d := 0, m := 0, costStep := 1
    generatedPerSecond := 1, timeLimit := 1, memoryCapacity := 1
    frontier := true }

def complexityJsonAll : String :=
  "[" ++ complexityJson caseStandard ++ "," ++
    complexityJson caseFrontier ++ "," ++
    complexityJson caseBoundary ++ "," ++
    complexityJson caseChain ++ "," ++
    complexityJson caseRoot ++ "]"

def documentJson : String :=
  "{\"logic\":" ++ logicJson ++ ",\"complexity\":" ++ complexityJsonAll ++ "}"

end CyberlProofs.Reference

def main : IO Unit := do
  IO.println CyberlProofs.Reference.documentJson
