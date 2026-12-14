import { text } from "node:stream/consumers";
import { parseSearchIndex, searchablePages } from "../frontend/search-index.ts";

interface Post {
  path: string;
  source: string;
  published: boolean;
}

interface HexoRuntime {
  extend: { filter: { register(name: "before_generate" | "after_generate", fn: () => void | Promise<void>): void } };
  theme: { setView(path: string, template: string): void };
  locals: { get(name: "posts"): { each(fn: (post: Post) => void): void } };
  route: {
    get(path: string): NodeJS.ReadableStream | undefined;
    set(path: string, data: string): void;
  };
}

declare const hexo: HexoRuntime | undefined;

export function filterSearchIndex(data: unknown, expected: ReadonlySet<string>) {
  if (!Array.isArray(data)) throw new Error("Missing native search records");
  const records = data.flatMap((row: unknown) => {
    if (!row || typeof row !== "object" || !("url" in row) || typeof row.url !== "string") {
      throw new Error("Malformed native search URL");
    }
    const url = row.url.replace(/\/index\.html$/u, "/");
    return expected.has(url) ? [{ ...row, url }] : [];
  });
  const entries = parseSearchIndex(records, expected);
  // Hexo can enumerate tag relations in different orders after a clean build.
  for (const entry of entries) {
    if (entry.tags) entry.tags = entry.tags.toSorted(([, a], [, b]) => a < b ? -1 : a > b ? 1 : 0);
  }
  return entries.sort((a, b) =>
    Date.parse(b.date) - Date.parse(a.date) || (a.url < b.url ? -1 : 1));
}

function register(runtime: HexoRuntime) {
  // Keep the native local generator and shell. PJAX replays classic scripts in
  // #main, so use one dynamic import here rather than a site-wide module.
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
  // Transform the native route before Hexo writes files or serves a preview.
  runtime.extend.filter.register("after_generate", async () => {
    const path = "search-index.json";
    const stream = runtime.route.get(path);
    if (!stream) throw new Error("Kratos local search index is missing");
    const expected = new Set(searchablePages);
    runtime.locals.get("posts").each(post => {
      if (post.published && post.source.startsWith("_posts/")) {
        expected.add(post.path.startsWith("/") ? post.path : `/${post.path}`);
      }
    });
    const records = filterSearchIndex(JSON.parse(await text(stream)), expected);
    runtime.route.set(path, JSON.stringify(records));
  });
}

if (typeof hexo !== "undefined") register(hexo);
