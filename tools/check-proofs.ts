import fs from "node:fs";
import path from "node:path";

import { computeSearchComplexity } from "../frontend/search-study-models.ts";
import type { ComplexityModel } from "../frontend/search-study-models.ts";
import { logicTruthRow } from "../frontend/study-models.ts";

const repositoryRoot = path.resolve(import.meta.dir, "..");
const proofsRoot = path.join(repositoryRoot, "proofs");
const referencePath = path.join(proofsRoot, "reference.json");

const ALLOWED_AXIOMS = new Set(["propext", "Classical.choice", "Quot.sound"]);
const DECIMAL_PATTERN = /^(?:0|[1-9]\d*)$/u;

const LOGIC_FIELDS = [
  "p",
  "q",
  "notP",
  "notQ",
  "conjunction",
  "disjunction",
  "xor",
  "implication",
  "biconditional",
] as const;

const COMPLEXITY_CASE_NAMES = new Set([
  "b2-d3-m5-standard",
  "b2-d3-m5-frontier",
  "b2-d3-m3-frontier",
  "b1-d3-m5-frontier",
  "b2-d0-m0-frontier",
]);

const FORBIDDEN_LEAN_CONSTRUCTS: readonly (readonly [RegExp, string])[] = [
  [/\bsorry\b/gu, "sorry"],
  [/\badmit\b/gu, "admit"],
  [/\baxiom\b/gu, "custom axiom"],
  [/\bnative_decide\b/gu, "native_decide"],
  [/\bunsafe\b/gu, "unsafe"],
  [/\bimplemented_by\b/gu, "implemented_by"],
  [/\bextern\b/gu, "extern"],
  [/skipKernelTC/gu, "skipKernelTC"],
];

export type LeanTruthRow = {
  p: boolean;
  q: boolean;
  notP: boolean;
  notQ: boolean;
  conjunction: boolean;
  disjunction: boolean;
  xor: boolean;
  implication: boolean;
  biconditional: boolean;
};

export type LeanComplexityCase = {
  name: string;
  b: string;
  d: string;
  m: string;
  costStep: string;
  generatedPerSecond: string;
  timeLimit: string;
  memoryCapacity: string;
  model: ComplexityModel;
  generatedBfs: string;
  generatedDfs: string;
  generatedIds: string;
  storageBfs: string;
  storageDfs: string;
  storageIds: string;
  secondsBfs: string;
  secondsDfs: string;
  secondsIds: string;
  optimalCost: string;
  timeFitsBfs: boolean;
  timeFitsDfs: boolean;
  timeFitsIds: boolean;
  memoryFitsBfs: boolean;
  memoryFitsDfs: boolean;
  memoryFitsIds: boolean;
};

export type ProofReference = {
  logic: readonly LeanTruthRow[];
  complexity: readonly LeanComplexityCase[];
};

function requireRecord(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`${label} must be a JSON object.`);
  }
  return value as Record<string, unknown>;
}

function requireExactKeys(
  record: Record<string, unknown>,
  expected: readonly string[],
  label: string,
): void {
  const expectedSet = new Set(expected);
  for (const key of Object.keys(record)) {
    if (!expectedSet.has(key)) throw new Error(`${label} contains unexpected key: ${key}`);
  }
  for (const key of expected) {
    if (!(key in record)) throw new Error(`${label} is missing key: ${key}`);
  }
}

function requireString(record: Record<string, unknown>, key: string, label: string): string {
  const value = record[key];
  if (typeof value !== "string") throw new Error(`${label}.${key} must be a string.`);
  return value;
}

function requireBoolean(record: Record<string, unknown>, key: string, label: string): boolean {
  const value = record[key];
  if (typeof value !== "boolean") throw new Error(`${label}.${key} must be a boolean.`);
  return value;
}

function parseDecimalBigInt(text: string, label: string): bigint {
  if (!DECIMAL_PATTERN.test(text)) {
    throw new Error(`${label} must be a canonical non-negative decimal integer.`);
  }
  return BigInt(text);
}

export function parseSafeIntegerText(text: string, label: string): number {
  const value = parseDecimalBigInt(text, label);
  if (value > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new Error(`${label} exceeds Number.MAX_SAFE_INTEGER.`);
  }
  return Number(value);
}

