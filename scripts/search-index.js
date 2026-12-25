"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// plugins/search-index.ts
var search_index_exports = {};
__export(search_index_exports, {
  filterSearchIndex: () => filterSearchIndex
});
module.exports = __toCommonJS(search_index_exports);
var import_consumers = require("node:stream/consumers");

// frontend/search-index.ts
var searchablePages = ["/friends/", "/knowledge/"];
function labels(value) {
  return Array.isArray(value) && value.every((pair) => Array.isArray(pair) && pair.length === 2 && typeof pair[0] === "string" && pair[0].trim() && typeof pair[1] === "string" && (/^\/(?:tags|categories)\/[\w%.-]+\/$/u.test(pair[1]) || pair[0] === "undefined" && pair[1] === ""));
}
function parseSearchIndex(data, expected) {
  if (!Array.isArray(data) || !data.length) throw new Error("Empty or invalid search index");
  const seen = /* @__PURE__ */ new Set();
  for (const item of data) {
    const entry = item;
    if (!entry || typeof entry !== "object" || !("url" in entry) || typeof entry.url !== "string" || !(searchablePages.includes(entry.url) || /^\/posts\/(?:[\w-]+\/)+$/u.test(entry.url)) || !("title" in entry) || typeof entry.title !== "string" || !entry.title.trim() || !("content" in entry) || typeof entry.content !== "string" || !entry.content.trim() || !("date" in entry) || typeof entry.date !== "string" || !Number.isFinite(Date.parse(entry.date)) || !("categories" in entry) || !labels(entry.categories) || "tags" in entry && !labels(entry.tags) || Object.keys(entry).some((key) => !["url", "title", "date", "content", "tags", "categories"].includes(key))) {
      throw new Error("Invalid search record");
    }
    if (seen.has(entry.url)) throw new Error(`Duplicate search URL: ${entry.url}`);
    if (expected && !expected.has(entry.url)) throw new Error(`Unexpected search URL: ${entry.url}`);
    seen.add(entry.url);
  }
  for (const url of expected ?? []) {
    if (!seen.has(url)) throw new Error(`Missing search URL: ${url}`);
  }
  return data;
}

// plugins/search-index.ts
function filterSearchIndex(data, expected) {
  if (!Array.isArray(data)) throw new Error("Missing native search records");
  const records = data.flatMap((row) => {
    if (!row || typeof row !== "object" || !("url" in row) || typeof row.url !== "string") {
      throw new Error("Malformed native search URL");
    }
    const url = row.url.replace(/\/index\.html$/u, "/");
    return expected.has(url) ? [{ ...row, url }] : [];
  });
  const entries = parseSearchIndex(records, expected);
  for (const entry of entries) {
    if (entry.tags) entry.tags = entry.tags.toSorted(([, a], [, b]) => a < b ? -1 : a > b ? 1 : 0);
  }
  return entries.sort((a, b) => Date.parse(b.date) - Date.parse(a.date) || (a.url < b.url ? -1 : 1));
}
function register(runtime) {
  runtime.extend.filter.register("before_generate", () => {
    runtime.theme.setView("_pages/search.ejs", `
<link rel="stylesheet" href="/search/search.css?v=20261226-1">
<section class="kratos-hentry kratos-page-inner kr-search-input">
  <h1 class="kratos-page-title">\u7AD9\u5185\u641C\u7D22</h1>
  <form role="search" action="/search/" method="get">
    <input id="search-input" name="s" type="search" maxlength="80" aria-label="\u7AD9\u5185\u641C\u7D22\u5173\u952E\u8BCD"
      placeholder="\u8F93\u5165\u6807\u9898\u3001\u6807\u7B7E\u6216\u6B63\u6587\u5173\u952E\u8BCD" aria-controls="kr-search-results">
    <button type="submit">\u641C\u7D22</button>
  </form>
  <p id="kr-search-notice" role="status" aria-live="polite" aria-atomic="true">\u8F93\u5165\u5173\u952E\u8BCD\u540E\u6309\u56DE\u8F66\u641C\u7D22\u3002</p>
  <noscript>\u7AD9\u5185\u641C\u7D22\u9700\u8981 JavaScript\u3002\u4E5F\u53EF\u4EE5\u6D4F\u89C8<a href="/knowledge/">\u77E5\u8BC6\u7D22\u5F15</a>\u6216<a href="/archives/">\u6863\u6848\u9986</a>\u3002</noscript>
</section>
<section id="kr-search-results" aria-label="\u641C\u7D22\u7ED3\u679C"></section>
<script>
  import("/search/search.js?v=20261226-1").then(module => module.mountSearch()).catch(() => {
    const status = document.getElementById("kr-search-notice");
    if (status) status.textContent = "\u641C\u7D22\u7EC4\u4EF6\u52A0\u8F7D\u5931\u8D25\uFF0C\u8BF7\u5237\u65B0\u9875\u9762\u91CD\u8BD5\u3002";
  });
</script>`);
  });
  runtime.extend.filter.register("after_generate", async () => {
    const path = "search-index.json";
    const stream = runtime.route.get(path);
    if (!stream) throw new Error("Kratos local search index is missing");
    const expected = new Set(searchablePages);
    runtime.locals.get("posts").each((post) => {
      if (post.published && post.source.startsWith("_posts/")) {
        expected.add(post.path.startsWith("/") ? post.path : `/${post.path}`);
      }
    });
    const records = filterSearchIndex(JSON.parse(await (0, import_consumers.text)(stream)), expected);
    runtime.route.set(path, JSON.stringify(records));
  });
}
if (typeof hexo !== "undefined") register(hexo);
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  filterSearchIndex
});
