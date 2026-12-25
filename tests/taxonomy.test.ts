import { describe, test } from "node:test";
import { expect } from "./expect.ts";

import { parsePostMetadata } from "../tools/content-contracts.ts";
import {
  allowedCategories,
  allowedTags,
  categories,
  maximumTagsPerPost,
  tags,
  taxonomySlug,
} from "../tools/taxonomy.ts";

import { globFiles, readText } from "../tools/runtime-io.ts";
describe("content taxonomy", () => {
  test("keeps unique non-empty categories and tags", () => {
    expect(new Set(categories).size).toBe(categories.length);
    expect(new Set(tags).size).toBe(tags.length);
    expect(categories.every(category => category.trim())).toBe(true);
    expect(tags.every(tag => tag.trim())).toBe(true);
    expect(categories).toEqual([
      "人工智能与数学",
      "Linux 与 BSD",
      "Windows",
      "开发工具",
      "网站与博客",
      "随笔与摘录",
    ]);
  });

  test("keeps every formal article inside the shared taxonomy contract", async () => {
    const usedTags = new Set<string>();
    for (const path of await globFiles("source/_posts/**/*.md")) {
      const metadata = parsePostMetadata(await readText(path));
      expect(metadata.category).toBeDefined();
      expect(allowedCategories.has(metadata.category!)).toBe(true);
      expect(metadata.tags).toBeDefined();
      expect(metadata.tags!.length).toBeGreaterThan(0);
      expect(metadata.tags!.length).toBeLessThanOrEqual(maximumTagsPerPost);
      expect(new Set(metadata.tags).size).toBe(metadata.tags!.length);
      for (const tag of metadata.tags!) {
        expect(allowedTags.has(tag)).toBe(true);
        usedTags.add(tag);
      }
    }
    expect([...usedTags].sort()).toEqual([...allowedTags].sort());
  });

  test("matches the theme's whitespace slug rule for taxonomy pages", () => {
    expect(taxonomySlug("Linux 与 BSD")).toBe("Linux-与-BSD");
    expect(taxonomySlug("人工智能与数学")).toBe("人工智能与数学");
    expect(taxonomySlug(" 开发工具 ")).toBe("开发工具");
  });
});