export function validateReferencePayload(value: unknown): ProofReference {
  const root = requireRecord(value, "reference");
  requireExactKeys(root, ["logic", "complexity"], "reference");

  if (!Array.isArray(root.logic)) throw new Error("reference.logic must be an array.");
  const logic = root.logic.map((entry, index): LeanTruthRow => {
    const label = `reference.logic[${index}]`;
    const row = requireRecord(entry, label);
    requireExactKeys(row, LOGIC_FIELDS, label);
    return {
      p: requireBoolean(row, "p", label),
      q: requireBoolean(row, "q", label),
      notP: requireBoolean(row, "notP", label),
      notQ: requireBoolean(row, "notQ", label),
      conjunction: requireBoolean(row, "conjunction", label),
      disjunction: requireBoolean(row, "disjunction", label),
      xor: requireBoolean(row, "xor", label),
      implication: requireBoolean(row, "implication", label),
      biconditional: requireBoolean(row, "biconditional", label),
    };
  });

  if (!Array.isArray(root.complexity)) throw new Error("reference.complexity must be an array.");
  const complexity = root.complexity.map((entry, index): LeanComplexityCase => {
    const label = `reference.complexity[${index}]`;
    const item = requireRecord(entry, label);
    const stringKeys = [
      "name",
      "b",
      "d",
      "m",
      "costStep",
      "generatedPerSecond",
      "timeLimit",
      "memoryCapacity",
      "model",
      "generatedBfs",
      "generatedDfs",
      "generatedIds",
      "storageBfs",
      "storageDfs",
      "storageIds",
      "secondsBfs",
      "secondsDfs",
      "secondsIds",
      "optimalCost",
    ] as const;
    const booleanKeys = [
      "timeFitsBfs",
      "timeFitsDfs",
      "timeFitsIds",
      "memoryFitsBfs",
      "memoryFitsDfs",
      "memoryFitsIds",
    ] as const;
    requireExactKeys(item, [...stringKeys, ...booleanKeys], label);

    const strings = Object.fromEntries(
      stringKeys.map(key => [key, requireString(item, key, label)]),
    ) as Record<(typeof stringKeys)[number], string>;
    const model = strings.model;
    if (model !== "standard" && model !== "frontier") {
      throw new Error(`${label}.model must be "standard" or "frontier".`);
    }
    if (!strings.name) throw new Error(`${label}.name must not be empty.`);
    for (const key of stringKeys) {
      if (key === "name" || key === "model") continue;
      parseDecimalBigInt(strings[key], `${label}.${key}`);
    }
    return {
      name: strings.name,
      b: strings.b,
      d: strings.d,
      m: strings.m,
      costStep: strings.costStep,
      generatedPerSecond: strings.generatedPerSecond,
      timeLimit: strings.timeLimit,
      memoryCapacity: strings.memoryCapacity,
      model,
      generatedBfs: strings.generatedBfs,
      generatedDfs: strings.generatedDfs,
      generatedIds: strings.generatedIds,
      storageBfs: strings.storageBfs,
      storageDfs: strings.storageDfs,
      storageIds: strings.storageIds,
      secondsBfs: strings.secondsBfs,
      secondsDfs: strings.secondsDfs,
      secondsIds: strings.secondsIds,
      optimalCost: strings.optimalCost,
      timeFitsBfs: requireBoolean(item, "timeFitsBfs", label),
      timeFitsDfs: requireBoolean(item, "timeFitsDfs", label),
      timeFitsIds: requireBoolean(item, "timeFitsIds", label),
      memoryFitsBfs: requireBoolean(item, "memoryFitsBfs", label),
      memoryFitsDfs: requireBoolean(item, "memoryFitsDfs", label),
      memoryFitsIds: requireBoolean(item, "memoryFitsIds", label),
    };
  });

  return { logic, complexity };
}

