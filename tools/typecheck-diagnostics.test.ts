import { after, describe, test } from "node:test";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

interface FixtureFile {
  path: string;
  source: string;
}

interface Scenario {
  name: string;
  expectedCodes: string[];
  files: FixtureFile[];
}

interface Diagnostic {
  code: string;
  column: number;
  file: string;
  line: number;
}

interface CheckResult {
  diagnostics: Diagnostic[];
  exitCode: number;
}

const repositoryRoot = path.resolve(import.meta.dirname, "..");
const tsrsEntrypoint = path.join(repositoryRoot, "node_modules", "tsrs", "bin", "tsrs");
const temporaryRoot = fs.mkdtempSync(path.join(os.tmpdir(), "cyberl-typecheck-diagnostics-"));

const baseConfig = {
  compilerOptions: {
    allowImportingTsExtensions: true,
    allowUnreachableCode: false,
    allowUnusedLabels: false,
    exactOptionalPropertyTypes: true,
    lib: ["ESNext"],
    module: "Preserve",
    moduleDetection: "force",
    moduleResolution: "bundler",
    noEmit: true,
    noFallthroughCasesInSwitch: true,
    noImplicitOverride: true,
    noImplicitReturns: true,
    noUncheckedIndexedAccess: true,
    noUnusedLocals: true,
    noUnusedParameters: true,
    skipLibCheck: true,
    strict: true,
    target: "ESNext",
    types: [],
    verbatimModuleSyntax: true,
  },
  include: ["./**/*.ts"],
};

const scenarios: Scenario[] = [
  {
    name: "type-mismatch",
    expectedCodes: ["TS2322"],
    files: [
      {
        path: "index.ts",
        source: 'const count: number = "not-a-number";\nvoid count;\n',
      },
    ],
  },
  {
    name: "implicit-any",
    expectedCodes: ["TS7006"],
    files: [
      {
        path: "index.ts",
        source: "function identity(value) { return value; }\nvoid identity;\n",
      },
    ],
  },
  {
    name: "unknown-name",
    expectedCodes: ["TS2304"],
    files: [{ path: "index.ts", source: "void missingSymbol;\n" }],
  },
  {
    name: "missing-module",
    expectedCodes: ["TS2307"],
    files: [
      {
        path: "index.ts",
        source: 'import value from "./does-not-exist.js";\nvoid value;\n',
      },
    ],
  },
  {
    name: "unused-expect-error",
    expectedCodes: ["TS2578"],
    files: [
      {
        path: "index.ts",
        source: "// @ts-expect-error\nconst valid: number = 1;\nvoid valid;\n",
      },
    ],
  },
  {
    name: "declaration-file",
    expectedCodes: ["TS2322"],
    files: [
      { path: "globals.d.ts", source: "declare const declaredPort: number;\n" },
      { path: "index.ts", source: "const port: string = declaredPort;\nvoid port;\n" },
    ],
  },
  {
    name: "strict-options",
    expectedCodes: ["TS1484", "TS2322"],
    files: [
      {
        path: "types.ts",
        source: "export interface Settings { name: string; }\n",
      },
      {
        path: "index.ts",
        source: [
          'import { Settings } from "./types.ts";',
          "const table: Record<string, number> = {};",
          'const exact: number = table["missing"];',
          'const settings: Settings = { name: "ok" };',
          "void exact;",
          "void settings;",
          "",
        ].join("\n"),
      },
    ],
  },
  {
    name: "exact-optional-property",
    expectedCodes: ["TS2375"],
    files: [
      {
        path: "index.ts",
        source: [
          "interface Options { label?: string; }",
          "const options: Options = { label: undefined };",
          "void options;",
          "",
        ].join("\n"),
      },
    ],
  },
  {
    name: "unused-declarations",
    expectedCodes: ["TS6133"],
    files: [
      {
        path: "index.ts",
        source: [
          "const unusedLocal = 1;",
          "function identity(value: number, unusedParameter: number) {",
          "  return value;",
          "}",
          "void identity;",
          "",
        ].join("\n"),
      },
    ],
  },
  {
    name: "implicit-return",
    expectedCodes: ["TS2366"],
    files: [
      {
        path: "index.ts",
        source: [
          "function maybe(value: boolean): number {",
          "  if (value) return 1;",
          "}",
          "void maybe;",
          "",
        ].join("\n"),
      },
    ],
  },
  {
    name: "unreachable-code",
    expectedCodes: ["TS7027"],
    files: [
      {
        path: "index.ts",
        source: [
          "function stop(): never {",
          "  throw new Error(\"stop\");",
          "}",
          "function run() {",
          "  stop();",
          "  return 1;",
          "}",
          "void run;",
          "",
        ].join("\n"),
      },
    ],
  },
  {
    name: "unknown-narrowing",
    expectedCodes: ["TS18046"],
    files: [
      {
        path: "index.ts",
        source: [
          "function length(value: unknown): number {",
          "  return value.length;",
          "}",
          "void length;",
          "",
        ].join("\n"),
      },
    ],
  },
  {
    name: "missing-override",
    expectedCodes: ["TS4114"],
    files: [
      {
        path: "index.ts",
        source: [
          "class Base { run(): number { return 1; } }",
          "class Child extends Base { run(): number { return 2; } }",
          "void Child;",
          "",
        ].join("\n"),
      },
    ],
  },
  {
    name: "switch-fallthrough",
    expectedCodes: ["TS7029"],
    files: [
      {
        path: "index.ts",
        source: [
          "function classify(value: number): number {",
          "  let total = 0;",
          "  switch (value) {",
          "    case 1: total += 1;",
          "    case 2: total += 2; break;",
          "    default: break;",
          "  }",
          "  return total;",
          "}",
          "void classify;",
          "",
        ].join("\n"),
      },
    ],
  },
  {
    name: "unused-label",
    expectedCodes: ["TS7028"],
    files: [
      {
        path: "index.ts",
        source: [
          "function run(): number { outer: { return 1; } }",
          "void run;",
          "",
        ].join("\n"),
      },
    ],
  },
];

