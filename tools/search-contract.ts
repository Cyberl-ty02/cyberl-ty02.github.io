import { join } from "node:path";
import frontMatter from "hexo-front-matter";
import { parseSearchIndex, searchablePages } from "../frontend/search-index.ts";
import { privacyPatterns } from "./content-contracts.ts";

const oldGuide = "gentoo-endeavouros-btrfs-openrc-install";
export const redirect = `posts/${oldGuide}/${oldGuide}/index.html`;
const target = "/posts/gentoo-musl/gentoo-musl/";

// The legacy bookmark must be a verbatim static redirect, never a themed post.
export async function verifyRedirect(root: string) {
  const html = await Bun.file(join(root, "public", redirect)).text();
  if (html !== await Bun.file(join(root, "source", redirect)).text() ||
      !html.includes(`rel="canonical" href="https://kagaranakaki.top${target}"`) ||
      !html.includes(`http-equiv="refresh" content="0; url=${target}"`) ||
      !(await Bun.file(join(root, "public", target, "index.html")).exists())) {
    throw new Error("Invalid Gentoo guide redirect");
  }
}

export async function checkSearchOutput() {
  await verifyRedirect(".");
  const sitemap = await Bun.file("public/sitemap.xml").text();
  if (sitemap.includes(oldGuide) || !sitemap.includes(target)) throw new Error("Incorrect guide in sitemap");
  const page = await Bun.file("public/search/index.html").text();
  if (page.split('id="search-input"').length !== 2 || page.includes("kr-search.min.js") ||
      page.includes("inpSearch(") || page.split('import("/search/search.js?').length !== 2 ||
      !page.includes('href="/search/search.css?') || !page.includes('aria-live="polite"')) {
    throw new Error("Expected one accessible search form and one local client");
  }
  const home = await Bun.file("public/index.html").text();
  if (!home.includes('href="/search/"') || /\/search\/search\.(?:css|js)/u.test(home)) {
    throw new Error("Search navigation or on-demand loading contract failed");
  }

  // Derive coverage independently from the source, including custom permalinks.
  const expected = new Set(searchablePages);
  for await (const file of new Bun.Glob("**/*.md").scan("source/_posts")) {
    const meta = frontMatter.parse(await Bun.file(join("source/_posts", file)).text());
    if (meta.published === false) continue;
    const slug = file.replaceAll("\\", "/").replace(/\.md$/u, "");
    const url = typeof meta.permalink === "string" ? meta.permalink : `/posts/${slug}/`;
    if (expected.has(url)) throw new Error(`Duplicate article permalink: ${url}`);
    expected.add(url);
  }
  const entries = parseSearchIndex(await Bun.file("public/search-index.json").json(), expected);
  for (const entry of entries) {
    if (!(await Bun.file(`public${entry.url}index.html`).exists())) {
      throw new Error(`Missing search destination: ${entry.url}`);
    }
    for (const [pattern, description] of privacyPatterns) {
      if (pattern.test(JSON.stringify(entry))) throw new Error(`${entry.url}: ${description}`);
    }
  }
  console.log(`搜索索引检查通过：${entries.length} 条公开记录。`);
}
