import { test } from "node:test";
import { expect } from "./expect.ts";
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
  expect(readSearchQuery(new URL(`${base}?s=C++`))).toBe("C++");
  expect(readSearchQuery(new URL(`${base}?%73=RAG&s=C++`))).toBe("RAG");
  expect(readSearchQuery(new URL(`${base}?ref=nav&s=c++`))).toBe("c++");
  expect(readSearchQuery(new URL(`${base}?s=C++guide`))).toBe("C guide");
  expect(readSearchQuery(new URL(`${base}?s=Nash++Equilibrium`))).toBe("Nash Equilibrium");
  expect(searchUrl(base, "C++").search).toBe("?s=C%2B%2B");
  for (const value of ["C++", "C#", "A*", "α–β", "C++ & Nash", "<b>#/?", ""]) {
    const url = searchUrl(`${base}?other=1&s=old#section`, value);
    expect(readSearchQuery(url)).toBe(value);
    expect(url.searchParams.get("other")).toBe("1");
    expect(url.hash).toBe("");
  }
});

test("highlights whole source graphemes even when normalization changes cancel out", () => {
  for (const [source, term, expected] of [
    ["ﬁ😀𝐀", "😀", "😀"], ["ﬁ😀𝐀", "fi", "ﬁ"], ["ﾊﾟ😀Ｔ", "パ", "ﾊﾟ"],
    ["👩‍💻 技术", "👩", "👩‍💻"], ["ﬃ", "f", "ﬃ"],
  ] as const) {
    const parts = highlightParts(source, [new RegExp(term, "u")]);
    expect(parts.map(part => part.text).join("")).toBe(source);
    expect(parts.filter(part => part.hit).map(part => part.text)).toEqual([expected]);
  }
  const content = "文".repeat(219) + "👩‍💻" + "后文";
  const { results } = search(prepareSearch([entry("emoji", "技术", content)]), "技术");
  expect(results[0]!.summary).toBe("文".repeat(219) + "…");
});

test("technical terms preserve punctuation, ignore case and respect acronym boundaries", () => {
  for (const term of ["C++", "Ｃ＋＋", "C#", "A*"]) expect(titles(term)).toEqual(["Dragonwell Fragment"]);
  expect(titles("rag")).toEqual(["RAG 系统"]);
  expect(titles("NE")).toEqual(["纳什均衡"]);
  expect(titles("spe")).toEqual(["纳什均衡"]);
  expect(titles("bfs")).toEqual(["搜索算法"]);
  expect(titles("Nash  Equilibrium")).toEqual(["纳什均衡"]);
  for (const term of ["Alpha-Beta", "alpha–beta", "α–β", "α−β"]) expect(titles(term)).toEqual(["搜索算法"]);
});

test("deduplicates synonymous concepts and matches metadata independently", () => {
  expect(search(corpus, "BFS BFS 广度优先搜索").results).toEqual(search(corpus, "BFS").results);
  expect(titles("Twikoo")).toEqual(["维护"]);
  expect(titles("工程笔记")).toEqual(["维护"]);
  expect(titles("  Twikoo   静态 RAG  ")[0]).toBe("维护");
  for (const query of ["", " \t\n ", "<script>alert(0)</script>", "[]()|.*?", "zzzzzzz"]) {
    expect(titles(query)).toEqual([]);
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
    expect(hits.map(hit => hit.record.title)).toEqual(["Gentoo musl", "配置", "安装", "Gentoo with musl", "Gentoo"]);
  }
});

test("snippets stay bounded, retain case and expose only plain text and match runs", () => {
  const body = "😀ﬁ".repeat(900) + " Ｃ＋＋ &lt;img src=x&gt; TypeScript " + "文".repeat(800);
  const { results, terms } = search(prepareSearch([entry("long", "编程", body)]), "C++ TypeScript");
  const summary = results[0]!.summary;
  expect(Array.from(summary).length).toBeLessThanOrEqual(222);
  expect(summary).toContain("<img src=x>");
  const parts = highlightParts(summary, terms);
  expect(parts.map(part => part.text).join("")).toBe(summary);
  expect(parts.filter(part => part.hit).map(part => part.text)).toEqual(["Ｃ＋＋", "TypeScript"]);
  expect(cleanQuery("😀".repeat(90))).toBe("😀".repeat(80));
});
