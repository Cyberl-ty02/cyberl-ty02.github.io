import { describe, test } from "node:test";
import assert from "node:assert/strict";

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
    assert.strictEqual(new Set(categories).size, categories.length);
    assert.strictEqual(new Set(tags).size, tags.length);
    assert.strictEqual(categories.every(category => category.trim()), true);
    assert.strictEqual(tags.every(tag => tag.trim()), true);
    assert.deepStrictEqual(categories, [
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
      assert.notStrictEqual(metadata.category, undefined);
      assert.strictEqual(allowedCategories.has(metadata.category!), true);
      assert.notStrictEqual(metadata.tags, undefined);
      assert.ok(metadata.tags!.length > 0);
      assert.ok(metadata.tags!.length <= maximumTagsPerPost);
      assert.strictEqual(new Set(metadata.tags).size, metadata.tags!.length);
      for (const tag of metadata.tags!) {
        assert.strictEqual(allowedTags.has(tag), true);
        usedTags.add(tag);
      }
    }
    assert.deepStrictEqual([...usedTags].sort(), [...allowedTags].sort());
  });

  test("matches the theme's whitespace slug rule for taxonomy pages", () => {
    assert.strictEqual(taxonomySlug("Linux 与 BSD"), "Linux-与-BSD");
    assert.strictEqual(taxonomySlug("人工智能与数学"), "人工智能与数学");
    assert.strictEqual(taxonomySlug(" 开发工具 "), "开发工具");
  });
});
