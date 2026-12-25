import { test } from "node:test";
import { expect } from "./expect.ts";
import { parseSearchIndex } from "../frontend/search-index.ts";
import { filterSearchIndex } from "../plugins/search-index.ts";

const post = {
  title: "搜索", url: "/posts/example/", content: "C++", date: "2026-01-01",
  categories: [["Test", "/categories/test/"]],
};
const expected = new Set([post.url, "/knowledge/"]);

test("scope follows published URLs, normalizes index pages and uses a deterministic tie break", () => {
  const page = { ...post, url: "/knowledge/index.html" };
  const rows = [post, page, ...["/posts/draft/", "/posts/redirect/index.html", "/private/",
    "/a.css", "/b.js"].map(url => ({ ...post, url }))];
  const filtered = filterSearchIndex(rows, expected);
  expect(filtered.map(entry => entry.url)).toEqual(["/knowledge/", post.url]);
  expect(filterSearchIndex(rows.reverse(), expected)).toEqual(filtered);
  expect(() => filterSearchIndex([post], expected)).toThrow("Missing");
  expect(() => filterSearchIndex([...rows, { ...page, url: "/knowledge/" }], expected)).toThrow("Duplicate");
});

test("rejects malformed records, unexpected fields and unsafe or unapproved destinations", () => {
  for (const url of ["//example.com/", "javascript:alert(1)", "/posts/../", "/posts/%2f/",
    "/posts/foo?a/", "/posts/\\host/", "/archives/", "/posts/test.js", "/_drafts/"]) {
    expect(() => parseSearchIndex([{ ...post, url }])).toThrow();
  }
  for (const bad of [{ title: " " }, { content: null }, { date: "?" }, { categories: {} },
    { tags: [["tag", "//host"]] }, { private: true }]) {
    expect(() => parseSearchIndex([{ ...post, ...bad }])).toThrow();
  }
  expect(() => parseSearchIndex([post], new Set())).toThrow("Unexpected");
  expect(() => parseSearchIndex({})).toThrow();
});

test("native tag order does not affect the serialized index or mutate the input", () => {
  const tags = [["B", "/tags/B/"], ["A", "/tags/A/"]];
  const urls = new Set([post.url]);
  const first = filterSearchIndex([{ ...post, tags }], urls);
  const second = filterSearchIndex([{ ...post, tags: tags.toReversed() }], urls);
  expect(JSON.stringify(first)).toBe(JSON.stringify(second));
  expect(tags[0]?.[0]).toBe("B");
});
