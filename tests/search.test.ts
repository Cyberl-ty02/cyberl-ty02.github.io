import { test } from "node:test";
import assert from "node:assert/strict";
import { assertContains } from "./assertions.ts";
import {
  cleanQuery, highlightParts, prepareSearch, readSearchQuery, search, searchUrl,
} from "../frontend/search-model.ts";

function entry(slug: string, title: string, content: string) {
  return { url: `/posts/${slug}/`, title, content, date: "2026-01-01", categories: [] };
}

const corpus = prepareSearch([
  entry("tools", "Dragonwell Fragment", "online spectator abcBFS ts C++ A* C#"),
  entry("rag", "RAG 系统", "检索增强生成"),
  entry("ai", "搜索算法", "BFS遍历、Alpha–Beta 剪枝"),
  entry("games", "纳什均衡", "子博弈精炼与 NE"),
  { ...entry("site", "维护", "静态站点"), tags: [["Twikoo", "/tags/twikoo/"]],
    categories: [["工程笔记", "/categories/notes/"]] },
]);

const titles = (query: string) => search(corpus, query).results.map(result => result.record.title);

test("query links round-trip symbols, legacy C++ links and ordinary plus separators", () => {
  const base = "https://example.org/search/";
  assert.strictEqual(readSearchQuery(new URL(`${base}?s=C++`)), "C++");
  assert.strictEqual(readSearchQuery(new URL(`${base}?%73=RAG&s=C++`)), "RAG");
  assert.strictEqual(readSearchQuery(new URL(`${base}?ref=nav&s=c++`)), "c++");
  assert.strictEqual(readSearchQuery(new URL(`${base}?s=C++guide`)), "C guide");
  assert.strictEqual(readSearchQuery(new URL(`${base}?s=Nash++Equilibrium`)), "Nash Equilibrium");
  assert.strictEqual(searchUrl(base, "C++").search, "?s=C%2B%2B");
  for (const value of ["C++", "C#", "A*", "α–β", "C++ & Nash", "<b>#/?", ""]) {
    const url = searchUrl(`${base}?other=1&s=old#section`, value);
    assert.strictEqual(readSearchQuery(url), value);
    assert.strictEqual(url.searchParams.get("other"), "1");
    assert.strictEqual(url.hash, "");
  }
});

test("highlights whole source graphemes even when normalization changes cancel out", () => {
  for (const [source, term, expected] of [
    ["ﬁ😀𝐀", "😀", "😀"], ["ﬁ😀𝐀", "fi", "ﬁ"], ["ﾊﾟ😀Ｔ", "パ", "ﾊﾟ"],
    ["👩‍💻 技术", "👩", "👩‍💻"], ["ﬃ", "f", "ﬃ"],
  ] as const) {
    const parts = highlightParts(source, [new RegExp(term, "u")]);
    assert.strictEqual(parts.map(part => part.text).join(""), source);
    assert.deepStrictEqual(parts.filter(part => part.hit).map(part => part.text), [expected]);
  }
  const content = "文".repeat(219) + "👩‍💻" + "后文";
  const { results } = search(prepareSearch([entry("emoji", "技术", content)]), "技术");
  assert.strictEqual(results[0]!.summary, "文".repeat(219) + "…");
});

test("technical terms preserve punctuation, ignore case and respect acronym boundaries", () => {
  for (const term of ["C++", "Ｃ＋＋", "C#", "A*"]) assert.deepStrictEqual(titles(term), ["Dragonwell Fragment"]);
  assert.deepStrictEqual(titles("rag"), ["RAG 系统"]);
  assert.deepStrictEqual(titles("NE"), ["纳什均衡"]);
  assert.deepStrictEqual(titles("spe"), ["纳什均衡"]);
  assert.deepStrictEqual(titles("bfs"), ["搜索算法"]);
  assert.deepStrictEqual(titles("Nash  Equilibrium"), ["纳什均衡"]);
  for (const term of ["Alpha-Beta", "alpha–beta", "α–β", "α−β"]) assert.deepStrictEqual(titles(term), ["搜索算法"]);
});

test("deduplicates synonymous concepts and matches metadata independently", () => {
  assert.deepStrictEqual(search(corpus, "BFS BFS 广度优先搜索").results, search(corpus, "BFS").results);
  assert.deepStrictEqual(titles("Twikoo"), ["维护"]);
  assert.deepStrictEqual(titles("工程笔记"), ["维护"]);
  assert.strictEqual(titles("  Twikoo   静态 RAG  ")[0], "维护");
  for (const query of ["", " \t\n ", "<script>alert(0)</script>", "[]()|.*?", "zzzzzzz"]) {
    assert.deepStrictEqual(titles(query), []);
  }
});

test("orders exact titles, phrases, all terms and partial matches deterministically", () => {
  const data = [
    entry("partial", "Gentoo", "system"),
    entry("all", "Gentoo with musl", "guide"),
    entry("z", "安装", "Gentoo musl 系统"),
    entry("a", "配置", "Gentoo musl 工具链"),
    entry("exact", "Gentoo musl", "系统"),
  ];
  for (const rows of [data, [...data].reverse()]) {
    const hits = search(prepareSearch(rows), "Gentoo musl").results;
    assert.deepStrictEqual(hits.map(hit => hit.record.title), ["Gentoo musl", "配置", "安装", "Gentoo with musl", "Gentoo"]);
  }
});

test("snippets stay bounded, retain case and expose only plain text and match runs", () => {
  const body = "😀ﬁ".repeat(900) + " Ｃ＋＋ &lt;img src=x&gt; TypeScript " + "文".repeat(800);
  const { results, terms } = search(prepareSearch([entry("long", "编程", body)]), "C++ TypeScript");
  const summary = results[0]!.summary;
  assert.ok(Array.from(summary).length <= 222);
  assertContains(summary, "<img src=x>");
  const parts = highlightParts(summary, terms);
  assert.strictEqual(parts.map(part => part.text).join(""), summary);
  assert.deepStrictEqual(parts.filter(part => part.hit).map(part => part.text), ["Ｃ＋＋", "TypeScript"]);
  assert.strictEqual(cleanQuery("😀".repeat(90)), "😀".repeat(80));
});
