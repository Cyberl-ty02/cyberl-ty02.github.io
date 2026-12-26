import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readText } from "../tools/runtime-io.ts";

import {
  bundledRuntimeArtifacts,
  katexFontExtensions,
  katexFontFamilies,
  runtimeArtifacts,
  twikooLocaleNames,
  vendoredRuntimeArtifacts,
} from "../tools/runtime-artifacts.ts";

import { spawnSync } from "node:child_process";
describe("runtime artifact manifest", () => {
  test("declares unique first-party build outputs and their module boundaries", () => {
    assert.deepStrictEqual(bundledRuntimeArtifacts.map(({ source, output, target, format }) => ({
        source,
        output,
        target,
        format,
      })), [
      {
        source: "frontend/search.ts",
        output: "source/search/search.js",
        target: "browser",
        format: "esm",
      },
      {
        source: "frontend/search.css",
        output: "source/search/search.css",
        target: "browser",
        format: "css",
      },
      {
        source: "plugins/search-index.ts",
        output: "scripts/search-index.js",
        target: "node",
        format: "cjs",
      },
      {
        source: "frontend/study-loader.ts",
        output: "source/study/study-loader.js",
        target: "browser",
        format: "esm",
      },
      {
        source: "frontend/study-explorers.ts",
        output: "source/study/study-explorers.js",
        target: "browser",
        format: "esm",
      },
      {
        source: "frontend/study-explorers.css",
        output: "source/study/study-explorers.css",
        target: "browser",
        format: "css",
      },
      {
        source: "frontend/share.ts",
        output: "source/share/share.js",
        target: "browser",
        format: "esm",
      },
      {
        source: "frontend/share.css",
        output: "source/share/share.css",
        target: "browser",
        format: "css",
      },
      {
        source: "frontend/comments.ts",
        output: "source/comments/comments.js",
        target: "browser",
        format: "esm",
      },
      {
        source: "frontend/twikoo.ts",
        output: "source/comments/twikoo.js",
        target: "browser",
        format: "esm",
      },
      {
        source: "frontend/comments.css",
        output: "source/comments/comments.css",
        target: "browser",
        format: "css",
      },
      {
        source: "frontend/katex-overrides.css",
        output: "source/katex/katex-overrides.css",
        target: "browser",
        format: "css",
      },
      {
        source: "plugins/date-from-git.ts",
        output: "scripts/date-from-git.js",
        target: "node",
        format: "cjs",
      },
      {
        source: "plugins/marked-katex.ts",
        output: "scripts/marked-katex.js",
        target: "node",
        format: "cjs",
      },
      {
        source: "plugins/feed-rights.ts",
        output: "scripts/feed-rights.js",
        target: "node",
        format: "cjs",
      },
    ]);
  });

  test("tracks the Twikoo client, every locale and the required license", () => {
    assert.strictEqual(twikooLocaleNames.length, 7);
    assert.strictEqual(vendoredRuntimeArtifacts.filter((artifact) =>
        artifact.output.startsWith("source/comments/twikoo/")).length, 9);
    assert.strictEqual(vendoredRuntimeArtifacts.filter((artifact) => artifact.format === "license").length, 3);
    assert.strictEqual(vendoredRuntimeArtifacts
        .filter((artifact) => artifact.output.startsWith("source/comments/twikoo/"))
        .every(
        (artifact) => artifact.licenseOutput === "source/comments/twikoo/LICENSE",
      ), true);
  });

  test("tracks every font referenced by the vendored KaTeX stylesheet", async () => {
    const css = await readText("node_modules/katex/dist/katex.min.css");
    const referencedFonts = [...css.matchAll(/url\(fonts\/([^)]+)\)/gu)]
      .map((match) => match[1])
      .filter((font): font is string => font !== undefined);
    const declaredFonts = vendoredRuntimeArtifacts
      .filter((artifact) => artifact.format === "font")
      .map((artifact) => artifact.output.slice("source/katex/fonts/".length));

    assert.strictEqual(katexFontFamilies.length, 20);
    assert.deepStrictEqual(katexFontExtensions, ["ttf", "woff", "woff2"]);
    assert.deepStrictEqual(new Set(declaredFonts), new Set(referencedFonts));
    assert.strictEqual(vendoredRuntimeArtifacts
        .filter((artifact) => artifact.output.startsWith("source/katex/"))
        .every((artifact) => artifact.licenseOutput === "source/katex/LICENSE"), true);
  });

  test("has no duplicate or retired Waline outputs", () => {
    const outputs = runtimeArtifacts.map((artifact) => artifact.output);
    assert.strictEqual(new Set(outputs).size, outputs.length);
    assert.strictEqual(outputs.some((output) => /waline/iu.test(output)), false);
  });

  test("keeps every required generated output under Git tracking", () => {
    const result = spawnSync(
      "git",
      ["ls-files", "--error-unmatch", "--", ...runtimeArtifacts.map(({ output }) => output)],
      { encoding: "utf8" },
    );
    assert.strictEqual(result.status, 0);
    assert.strictEqual(bundledRuntimeArtifacts.every(({ licenseOutput }) => licenseOutput === null), true);
  });
});
