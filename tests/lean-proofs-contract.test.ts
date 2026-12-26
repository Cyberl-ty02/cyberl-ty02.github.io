import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { assertContains, assertNotContains } from "./assertions.ts";
import path from "node:path";
import { fileExists, readJson, readText } from "../tools/runtime-io.ts";

import {
  compareReferenceToTypeScript,
  extractAuditedTheorems,
  findForbiddenLeanConstructs,
  parseAxiomReport,
  parseReferenceJson,
  validateAxiomReport,
  validateReferencePayload,
} from "../tools/check-proofs.ts";

import { globFiles } from "../tools/runtime-io.ts";
const repositoryRoot = path.resolve(import.meta.dirname, "..");
const proofsRoot = path.join(repositoryRoot, "proofs");
const referencePath = path.join(proofsRoot, "reference.json");

const referenceCaseNames = [
  "b2-d3-m5-standard",
  "b2-d3-m5-frontier",
  "b2-d3-m3-frontier",
  "b1-d3-m5-frontier",
  "b2-d0-m0-frontier",
];

describe("Lean proof maintenance contract", () => {
  test("keeps the Lean-generated reference payload aligned with TypeScript", async () => {
    const payload = parseReferenceJson(await readText(referencePath));
    assert.strictEqual(payload.logic.length, 4);
    assert.deepStrictEqual(payload.complexity.map(item => item.name), referenceCaseNames);
    assert.deepStrictEqual(compareReferenceToTypeScript(payload), []);
  });

  test("rejects malformed reference JSON and noncanonical integers", async () => {
    const payload = parseReferenceJson(await readText(referencePath));
    assert.throws(() => parseReferenceJson("{"), { message: /not valid JSON/u });
    assert.throws(() => validateReferencePayload({ ...payload, unexpected: true }), { message: /unexpected key/u });
    const malformed = payload.complexity.map((item, index) =>
      index === 0 ? { ...item, generatedBfs: "01" } : item);
    assert.throws(() => validateReferencePayload({ ...payload, complexity: malformed }), { message: /canonical non-negative decimal integer/u });
  });

  test("scans executable Lean code while ignoring comments and strings", () => {
    const harmless = [
      "-- sorry admit axiom native_decide",
      "/- outer /- axiom -/ unsafe -/",
      'def label := "native_decide sorry"',
      "theorem ok : True := trivial",
    ].join("\n");
    assert.deepStrictEqual(findForbiddenLeanConstructs(harmless), []);
    assertContains(findForbiddenLeanConstructs("theorem bad : False := by\n  sorry"), "sorry at line 2");
    assertContains(findForbiddenLeanConstructs("unsafe def unsafeValue := 1"), "unsafe at line 1");
    assertContains(findForbiddenLeanConstructs("axiom shortcut : False"), "custom axiom at line 1");
  });

  test("keeps formal sources free of forbidden shortcuts and audits key results", async () => {
    const files = await globFiles("**/*.lean", proofsRoot);
    assert.ok(files.length >= 5);
    for (const relative of files.sort()) {
      const source = await readText(path.join(proofsRoot, relative));
      assert.deepStrictEqual(findForbiddenLeanConstructs(source), []);
    }

    const auditSource = await readText(path.join(proofsRoot, "ProofAudit.lean"));
    const names = extractAuditedTheorems(auditSource);
    assert.strictEqual(new Set(names).size, names.length);
    assertContains(names, "CyberlProofs.Logic.modusPonens");
    assertContains(names, "CyberlProofs.Logic.resolutionSound");
    assertContains(names, "CyberlProofs.Logic.notAndEquivClassical");
    assertContains(names, "CyberlProofs.SearchComplexity.idsByRoundsEqLayers");
    assertContains(names, "CyberlProofs.SearchComplexity.ceilDivLeIff");
    assertContains(names, "CyberlProofs.SearchComplexity.bfsFrontierStorageBoundary");
    assertContains(names, "CyberlProofs.SocialChoice.twoSumOneTo");
    assertContains(names, "CyberlProofs.SocialChoice.bordaFourTotal");
    assertContains(names, "CyberlProofs.SocialChoice.envyFreeFourSix");
    assertContains(names, "CyberlProofs.SocialChoice.dBeatsA");
    assertContains(names, "CyberlProofs.SocialChoice.noCondorcetWinner");
    assertContains(names, "CyberlProofs.SocialChoice.consensusHasCondorcetWinner");
    assertContains(names, "CyberlProofs.SocialChoice.swingCountA");
    assertContains(names, "CyberlProofs.SocialChoice.shapleyNumeratorA");
    assertContains(names, "CyberlProofs.SocialChoice.banzhafNumeratorA");
    assertContains(names, "CyberlProofs.SocialChoice.pivotalCountA");
  });

  test("accepts only reviewed kernel axioms in the audit report", () => {
    const report = parseAxiomReport([
      "'A' does not depend on any axioms",
      "'B' depends on axioms: [propext, Classical.choice, Quot.sound]",
    ].join("\n"));
    assert.deepStrictEqual(validateAxiomReport(report, ["A", "B"]), []);

    const rejected = parseAxiomReport("'A' depends on axioms: [sorryAx]");
    assert.deepStrictEqual(validateAxiomReport(rejected, ["A"]), ["A depends on disallowed axioms: sorryAx"]);
    assert.deepStrictEqual(validateAxiomReport(report, ["A"]), ["unexpected theorem in axiom audit: B"]);
    assert.deepStrictEqual(validateAxiomReport(report, ["A", "B", "C"]), ["missing axiom audit for C"]);
    assert.throws(() => parseAxiomReport("unrecognized audit line"), { message: /Unexpected/u });
  });

  test("keeps Lean outside normal checks, publishing, and the public runtime", async () => {
    const toolchain = (await readText(path.join(proofsRoot, "lean-toolchain"))).trim();
    assert.strictEqual(toolchain, "leanprover/lean4:v4.37.1");

    const lakefile = await readText(path.join(proofsRoot, "lakefile.toml"));
    assert.doesNotMatch(String(lakefile), /^\s*\[\[?require\]\]?/mu);
    assert.doesNotMatch(String(lakefile), /\bmathlib\b/iu);
    const manifest = await readJson(path.join(proofsRoot, "lake-manifest.json")) as {
      packages?: unknown;
    };
    assert.deepStrictEqual(manifest.packages, []);

    const packageJson = await readJson(path.join(repositoryRoot, "package.json")) as {
      scripts?: Record<string, string>;
    };
    assert.strictEqual(packageJson.scripts?.["check:proofs"], "node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON tools/check-proofs.ts");
    assertNotContains(packageJson.scripts?.check, "check:proofs");
    assertNotContains(packageJson.scripts?.build, "check:proofs");

    const workflow = await readText(path.join(
      repositoryRoot, ".github", "workflows", "proofs.yml",
    ));
    assertContains(workflow, "actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1");
    assertContains(workflow, "actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce");
    assertContains(workflow, "node-version-file: .node-version");
    assertContains(workflow, "npm install --global pnpm@12.30.1 --ignore-scripts");
    assertNotContains(workflow, "oven-sh/setup-bun@");
    assertContains(workflow, "https://github.com/leanprover/elan/releases/download/v4.5.0/elan-x86_64-unknown-linux-gnu.tar.gz");
    assertContains(workflow, "797beeb1244d07a6887942f85b32b5c03339c5a69adbb24ffa6ca747eb6bd5e4");
    assertContains(workflow, "\"$RUNNER_TEMP/elan/elan-init\" -y --default-toolchain none --no-modify-path");
    assertNotContains(workflow, "leanprover/lean-action@");
    assertContains(workflow, "lean --version");
    assertContains(workflow, "lake --version");
    assertContains(workflow, "pnpm run check:proofs");
    assert.match(String(workflow), /permissions:\s*\n\s+contents:\s+read/u);

    const ignore = await readText(path.join(repositoryRoot, ".gitignore"));
    assertContains(ignore, "proofs/.lake/");
    assert.strictEqual(await fileExists(path.join(repositoryRoot, "source", "proofs")), false);

    const readme = await readText(path.join(repositoryRoot, "README.md"));
    assertContains(readme, "pnpm run check:proofs");
    assertContains(readme, "proofs/README.md");
    const agents = await readText(path.join(repositoryRoot, "AGENTS.md"));
    assertContains(agents, "## Formal proofs (Lean)");
    assertContains(agents, "pnpm run check:proofs");
    assertContains(agents, "Core/Std");
    assertContains(agents, "native_decide");
    assertContains(agents, "mathlib");

    const logicArticle = await readText(path.join(
      repositoryRoot,
      "source", "_posts", "propositional-logic-resolution",
      "propositional-logic-resolution.md",
    ));
    assertContains(logicArticle, "proofs/CyberlProofs/Logic.lean");
    assertContains(logicArticle, "不是对 TypeScript 实现所有输入的完整形式化验证");

    const searchArticle = await readText(path.join(
      repositoryRoot,
      "source", "_posts", "ai-search-reasoning-notes", "ai-search-reasoning-notes.md",
    ));
    assertContains(searchArticle, "proofs/CyberlProofs/SearchComplexity.lean");
    assertContains(searchArticle, "不等同于对 TypeScript 实现所有输入的完整验证");

    const negotiationArticle = await readText(path.join(
      repositoryRoot,
      "source", "_posts", "negotiation-fairness-bargaining",
      "negotiation-fairness-bargaining.md",
    ));
    assertContains(negotiationArticle, "proofs/CyberlProofs/SocialChoice.lean");
    assertContains(negotiationArticle, "Lean 有限检查不等同于把所有议价模型都形式化");

    const votingArticle = await readText(path.join(
      repositoryRoot,
      "source", "_posts", "voting-social-choice-theory",
      "voting-social-choice-theory.md",
    ));
    assertContains(votingArticle, "proofs/CyberlProofs/SocialChoice.lean");
    assertContains(votingArticle, "bordaFourTotal");
    assertContains(votingArticle, "noCondorcetWinner");

    const cooperativeArticle = await readText(path.join(
      repositoryRoot,
      "source", "_posts", "cooperative-games-shapley-banzhaf",
      "cooperative-games-shapley-banzhaf.md",
    ));
    assertContains(cooperativeArticle, "proofs/CyberlProofs/SocialChoice.lean");
    assertContains(cooperativeArticle, "shapleyNumeratorA");

    const checkProofsSource = await readText(path.join(
      repositoryRoot, "tools", "check-proofs.ts",
    ));
    assertContains(checkProofsSource, "CyberlProofs.SocialChoice:olean");
  });
});
