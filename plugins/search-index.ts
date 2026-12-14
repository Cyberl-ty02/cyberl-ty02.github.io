import { text } from "node:stream/consumers";
import { parseSearchIndex, searchablePages } from "../frontend/search-index.ts";

interface Post {
  path: string;
  source: string;
  published: boolean;
}

interface HexoRuntime {
  extend: { filter: { register(name: "after_generate", fn: () => Promise<void>): void } };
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
  return parseSearchIndex(records, expected).sort((a, b) =>
    Date.parse(b.date) - Date.parse(a.date) || (a.url < b.url ? -1 : 1));
}

function register(runtime: HexoRuntime) {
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
