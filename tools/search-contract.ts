import { join } from "node:path";
import { parseFrontMatter } from "../plugins/hexo-front-matter.ts";
import { parseSearchIndex, searchablePages } from "../frontend/search-index.ts";
import { privacyPatterns } from "./content-contracts.ts";
import { fileExists, globFiles, readJson, readText } from "./runtime-io.ts";

const oldGuide = "gentoo-endeavouros-btrfs-openrc-install";
export const redirect = `posts/${oldGuide}/${oldGuide}/index.html`;
const target = "/posts/gentoo-musl/gentoo-musl/";

// The legacy bookmark must be a verbatim static redirect, never a themed post.
export async function verifyRedirect(root: string) {
  const html = await readText(join(root, "public", redirect));
  if (html !== await readText(join(root, "source", redirect)) ||
      !html.includes(`rel="canonical" href="https://kagaranakaki.top${target}"`) ||
      !html.includes(`http-equiv="refresh" content="0; url=${target}"`) ||
      !(await fileExists(join(root, "public", target, "index.html")))) {
    throw new Error("Invalid Gentoo guide redirect");
  }
}

export async function checkSearchOutput() {
  await verifyRedirect(".");
  const sitemap = await readText("public/sitemap.xml");
  if (sitemap.includes(oldGuide) || !sitemap.includes(target)) throw new Error("Incorrect guide in sitemap");
  const page = await readText("public/search/index.html");
  if (page.split('id="search-input"').length !== 2 || page.includes("kr-search.min.js") ||
      page.includes("inpSearch(") || page.split('import("/search/search.js?').length !== 2 ||
      !page.includes('href="/search/search.css?') || !page.includes('aria-live="polite"')) {
    throw new Error("Expected one accessible search form and one local client");
  }
  const home = await readText("public/index.html");
  if (!home.includes('href="/search/"') || /\/search\/search\.(?:css|js)/u.test(home)) {
    throw new Error("Search navigation or on-demand loading contract failed");
  }

  // Derive coverage independently from the source, including custom permalinks.
  const expected = new Set(searchablePages);
  for (const file of await globFiles("**/*.md", "source/_posts")) {
    const meta = parseFrontMatter(await readText(join("source/_posts", file)));
    if (meta.published === false) continue;
    const slug = file.replaceAll("\\", "/").replace(/\.md$/u, "");
    const url = typeof meta.permalink === "string" ? meta.permalink : `/posts/${slug}/`;
    if (expected.has(url)) throw new Error(`Duplicate article permalink: ${url}`);
    expected.add(url);
  }
  const entries = parseSearchIndex(await readJson("public/search-index.json"), expected);
  for (const entry of entries) {
    if (!(await fileExists(`public${entry.url}index.html`))) {
      throw new Error(`Missing search destination: ${entry.url}`);
    }
    for (const [pattern, description] of privacyPatterns) {
      if (pattern.test(JSON.stringify(entry))) throw new Error(`${entry.url}: ${description}`);
    }
  }
  console.log(`搜索索引检查通过：${entries.length} 条公开记录。`);
}
