import { describe, test } from "node:test";
import { expect } from "./expect.ts";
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
    expect(payload.logic).toHaveLength(4);
    expect(payload.complexity.map(item => item.name)).toEqual(referenceCaseNames);
    expect(compareReferenceToTypeScript(payload)).toEqual([]);
  });

  test("rejects malformed reference JSON and noncanonical integers", async () => {
    const payload = parseReferenceJson(await readText(referencePath));
    expect(() => parseReferenceJson("{")).toThrow("not valid JSON");
    expect(() => validateReferencePayload({ ...payload, unexpected: true }))
      .toThrow("unexpected key");
    const malformed = payload.complexity.map((item, index) =>
      index === 0 ? { ...item, generatedBfs: "01" } : item);
    expect(() => validateReferencePayload({ ...payload, complexity: malformed }))
      .toThrow("canonical non-negative decimal integer");
  });

  test("scans executable Lean code while ignoring comments and strings", () => {
    const harmless = [
      "-- sorry admit axiom native_decide",
      "/- outer /- axiom -/ unsafe -/",
      'def label := "native_decide sorry"',
      "theorem ok : True := trivial",
    ].join("\n");
    expect(findForbiddenLeanConstructs(harmless)).toEqual([]);
    expect(findForbiddenLeanConstructs("theorem bad : False := by\n  sorry"))
      .toContain("sorry at line 2");
    expect(findForbiddenLeanConstructs("unsafe def unsafeValue := 1"))
      .toContain("unsafe at line 1");
    expect(findForbiddenLeanConstructs("axiom shortcut : False"))
      .toContain("custom axiom at line 1");
  });

  test("keeps formal sources free of forbidden shortcuts and audits key results", async () => {
    const files = await globFiles("**/*.lean", proofsRoot);
    expect(files.length).toBeGreaterThanOrEqual(5);
    for (const relative of files.sort()) {
      const source = await readText(path.join(proofsRoot, relative));
      expect(findForbiddenLeanConstructs(source)).toEqual([]);
    }

    const auditSource = await readText(path.join(proofsRoot, "ProofAudit.lean"));
    const names = extractAuditedTheorems(auditSource);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toContain("CyberlProofs.Logic.modusPonens");
    expect(names).toContain("CyberlProofs.Logic.resolutionSound");
    expect(names).toContain("CyberlProofs.Logic.notAndEquivClassical");
    expect(names).toContain("CyberlProofs.SearchComplexity.idsByRoundsEqLayers");
    expect(names).toContain("CyberlProofs.SearchComplexity.ceilDivLeIff");
    expect(names).toContain("CyberlProofs.SearchComplexity.bfsFrontierStorageBoundary");
    expect(names).toContain("CyberlProofs.SocialChoice.twoSumOneTo");
    expect(names).toContain("CyberlProofs.SocialChoice.bordaFourTotal");
    expect(names).toContain("CyberlProofs.SocialChoice.envyFreeFourSix");
    expect(names).toContain("CyberlProofs.SocialChoice.dBeatsA");
    expect(names).toContain("CyberlProofs.SocialChoice.noCondorcetWinner");
    expect(names).toContain("CyberlProofs.SocialChoice.consensusHasCondorcetWinner");
    expect(names).toContain("CyberlProofs.SocialChoice.swingCountA");
    expect(names).toContain("CyberlProofs.SocialChoice.shapleyNumeratorA");
    expect(names).toContain("CyberlProofs.SocialChoice.banzhafNumeratorA");
    expect(names).toContain("CyberlProofs.SocialChoice.pivotalCountA");
  });

  test("accepts only reviewed kernel axioms in the audit report", () => {
    const report = parseAxiomReport([
      "'A' does not depend on any axioms",
      "'B' depends on axioms: [propext, Classical.choice, Quot.sound]",
    ].join("\n"));
    expect(validateAxiomReport(report, ["A", "B"])).toEqual([]);

    const rejected = parseAxiomReport("'A' depends on axioms: [sorryAx]");
    expect(validateAxiomReport(rejected, ["A"]))
      .toEqual(["A depends on disallowed axioms: sorryAx"]);
    expect(validateAxiomReport(report, ["A"]))
      .toEqual(["unexpected theorem in axiom audit: B"]);
    expect(validateAxiomReport(report, ["A", "B", "C"]))
      .toEqual(["missing axiom audit for C"]);
    expect(() => parseAxiomReport("unrecognized audit line")).toThrow("Unexpected");
  });

  test("keeps Lean outside normal checks, publishing, and the public runtime", async () => {
    const toolchain = (await readText(path.join(proofsRoot, "lean-toolchain"))).trim();
    expect(toolchain).toBe("leanprover/lean4:v4.37.1");

    const lakefile = await readText(path.join(proofsRoot, "lakefile.toml"));
    expect(lakefile).not.toMatch(/^\s*\[\[?require\]\]?/mu);
    expect(lakefile).not.toMatch(/\bmathlib\b/iu);
    const manifest = await readJson(path.join(proofsRoot, "lake-manifest.json")) as {
      packages?: unknown;
    };
    expect(manifest.packages).toEqual([]);

    const packageJson = await readJson(path.join(repositoryRoot, "package.json")) as {
      scripts?: Record<string, string>;
    };
    expect(packageJson.scripts?.["check:proofs"]).toBe("node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON tools/check-proofs.ts");
    expect(packageJson.scripts?.check).not.toContain("check:proofs");
    expect(packageJson.scripts?.build).not.toContain("check:proofs");

    const workflow = await readText(path.join(
      repositoryRoot, ".github", "workflows", "proofs.yml",
    ));
    expect(workflow).toContain("actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1");
    expect(workflow).toContain("actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce");
    expect(workflow).toContain("node-version-file: .node-version");
    expect(workflow).toContain("npm install --global pnpm@12.30.1 --ignore-scripts");
    expect(workflow).not.toContain("oven-sh/setup-bun@");
    expect(workflow).toContain(
      "https://github.com/leanprover/elan/releases/download/v4.5.0/elan-x86_64-unknown-linux-gnu.tar.gz",
    );
    expect(workflow).toContain(
      "797beeb1244d07a6887942f85b32b5c03339c5a69adbb24ffa6ca747eb6bd5e4",
    );
    expect(workflow).toContain(
      "\"$RUNNER_TEMP/elan/elan-init\" -y --default-toolchain none --no-modify-path",
    );
    expect(workflow).not.toContain("leanprover/lean-action@");
    expect(workflow).toContain("lean --version");
    expect(workflow).toContain("lake --version");
    expect(workflow).toContain("pnpm run check:proofs");
    expect(workflow).toMatch(/permissions:\s*\n\s+contents:\s+read/u);

    const ignore = await readText(path.join(repositoryRoot, ".gitignore"));
    expect(ignore).toContain("proofs/.lake/");
    expect(await fileExists(path.join(repositoryRoot, "source", "proofs"))).toBe(false);

    const readme = await readText(path.join(repositoryRoot, "README.md"));
    expect(readme).toContain("pnpm run check:proofs");
    expect(readme).toContain("proofs/README.md");
    const agents = await readText(path.join(repositoryRoot, "AGENTS.md"));
    expect(agents).toContain("## Formal proofs (Lean)");
    expect(agents).toContain("pnpm run check:proofs");
    expect(agents).toContain("Core/Std");
    expect(agents).toContain("native_decide");
    expect(agents).toContain("mathlib");

    const logicArticle = await readText(path.join(
      repositoryRoot,
      "source", "_posts", "propositional-logic-resolution",
      "propositional-logic-resolution.md",
    ));
    expect(logicArticle).toContain("proofs/CyberlProofs/Logic.lean");
    expect(logicArticle).toContain("不是对 TypeScript 实现所有输入的完整形式化验证");

    const searchArticle = await readText(path.join(
      repositoryRoot,
      "source", "_posts", "ai-search-reasoning-notes", "ai-search-reasoning-notes.md",
    ));
    expect(searchArticle).toContain("proofs/CyberlProofs/SearchComplexity.lean");
    expect(searchArticle).toContain("不等同于对 TypeScript 实现所有输入的完整验证");

    const negotiationArticle = await readText(path.join(
      repositoryRoot,
      "source", "_posts", "negotiation-fairness-bargaining",
      "negotiation-fairness-bargaining.md",
    ));
    expect(negotiationArticle).toContain("proofs/CyberlProofs/SocialChoice.lean");
    expect(negotiationArticle).toContain("Lean 有限检查不等同于把所有议价模型都形式化");

    const votingArticle = await readText(path.join(
      repositoryRoot,
      "source", "_posts", "voting-social-choice-theory",
      "voting-social-choice-theory.md",
    ));
    expect(votingArticle).toContain("proofs/CyberlProofs/SocialChoice.lean");
    expect(votingArticle).toContain("bordaFourTotal");
    expect(votingArticle).toContain("noCondorcetWinner");

    const cooperativeArticle = await readText(path.join(
      repositoryRoot,
      "source", "_posts", "cooperative-games-shapley-banzhaf",
      "cooperative-games-shapley-banzhaf.md",
    ));
    expect(cooperativeArticle).toContain("proofs/CyberlProofs/SocialChoice.lean");
    expect(cooperativeArticle).toContain("shapleyNumeratorA");

    const checkProofsSource = await readText(path.join(
      repositoryRoot, "tools", "check-proofs.ts",
    ));
    expect(checkProofsSource).toContain("CyberlProofs.SocialChoice:olean");
  });
});