function removeAnsi(value: string): string {
  return value.replace(/\u001B\[[0-9;]*m/gu, "");
}

function parseDiagnostics(output: string): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  const pattern = /^(.+(?:\.d)?\.ts)\((\d+),(\d+)\): error (TS\d+):/gmu;
  for (const match of removeAnsi(output).matchAll(pattern)) {
    diagnostics.push({
      file: path.basename(match[1]!),
      line: Number(match[2]),
      column: Number(match[3]),
      code: match[4]!,
    });
  }
  return diagnostics.sort((left, right) =>
    `${left.file}:${left.line}:${left.column}:${left.code}`.localeCompare(
      `${right.file}:${right.line}:${right.column}:${right.code}`,
    ),
  );
}

function run(command: string[], cwd: string): CheckResult {
  const [program, ...args] = command;
  if (!program) throw new Error("Missing diagnostic command");
  const result = spawnSync(program, args, {
    cwd,
    encoding: "utf8",
  });
  const output = `${result.stdout ?? ""}
${result.stderr ?? ""}`;
  return {
    diagnostics: parseDiagnostics(output),
    exitCode: result.status ?? 1,
  };
}
function writeScenario(scenario: Scenario): string {
  const directory = path.join(temporaryRoot, scenario.name);
  fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(
    path.join(directory, "tsconfig.json"),
    `${JSON.stringify(baseConfig, null, 2)}\n`,
    "utf8",
  );
  for (const file of scenario.files) {
    fs.writeFileSync(path.join(directory, file.path), file.source, "utf8");
  }
  return directory;
}

describe("TSRS strict diagnostic contract", () => {
  for (const scenario of scenarios) {
    test(`matches ${scenario.name} diagnostics`, () => {
      const directory = writeScenario(scenario);
      const config = path.join(directory, "tsconfig.json");
      const tsrs = run(
        [process.execPath, tsrsEntrypoint, "--noEmit", "-p", config, "--pretty", "false"],
        repositoryRoot,
      );

      // TSRS uses a nonzero status for compilation errors.
      assert.ok(tsrs.exitCode > 0);
      assert.deepStrictEqual([...new Set(tsrs.diagnostics.map(({ code }) => code))].sort(), scenario.expectedCodes);

      if (scenario.name === "declaration-file") {
        assert.strictEqual(tsrs.diagnostics.some(({ code }) => code === "TS2304"), false);
      }
    });
  }
});

after(() => {
  fs.rmSync(temporaryRoot, { force: true, recursive: true });
});
