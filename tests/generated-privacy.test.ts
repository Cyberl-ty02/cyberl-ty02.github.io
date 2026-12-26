import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { assertContains } from "./assertions.ts";

import {
  isOwnGeneratedPublicText,
  scanGeneratedPublicText,
} from "../tools/generated-privacy.ts";

describe("generated public text privacy", () => {
  test("includes first-party pages, feeds and runtime assets", () => {
    for (const path of [
      "public/atom.xml",
      "public/sitemap.xml",
      "public/posts/example/index.html",
      "public/search-index.json",
      "public/figures/example.svg",
      "public/katex/katex-overrides.css",
      "public/search/search.js",
      "public/comments/comments.js",
      "public/comments/twikoo.js",
    ]) {
      assert.strictEqual(isOwnGeneratedPublicText(path), true);
    }
  });

  test("excludes third-party vendored resources and binary outputs", () => {
    for (const path of [
      "public/comments/twikoo/twikoo.min.js",
      "public/comments/twikoo/locales/zh-CN.js",
      "public/katex/katex.min.css",
      "public/katex/fonts/KaTeX_Main-Regular.woff2",
      "public/share/icons/misskey.svg",
      "public/vendors/nprogress@0.2.0/nprogress.js",
      "public/css/kr-core.min.css",
      "public/js/kr-core.min.js",
      "public/images/friends/example.png",
    ]) {
      assert.strictEqual(isOwnGeneratedPublicText(path), false);
    }
  });

  test("reports synthetic private and retired markers in generated text", () => {
    const syntheticApiKey = ["sk", "A".repeat(24)].join("-");
    const problems = scanGeneratedPublicText(
      "public/atom.xml",
      [
        "<feed><title>synthetic</title>",
        ["", "home", "lty", "example"].join("/"),
        ["ghp", "a".repeat(24)].join("_"),
        syntheticApiKey,
        "mongodb://placeholder.invalid/example",
        ["cyblwalcom", "zeabur", "app"].join("."),
        "</feed>",
      ].join("\n"),
    );

    assertContains(problems, "public/atom.xml: 生成结果包含本机用户目录");
    assertContains(problems, "public/atom.xml: 生成结果包含GitHub 凭据");
    assertContains(problems, "public/atom.xml: 生成结果包含疑似 API 密钥");
    assertContains(problems, "public/atom.xml: 生成结果包含 MongoDB 连接字符串");
    assertContains(problems, "public/atom.xml: 生成结果包含已退役的 Waline endpoint 或可加载资源引用");
    assertContains(scanGeneratedPublicText("public/index.html", '<script src="/comments/waline.js"></script>'), "public/index.html: 生成结果包含已退役的 Waline endpoint 或可加载资源引用");
  });

  test("accepts clean generated feeds and pages", () => {
    assert.deepStrictEqual(scanGeneratedPublicText(
      "public/atom.xml",
      `<?xml version="1.0"?><feed><title>示例站点</title><link href="https://example.test/"/></feed>`,
    ), []);
  });
});
