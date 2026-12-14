var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __hasOwnProp = Object.prototype.hasOwnProperty;
function __accessProp(key) {
  return this[key];
}
var __toCommonJS = (from) => {
  var entry = (__moduleCache ??= new WeakMap).get(from), desc;
  if (entry)
    return entry;
  entry = __defProp({}, "__esModule", { value: true });
  if (from && typeof from === "object" || typeof from === "function") {
    for (var key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(entry, key))
        __defProp(entry, key, {
          get: __accessProp.bind(from, key),
          enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable
        });
  }
  __moduleCache.set(from, entry);
  return entry;
};
var __moduleCache;
var __returnValue = (v) => v;
function __exportSetter(name, newValue) {
  this[name] = __returnValue.bind(null, newValue);
}
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, {
      get: all[name],
      enumerable: true,
      configurable: true,
      set: __exportSetter.bind(all, name)
    });
};

// plugins/search-index.ts
var exports_search_index = {};
__export(exports_search_index, {
  filterSearchIndex: () => filterSearchIndex
});
module.exports = __toCommonJS(exports_search_index);
var import_consumers = require("node:stream/consumers");

// frontend/search-index.ts
var searchablePages = ["/friends/", "/knowledge/"];
function labels(value) {
  return Array.isArray(value) && value.every((pair) => Array.isArray(pair) && pair.length === 2 && typeof pair[0] === "string" && pair[0].trim() && typeof pair[1] === "string" && (/^\/(?:tags|categories)\/[\w%.-]+\/$/u.test(pair[1]) || pair[0] === "undefined" && pair[1] === ""));
}
function parseSearchIndex(data, expected) {
  if (!Array.isArray(data) || !data.length)
    throw new Error("Empty or invalid search index");
  const seen = new Set;
  for (const item of data) {
    const entry = item;
    if (!entry || typeof entry !== "object" || !("url" in entry) || typeof entry.url !== "string" || !(searchablePages.includes(entry.url) || /^\/posts\/(?:[\w-]+\/)+$/u.test(entry.url)) || !("title" in entry) || typeof entry.title !== "string" || !entry.title.trim() || !("content" in entry) || typeof entry.content !== "string" || !entry.content.trim() || !("date" in entry) || typeof entry.date !== "string" || !Number.isFinite(Date.parse(entry.date)) || !("categories" in entry) || !labels(entry.categories) || "tags" in entry && !labels(entry.tags) || Object.keys(entry).some((key) => !["url", "title", "date", "content", "tags", "categories"].includes(key))) {
      throw new Error("Invalid search record");
    }
    if (seen.has(entry.url))
      throw new Error(`Duplicate search URL: ${entry.url}`);
    if (expected && !expected.has(entry.url))
      throw new Error(`Unexpected search URL: ${entry.url}`);
    seen.add(entry.url);
  }
  for (const url of expected ?? []) {
    if (!seen.has(url))
      throw new Error(`Missing search URL: ${url}`);
  }
  return data;
}

// plugins/search-index.ts
function filterSearchIndex(data, expected) {
  if (!Array.isArray(data))
    throw new Error("Missing native search records");
  const records = data.flatMap((row) => {
    if (!row || typeof row !== "object" || !("url" in row) || typeof row.url !== "string") {
      throw new Error("Malformed native search URL");
    }
    const url = row.url.replace(/\/index\.html$/u, "/");
    return expected.has(url) ? [{ ...row, url }] : [];
  });
  const entries = parseSearchIndex(records, expected);
  for (const entry of entries) {
    if (entry.tags)
      entry.tags = entry.tags.toSorted(([, a], [, b]) => a < b ? -1 : a > b ? 1 : 0);
  }
  return entries.sort((a, b) => Date.parse(b.date) - Date.parse(a.date) || (a.url < b.url ? -1 : 1));
}
function register(runtime) {
  runtime.extend.filter.register("before_generate", () => {
    runtime.theme.setView("_pages/search.ejs", `
<link rel="stylesheet" href="/search/search.css?v=20261215-1">
<section class="kratos-hentry kratos-page-inner kr-search-input">
  <h1 class="kratos-page-title">站内搜索</h1>
  <form role="search" action="/search/" method="get">
    <input id="search-input" name="s" type="search" maxlength="80" aria-label="站内搜索关键词"
      placeholder="输入标题、标签或正文关键词" aria-controls="kr-search-results">
    <button type="submit">搜索</button>
  </form>
  <p id="kr-search-notice" role="status" aria-live="polite" aria-atomic="true">输入关键词后按回车搜索。</p>
  <noscript>站内搜索需要 JavaScript。也可以浏览<a href="/knowledge/">知识索引</a>或<a href="/archives/">档案馆</a>。</noscript>
</section>
<section id="kr-search-results" aria-label="搜索结果"></section>
<script>
  import("/search/search.js?v=20261215-1").then(module => module.mountSearch()).catch(() => {
    const status = document.getElementById("kr-search-notice");
    if (status) status.textContent = "搜索组件加载失败，请刷新页面重试。";
  });
</script>`);
  });
  runtime.extend.filter.register("after_generate", async () => {
    const path = "search-index.json";
    const stream = runtime.route.get(path);
    if (!stream)
      throw new Error("Kratos local search index is missing");
    const expected = new Set(searchablePages);
    runtime.locals.get("posts").each((post) => {
      if (post.published && post.source.startsWith("_posts/")) {
        expected.add(post.path.startsWith("/") ? post.path : `/${post.path}`);
      }
    });
    const records = filterSearchIndex(JSON.parse(await import_consumers.text(stream)), expected);
    runtime.route.set(path, JSON.stringify(records));
  });
}
if (typeof hexo !== "undefined")
  register(hexo);
