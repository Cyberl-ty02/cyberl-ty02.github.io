import { describe, test } from "node:test";
import { expect } from "./expect.ts";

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
    expect(block).toEqual({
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
    expect(inline.tags).toEqual(["博客", "开发工具"]);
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

    expect(metadata).toEqual({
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
    expect(missing.date).toEqual({ present: false, valid: false });

    for (const dateLine of [
      'date: "not-a-date"',
      'date: "2020-02-30"',
      "date: {year: 2020}",
      "date: 123",
    ]) {
      const metadata = parsePostMetadata(`---\n${dateLine}\n---\nbody\n`);
      expect(metadata.date).toEqual({ present: true, valid: false });
    }

    const validStrings = parsePostMetadata(
      '---\ndate: "2020-01-02 03:04:05"\nupdated: "2021-02-03T04:05:06Z"\n---\nbody\n',
    );
    expect(validStrings.date).toEqual({ present: true, valid: true });
    expect(validStrings.updated).toEqual({ present: true, valid: true });
  });

  test("rejects missing, suffix-only, JSON, and invalid YAML front matter", () => {
    expect(() => parsePostMetadata("plain body\n")).toThrow("缺少以 --- 包围");
    expect(() => parsePostMetadata("title: suffix-only\n---\nbody\n"))
      .toThrow("缺少以 --- 包围");
    expect(() => parsePostMetadata(';;;\n"title": "JSON"\n;;;\nbody\n'))
      .toThrow("缺少以 --- 包围");
    expect(() => parsePostMetadata("---\ntags: [unterminated\n---\nbody\n"))
      .toThrow();
  });
});
