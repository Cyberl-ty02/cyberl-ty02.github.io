import { describe, test } from "node:test";
import assert from "node:assert/strict";

import { assertContains, assertNotContains } from "./assertions.ts";
import { transformStandaloneCss } from "../tools/runtime-css.ts";

describe("standalone runtime CSS transform", () => {
  test("minifies self-contained CSS", () => {
    const source = "/* comment */\n.a { color: rgb(255 0 0 / 50%); }\n";
    const output = Buffer.from(
      transformStandaloneCss("example.css", Buffer.from(source), true),
    ).toString("utf8");

    assertContains(output, ".a{");
    assertContains(output, "color:");
    assertNotContains(output, "/* comment */");
    assert.ok(output.length < source.length);
  });

  test("rejects imports and URLs instead of emitting unresolved placeholders", () => {
    assert.throws(
      () => transformStandaloneCss(
        "import.css",
        Buffer.from('@import "./other.css";'),
        true,
      ),
      /does not bundle @import \.\/other\.css/u,
    );
    assert.throws(
      () => transformStandaloneCss(
        "asset.css",
        Buffer.from(".a { background: url(./image.png); }"),
        true,
      ),
      /does not bundle url\(\.\/image\.png\)/u,
    );
  });
});