export function parseReferenceJson(text: string): ProofReference {
  let value: unknown;
  try {
    value = JSON.parse(text) as unknown;
  } catch (error) {
    throw new Error(`reference.json is not valid JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
  return validateReferencePayload(value);
}

export function compareReferenceToTypeScript(reference: ProofReference): string[] {
  const problems: string[] = [];
  const inputs = [
    [false, false],
    [false, true],
    [true, false],
    [true, true],
  ] as const;
  if (reference.logic.length !== inputs.length) {
    problems.push(`logic row count: expected ${inputs.length}, received ${reference.logic.length}`);
  }
  inputs.forEach(([p, q], index) => {
    const row = reference.logic[index];
    if (row === undefined) return;
    if (row.p !== p || row.q !== q) {
      problems.push(`logic row ${index}: expected inputs (${p}, ${q})`);
      return;
    }
    const expected = logicTruthRow(p, q);
    for (const field of LOGIC_FIELDS) {
      if (row[field] !== expected[field]) {
        problems.push(`logic row ${index}.${field}: expected ${String(expected[field])}, received ${String(row[field])}`);
      }
    }
  });

  const seenNames = new Set<string>();
  for (const item of reference.complexity) {
    if (seenNames.has(item.name)) problems.push(`duplicate complexity case: ${item.name}`);
    seenNames.add(item.name);
    if (!COMPLEXITY_CASE_NAMES.has(item.name)) {
      problems.push(`unexpected complexity case: ${item.name}`);
    }
    const label = `complexity ${item.name}`;
    let inputsValid = true;
    const safeInput = (text: string, field: string): number => {
      try {
        return parseSafeIntegerText(text, `${label}.${field}`);
      } catch (error) {
        inputsValid = false;
        problems.push(error instanceof Error ? error.message : String(error));
        return 0;
      }
    };
    const b = safeInput(item.b, "b");
    const d = safeInput(item.d, "d");
    const m = safeInput(item.m, "m");
    const costStep = safeInput(item.costStep, "costStep");
    const generatedPerSecond = safeInput(item.generatedPerSecond, "generatedPerSecond");
    const timeLimit = safeInput(item.timeLimit, "timeLimit");
    const memoryCapacity = safeInput(item.memoryCapacity, "memoryCapacity");
    if (!inputsValid) continue;

    let result;
    try {
      result = computeSearchComplexity({
        b, d, m, costStep, generatedPerSecond, timeLimit, memoryCapacity, model: item.model,
      });
    } catch (error) {
      problems.push(`${label}: TypeScript model rejected reference input: ${error instanceof Error ? error.message : String(error)}`);
      continue;
    }

    const bigintComparisons: readonly (readonly [string, bigint, string])[] = [
      ["generatedBfs", result.generated.bfs, item.generatedBfs],
      ["generatedDfs", result.generated.dfs, item.generatedDfs],
      ["generatedIds", result.generated.ids, item.generatedIds],
      ["storageBfs", result.storage.bfs, item.storageBfs],
      ["storageDfs", result.storage.dfs, item.storageDfs],
      ["storageIds", result.storage.ids, item.storageIds],
      ["secondsBfs", result.seconds.bfs, item.secondsBfs],
      ["secondsDfs", result.seconds.dfs, item.secondsDfs],
      ["secondsIds", result.seconds.ids, item.secondsIds],
      ["optimalCost", result.optimalCost, item.optimalCost],
    ];
    for (const [field, expected, received] of bigintComparisons) {
      if (expected.toString() !== received) {
        problems.push(`${label}.${field}: expected ${expected.toString()}, received ${received}`);
      }
    }
    const booleanComparisons: readonly (readonly [string, boolean, boolean])[] = [
      ["timeFitsBfs", result.timeFits.bfs, item.timeFitsBfs],
      ["timeFitsDfs", result.timeFits.dfs, item.timeFitsDfs],
      ["timeFitsIds", result.timeFits.ids, item.timeFitsIds],
      ["memoryFitsBfs", result.memoryFits.bfs, item.memoryFitsBfs],
      ["memoryFitsDfs", result.memoryFits.dfs, item.memoryFitsDfs],
      ["memoryFitsIds", result.memoryFits.ids, item.memoryFitsIds],
    ];
    for (const [field, expected, received] of booleanComparisons) {
      if (expected !== received) {
        problems.push(`${label}.${field}: expected ${String(expected)}, received ${String(received)}`);
      }
    }
  }
  for (const name of COMPLEXITY_CASE_NAMES) {
    if (!seenNames.has(name)) problems.push(`missing complexity case: ${name}`);
  }
  return problems;
}

export function stripLeanTrivia(source: string): string {
  let result = "";
  let index = 0;
  let blockDepth = 0;
  while (index < source.length) {
    if (blockDepth > 0) {
      if (source.startsWith("/-", index)) {
        blockDepth += 1;
        index += 2;
      } else if (source.startsWith("-/", index)) {
        blockDepth -= 1;
        index += 2;
      } else {
        if (source[index] === "\n") result += "\n";
        index += 1;
      }
      continue;
    }
    if (source.startsWith("/-", index)) {
      blockDepth = 1;
      index += 2;
      continue;
    }
    if (source.startsWith("--", index)) {
      while (index < source.length && source[index] !== "\n") index += 1;
      continue;
    }
    if (source[index] === '"') {
      index += 1;
      while (index < source.length) {
        if (source[index] === "\\") {
          index += 2;
          continue;
        }
        if (source[index] === '"') {
          index += 1;
          break;
        }
        if (source[index] === "\n") result += "\n";
        index += 1;
      }
      result += " ";
      continue;
    }
    result += source[index] ?? "";
    index += 1;
  }
  return result;
}

export function findForbiddenLeanConstructs(source: string): string[] {
  const stripped = stripLeanTrivia(source);
  const problems: string[] = [];
  for (const [pattern, label] of FORBIDDEN_LEAN_CONSTRUCTS) {
    for (const match of stripped.matchAll(pattern)) {
      const offset = match.index;
      const line = stripped.slice(0, offset).split("\n").length;
      problems.push(`${label} at line ${line}`);
    }
  }
  return problems;
}

export function extractAuditedTheorems(source: string): string[] {
  return [...source.matchAll(/^#print axioms\s+([A-Za-z0-9_.]+)\s*$/gmu)].flatMap(match => {
    const name = match[1];
    return name === undefined ? [] : [name];
  });
}

export type AxiomReport = ReadonlyMap<string, readonly string[]>;

export function parseAxiomReport(output: string): AxiomReport {
  const report = new Map<string, readonly string[]>();
  for (const rawLine of output.split(/\r?\n/u)) {
    const line = rawLine.trim();
    if (!line) continue;
    const none = /^'([^']+)' does not depend on any axioms$/u.exec(line);
    const dependencies = /^'([^']+)' depends on axioms: \[([^\]]*)\]$/u.exec(line);
    const name = none?.[1] ?? dependencies?.[1];
    if (name === undefined) throw new Error(`Unexpected Lean axiom audit output: ${line}`);
    if (report.has(name)) throw new Error(`Duplicate Lean axiom audit entry: ${name}`);
    if (none !== null) {
      report.set(name, []);
    } else {
      const rawAxioms = dependencies?.[2] ?? "";
      const axioms = rawAxioms.split(",").map(value => value.trim()).filter(Boolean);
      report.set(name, axioms);
    }
  }
  return report;
}

export function validateAxiomReport(
  report: AxiomReport,
  expectedNames: readonly string[],
): string[] {
  const problems: string[] = [];
  const expected = new Set(expectedNames);
  for (const name of expectedNames) {
    if (!report.has(name)) problems.push(`missing axiom audit for ${name}`);
  }
  for (const name of report.keys()) {
    if (!expected.has(name)) problems.push(`unexpected theorem in axiom audit: ${name}`);
  }
  for (const [name, axioms] of report) {
    const disallowed = axioms.filter(axiom => !ALLOWED_AXIOMS.has(axiom));
    if (disallowed.length > 0) {
      problems.push(`${name} depends on disallowed axioms: ${disallowed.join(", ")}`);
    }
  }
  return problems;
}

type ProcessResult = {
  exitCode: number;
  timedOut: boolean;
  stdout: string;
  stderr: string;
};

async function runProcess(
  command: string,
  args: readonly string[],
  cwd: string,
  timeoutMs: number,
): Promise<ProcessResult> {
  const child = Bun.spawn([command, ...args], {
    cwd,
    stdout: "pipe",
    stderr: "pipe",
  });
  const stdoutPromise = new Response(child.stdout).text();
  const stderrPromise = new Response(child.stderr).text();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<"timeout">(resolve => {
    timer = setTimeout(() => {
      try {
        if (child.exitCode === null) child.kill("SIGKILL");
      } catch {
        // The process may have exited between the check and the kill request.
      }
      resolve("timeout");
    }, timeoutMs);
  });
  try {
    const winner: number | "timeout" = await Promise.race([
      child.exited,
      timeoutPromise,
    ]);
    if (winner === "timeout") {
      await child.exited;
      const [stdout, stderr] = await Promise.all([stdoutPromise, stderrPromise]);
      return { exitCode: child.exitCode ?? -1, timedOut: true, stdout, stderr };
    }
    const [stdout, stderr] = await Promise.all([stdoutPromise, stderrPromise]);
    return { exitCode: winner, timedOut: false, stdout, stderr };
  } finally {
    if (timer !== undefined) clearTimeout(timer);
    if (child.exitCode === null) {
      try {
        child.kill("SIGKILL");
      } catch {
        // Preserve the original command result if termination races with exit.
      }
      await child.exited;
    }
  }
}

function compactOutput(text: string, limit = 4000): string {
  const trimmed = text.trim();
  return trimmed.length <= limit ? trimmed : `${trimmed.slice(0, limit)}\n…`;
}

async function runRequired(
  command: string,
  args: readonly string[],
  cwd: string,
  timeoutMs: number,
  label: string,
): Promise<ProcessResult> {
  const result = await runProcess(command, args, cwd, timeoutMs);
  if (result.timedOut || result.exitCode !== 0) {
    const status = result.timedOut ? `timed out after ${timeoutMs} ms` : `exited with ${result.exitCode}`;
    throw new Error(
      `${label} ${status}.` +
      (result.stderr.trim() ? `\n${compactOutput(result.stderr)}` : "") +
      (result.stdout.trim() ? `\n${compactOutput(result.stdout)}` : ""),
    );
  }
  return result;
}

function resolveToolchainVersion(contents: string): string {
  const match = /^leanprover\/lean4:v(\d+\.\d+\.\d+)$/u.exec(contents.trim());
  if (match?.[1] === undefined) {
    throw new Error("proofs/lean-toolchain must pin an official stable Lean 4 release.");
  }
  return match[1];
}

async function requireLeanToolchain(): Promise<{ lake: string; version: string }> {
  const toolchainContents = await Bun.file(path.join(proofsRoot, "lean-toolchain")).text();
  const version = resolveToolchainVersion(toolchainContents);
  const lake = Bun.which("lake");
  const lean = Bun.which("lean");
  if (lake === null || lean === null) {
    throw new Error(
      `Lean ${version} with Lake is required for check:proofs. ` +
      "Install the official Lean 4 toolchain (for example with Elan) so `lean` and `lake` are on PATH. " +
      "The unrelated LeanCloud `lean-cli` package does not provide Lean 4 or Lake.",
    );
  }
  const versionResult = await runProcess(lean, ["--version"], proofsRoot, 15_000);
  const expectedPrefix = `Lean (version ${version},`;
  if (versionResult.timedOut || versionResult.exitCode !== 0 ||
      !versionResult.stdout.includes(expectedPrefix)) {
    throw new Error(
      `Expected ${expectedPrefix} from lean, received: ${compactOutput(versionResult.stdout || versionResult.stderr) || "<no output>"}`,
    );
  }
  return { lake, version };
}

function assertReferenceWriteTarget(): void {
  const resolved = path.resolve(referencePath);
  const rootPrefix = `${path.resolve(proofsRoot)}${path.sep}`;
  if (!resolved.startsWith(rootPrefix)) {
    throw new Error("Refusing to write reference.json outside proofs/.");
  }
  try {
    const stats = fs.lstatSync(resolved);
    if (stats.isSymbolicLink() || !stats.isFile()) {
      throw new Error("Refusing to replace reference.json through a symlink or non-file.");
    }
  } catch (error) {
    if (!(error instanceof Error && "code" in error && error.code === "ENOENT")) throw error;
  }
}

async function main(): Promise<void> {
  const refreshReference = process.argv.includes("--refresh-reference");
  const { lake, version } = await requireLeanToolchain();
  const leanSources: { relative: string; source: string }[] = [];
  const leanGlob = new Bun.Glob("**/*.lean");
  for await (const relative of leanGlob.scan({ cwd: proofsRoot, onlyFiles: true })) {
    leanSources.push({ relative, source: await Bun.file(path.join(proofsRoot, relative)).text() });
  }
  leanSources.sort((left, right) => left.relative.localeCompare(right.relative));
  if (leanSources.length === 0) throw new Error("No Lean proof sources found.");

  const sourceProblems = leanSources.flatMap(({ relative, source }) =>
    findForbiddenLeanConstructs(source).map(problem => `${relative}: ${problem}`));
  if (sourceProblems.length > 0) {
    throw new Error(`Forbidden Lean constructs found:\n${sourceProblems.join("\n")}`);
  }

  const lakefile = await Bun.file(path.join(proofsRoot, "lakefile.toml")).text();
  if (/^\s*\[\[?require\]\]?/mu.test(lakefile) || /\bmathlib\b/iu.test(lakefile)) {
    throw new Error("LFVP 1.0 keeps proofs on Lean Core/Std without Lake or mathlib dependencies.");
  }
  const manifestPath = path.join(proofsRoot, "lake-manifest.json");
  if (await Bun.file(manifestPath).exists()) {
    let manifestValue: unknown;
    try {
      manifestValue = JSON.parse(await Bun.file(manifestPath).text()) as unknown;
    } catch (error) {
      throw new Error(`proofs/lake-manifest.json is not valid JSON: ${error instanceof Error ? error.message : String(error)}`);
    }
    const manifest = requireRecord(manifestValue, "proofs/lake-manifest.json");
    if (!Array.isArray(manifest.packages) || manifest.packages.length !== 0) {
      throw new Error("LFVP 1.0 keeps proofs free of external Lake packages.");
    }
  }

  await runRequired(
    lake,
    [
      "build",
      "CyberlProofs.Logic:olean",
      "CyberlProofs.SearchComplexity:olean",
      "CyberlProofs.SocialChoice:olean",
    ],
    proofsRoot,
    180_000,
    "`lake build CyberlProofs.Logic:olean CyberlProofs.SearchComplexity:olean CyberlProofs.SocialChoice:olean`",
  );
  await runRequired(
    lake,
    ["env", "lean", "-DwarningAsError=true", "-DautoImplicit=false", "CyberlProofs.lean"],
    proofsRoot,
    120_000,
    "Lean root-module check",
  );

  const auditSource = await Bun.file(path.join(proofsRoot, "ProofAudit.lean")).text();
  const auditedTheorems = extractAuditedTheorems(auditSource);
  if (auditedTheorems.length === 0) throw new Error("ProofAudit.lean does not audit any theorems.");
  const auditResult = await runRequired(
    lake, ["env", "lean", "-DwarningAsError=true", "-DautoImplicit=false", "ProofAudit.lean"],
    proofsRoot, 120_000, "Lean axiom audit",
  );
  const auditProblems = validateAxiomReport(
    parseAxiomReport(auditResult.stdout),
    auditedTheorems,
  );
  if (auditProblems.length > 0) {
    throw new Error(`Axiom audit failed:\n${auditProblems.join("\n")}`);
  }

  const referenceResult = await runRequired(
    lake, ["env", "lean", "--run", "ProofsReference.lean"], proofsRoot, 120_000,
    "Lean reference model",
  );
  const output = referenceResult.stdout.trim();
  const reference = parseReferenceJson(output);
  if (refreshReference) {
    assertReferenceWriteTarget();
    await Bun.write(referencePath, `${output}\n`);
  }
  const committed = (await Bun.file(referencePath).text()).trim();
  if (committed !== output) {
    throw new Error(
      "Lean reference output differs from proofs/reference.json. " +
      "Review the change, then run `bun run tools/check-proofs.ts --refresh-reference`.",
    );
  }

  const comparisonProblems = compareReferenceToTypeScript(reference);
  if (comparisonProblems.length > 0) {
    throw new Error(`Lean/TypeScript reference mismatch:\n${comparisonProblems.join("\n")}`);
  }

  const usedAxioms = new Set<string>();
  for (const axioms of parseAxiomReport(auditResult.stdout).values()) {
    for (const axiom of axioms) usedAxioms.add(axiom);
  }
  console.log(
    `Formal proof checks passed: Lean ${version}; ${leanSources.length} source files; ` +
    `${auditedTheorems.length} audited theorems; ${reference.logic.length} logic rows and ` +
    `${reference.complexity.length} complexity cases matched TypeScript. ` +
    `Standard axioms used: ${[...usedAxioms].sort().join(", ") || "none"}.`,
  );
}

if (import.meta.main) {
  try {
    await main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}
