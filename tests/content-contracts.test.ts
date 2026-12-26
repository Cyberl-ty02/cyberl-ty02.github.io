import { describe, test } from "node:test";
import assert from "node:assert/strict";

import { parsePostMetadata } from "../tools/content-contracts.ts";

describe("post metadata contract", () => {
  test("parses block and inline YAML collections through Hexo's parser", () => {
    const block = parsePostMetadata(`---
title: "Quoted: title"
date: 2026-11-02 00:00:00
donate: false
categories: 网站与博客
tags:
  - 博客
  - 开发工具
---
body
`);
    assert.deepStrictEqual(block, {
      category: "网站与博客",
      date: { present: true, valid: true },
      donate: false,
      tags: ["博客", "开发工具"],
      title: "Quoted: title",
      updated: { present: false, valid: false },
    });

    const inline = parsePostMetadata(`---
title: Inline tags
date: 2026-11-02
donate: false
categories: 网站与博客
tags: [博客, 开发工具]
---
body
`);
    assert.deepStrictEqual(inline.tags, ["博客", "开发工具"]);
  });

  test("keeps malformed field types visible to the caller", () => {
    const metadata = parsePostMetadata(`---
title: 42
date:
donate: "false"
categories: [网站与博客]
tags: 博客
---
body
`);

    assert.deepStrictEqual(metadata, {
      category: undefined,
      date: { present: true, valid: false },
      donate: "false",
      tags: undefined,
      title: undefined,
      updated: { present: false, valid: false },
    });
  });

  test("distinguishes missing dates from invalid date values and strings", () => {
    const missing = parsePostMetadata("---\ntitle: Missing date\n---\nbody\n");
    assert.deepStrictEqual(missing.date, { present: false, valid: false });

    for (const dateLine of [
      'date: "not-a-date"',
      'date: "2020-02-30"',
      "date: {year: 2020}",
      "date: 123",
    ]) {
      const metadata = parsePostMetadata(`---\n${dateLine}\n---\nbody\n`);
      assert.deepStrictEqual(metadata.date, { present: true, valid: false });
    }

    const validStrings = parsePostMetadata(
      '---\ndate: "2020-01-02 03:04:05"\nupdated: "2021-02-03T04:05:06Z"\n---\nbody\n',
    );
    assert.deepStrictEqual(validStrings.date, { present: true, valid: true });
    assert.deepStrictEqual(validStrings.updated, { present: true, valid: true });
  });

  test("rejects missing, suffix-only, JSON, and invalid YAML front matter", () => {
    assert.throws(() => parsePostMetadata("plain body\n"), { message: /缺少以 --- 包围/u });
    assert.throws(() => parsePostMetadata("title: suffix-only\n---\nbody\n"), { message: /缺少以 --- 包围/u });
    assert.throws(() => parsePostMetadata(';;;\n"title": "JSON"\n;;;\nbody\n'), { message: /缺少以 --- 包围/u });
    assert.throws(() => parsePostMetadata("---\ntags: [unterminated\n---\nbody\n"));
  });
});
