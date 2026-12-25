import { createRequire } from "node:module";

import { describe, test } from "node:test";
import { expect } from "./expect.ts";
import { createMarkedKatexExtensions } from "../plugins/marked-katex.ts";
import { readText } from "../tools/runtime-io.ts";

const require = createRequire(import.meta.url);
const renderMarkdown = require("hexo-renderer-marked/lib/renderer") as (
  this: {
    config: {
      root?: string;
      url?: string;
      marked: Record<string, unknown>;
      post_asset_folder: boolean;
      source_dir: string;
    };
    execFilterSync: (name: string, value: unknown) => void;
  },
  data: { path: string; text: string },
  options: Record<string, unknown>,
) => string;
const { load } = require("js-yaml") as {
  load: (text: string) => { marked?: Record<string, unknown> };
};

const defaultMarkedConfig = {
  anchorAlias: false,
  autolink: true,
  breaks: true,
  descriptionLists: true,
  dompurify: false,
  external_link: {
    enable: false,
    exclude: [],
    nofollow: false,
  },
  gfm: true,
  headerIds: true,
  lazyload: false,
  mangle: true,
  modifyAnchors: 0,
  postAsset: false,
  prependRoot: true,
  sanitizeUrl: false,
  smartLists: true,
  smartypants: true,
};
const siteMarkedConfig = load(await readText("_config.yml")).marked;
if (!siteMarkedConfig) throw new Error("_config.yml: 缺少 marked 配置");

const renderWithConfig = (
  text: string,
  marked: Record<string, unknown>,
  includeKatex: boolean,
): string =>
  renderMarkdown.call(
    {
      config: {
        marked,
        post_asset_folder: false,
        root: "/",
        source_dir: "source",
        url: "https://example.test",
      },
      execFilterSync: (name, value) => {
        if (includeKatex && name === "marked:extensions" && Array.isArray(value)) {
          value.push(...createMarkedKatexExtensions());
        }
      },
    },
    { path: "synthetic.md", text },
    {},
  );

const render = (text: string): string =>
  renderWithConfig(
    text,
    {
      ...defaultMarkedConfig,
      dompurify: true,
    },
    false,
  );

const renderWithSiteConfig = (text: string): string =>
  renderWithConfig(
    text,
    {
      ...defaultMarkedConfig,
      ...siteMarkedConfig,
    },
    true,
  );

// Loading JSDOM is unusually slow on a cold Windows install. Warm the renderer
// outside an individual test timeout while keeping every assertion below on the
// real Hexo renderer and DOMPurify integration path.
render("");
renderWithSiteConfig("");

describe("hexo-renderer-marked DOMPurify integration", () => {
  test("preserves Markdown structures without double escaping", { timeout: 20_000 }, () => {
    const html = render(`
| name | value |
| --- | --- |
| code | \`<tag>\` |

\`\`\`html
<strong>safe</strong>
\`\`\`

[safe link](https://example.com/?a=1&b=2)
`);

    expect(html).toContain("<table>");
    expect(html).toContain("<code>&lt;tag&gt;</code>");
    expect(html).toContain("&lt;strong&gt;safe&lt;/strong&gt;");
    expect(html).toContain('href="https://example.com/?a=1&amp;b=2"');
    expect(html).not.toContain("&amp;lt;");
  });

  test("removes executable HTML and unsafe URL attributes", () => {
    const html = render(`
<script>alert(1)</script>
<img src="x" onerror="alert(2)">
<a href="javascript:alert(3)" onclick="alert(4)">unsafe</a>
<p data-safe="yes">plain text</p>
`);

    expect(html).not.toContain("<script");
    expect(html).not.toContain("onerror");
    expect(html).not.toContain("onclick");
    expect(html).not.toContain("javascript:");
    expect(html).toContain('<img src="x">');
    expect(html).toContain("plain text");
  });
});

describe("production Markdown sanitization policy", () => {
  test("enables URL and HTML sanitization in the site configuration", () => {
    expect(siteMarkedConfig.sanitizeUrl).toBe(true);
    expect(siteMarkedConfig.dompurify).toEqual({
      ADD_TAGS: ["#comment", "semantics", "annotation"],
      FORCE_BODY: true,
    });
  });

  test("removes executable HTML, event handlers and dangerous URL forms", () => {
    const html = renderWithSiteConfig(`
<script>alert(1)</script>

<img src="x" onerror="alert(2)">

<a href="javascript:alert(3)" onclick="alert(4)">lower</a>
<a href="JaVaScRiPt:alert(5)">mixed</a>
<a href="  javascript:alert(6)">space</a>
<a href="java&#x73;cript:alert(7)">entity</a>
<iframe src="https://example.test"></iframe>
<svg onload="alert(8)"><circle></circle></svg>
<math><annotation-xml encoding="text/html"><script>alert(9)</script></annotation-xml></math>
<!-- <script>alert(10)</script> -->
`);

    expect(html).not.toContain("<script");
    expect(html).not.toContain("onerror");
    expect(html).not.toContain("onclick");
    expect(html).not.toContain("onload");
    expect(html).not.toContain("javascript:");
    expect(html).not.toContain("<iframe");
    expect(html).not.toContain("annotation-xml");
  });

  test("preserves leading excerpt markers and Hexo Swig placeholders", () => {
    expect(renderWithSiteConfig("<!-- more -->")).toContain("<!-- more -->");
    expect(renderWithSiteConfig("<!--swig\uFFFC0-->"))
      .toContain("<!--swig\uFFFC0-->");
  });

  test("clears dangerous Markdown links and retains local footnote targets", () => {
    const html = renderWithSiteConfig(`
[one](javascript:alert) [two](vbscript:alert) [three](data:text/html,unsafe)

<sup id="fnref-1"><a href="#fn-1">1</a></sup>
<ol><li id="fn-1">Note <a href="#fnref-1">↩</a></li></ol>
`);
    expect(html.match(/href=""/gu)).toHaveLength(3);
    expect(html).toContain('id="fnref-1"><a href="#fn-1"');
    expect(html).toContain('id="fn-1">Note <a href="#fnref-1"');
  });

  test("preserves the bargaining objective and its constraints in accessible MathML", async () => {
    const post = await readText(
      "source/_posts/negotiation-fairness-bargaining/negotiation-fairness-bargaining.md",
    );
    const formula = post.split("$$").find(part => part.includes("arg\\,max"));
    if (!formula) throw new Error("Missing bargaining objective");
    const html = renderWithSiteConfig(`$$${formula}$$`);
    const presentation = html.split("<annotation")[0] ?? "";
    expect(presentation).toContain("<munder>");
    expect(presentation).toContain("arg max");
    expect(presentation.match(/<mo>≥<\/mo>/gu)).toHaveLength(2);
    expect(presentation).toContain("<mo>∈</mo>");
    expect(html).toContain('<annotation encoding="application/x-tex">');
  });

  test("preserves summaries, study markup, code, KaTeX MathML and more marker", () => {
    const html = renderWithSiteConfig(`
Intro paragraph.

<!-- more -->

<details data-study-visual="demo">
<summary><span class="study-summary-title">交互演示</span></summary>
<p>正文。</p>
</details>

<div class="study-table-scroll" tabindex="0" role="region" aria-label="对照表">
<table><tbody><tr><td>1</td></tr></tbody></table>
</div>

| name | value |
| --- | --- |
| code | \`<tag>\` |

\`\`\`html
<script>alert(11)</script>
\`\`\`

Inline $a^2+b^2=c^2$ and $\\sqrt{x}$.
`);

    expect(html).toContain("<!-- more -->");
    expect(html).toContain('<details data-study-visual="demo">');
    expect(html).toContain('<span class="study-summary-title">交互演示</span>');
    expect(html).toContain(
      '<div class="study-table-scroll" tabindex="0" role="region" aria-label="对照表">',
    );
    expect(html).toContain("<table>");
    expect(html).toContain("<code>&lt;tag&gt;</code>");
    expect(html).toContain("&lt;script&gt;alert(11)&lt;/script&gt;");
    expect(html).toContain('class="katex"');
    expect(html).toContain("<semantics>");
    expect(html).toContain('<annotation encoding="application/x-tex">a^2+b^2=c^2</annotation>');
    expect(html).toContain("<svg");
    expect(html).not.toContain("<script");
  });
});
