import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { DEFAULT_COMMENT_PROVIDER } from "../frontend/comments/config.ts";
import {
  bundledRuntimeArtifacts,
  runtimeArtifacts,
  twikooLocaleNames,
  vendoredRuntimeArtifacts,
} from "./runtime-artifacts.ts";
import { categories, tags, taxonomySlug } from "./taxonomy.ts";
import { checkSearchOutput, redirect } from "./search-contract.ts";
import { isOwnGeneratedPublicText, scanGeneratedPublicText } from "./generated-privacy.ts";

function findHtmlTagEnd(html: string, start: number): number {
  let quote: string | null = null;
  for (let index = start + 1; index < html.length; index += 1) {
    const character = html[index];
    if (quote !== null) {
      if (character === quote) quote = null;
      continue;
    }
    if (character === '"' || character === "'") {
      quote = character;
      continue;
    }
    if (character === ">") return index + 1;
  }
  return -1;
}

function findMatchingDivEnd(
  html: string,
  openingStart: number,
): { start: number; end: number } | null {
  let depth = 0;
  let cursor = openingStart;
  while (cursor < html.length) {
    const tagStart = html.indexOf("<", cursor);
    if (tagStart === -1) return null;
    if (html.startsWith("<!--", tagStart)) {
      const commentEnd = html.indexOf("-->", tagStart + 4);
      if (commentEnd === -1) return null;
      cursor = commentEnd + 3;
      continue;
    }
    const tagEnd = findHtmlTagEnd(html, tagStart);
    if (tagEnd === -1) return null;
    const tag = html.slice(tagStart, tagEnd);
    if (/^<div(?:\s|>)/iu.test(tag)) depth += 1;
    else if (/^<\/div\s*>$/iu.test(tag)) {
      depth -= 1;
      if (depth === 0) return { start: tagStart, end: tagEnd };
    }
    if (/^<(?:script|style)(?:\s|>)/iu.test(tag)) {
      const closingTag = new RegExp(
        `</${/^<script/iu.test(tag) ? "script" : "style"}\\s*>`,
        "giu",
      );
      closingTag.lastIndex = tagEnd;
      const closingMatch = closingTag.exec(html);
      if (!closingMatch) return null;
      cursor = closingMatch.index + closingMatch[0].length;
      continue;
    }
    cursor = tagEnd;
  }
  return null;
}

function studyTableScrollProblems(html: string): string[] {
  const problems: string[] = [];
  const openingPattern =
    /<div\b[^>]*\bclass=(["'])[^"']*\bstudy-table-scroll\b[^"']*\1[^>]*>/giu;
  for (const opening of html.matchAll(openingPattern)) {
    const openingStart = opening.index;
    const openingEnd = openingStart + opening[0].length;
    const closing = findMatchingDivEnd(html, openingStart);
    if (closing === null) {
      problems.push("study-table-scroll 容器缺少闭合标签");
      continue;
    }
    const inner = html.slice(openingEnd, closing.start);
    if (!/<table\b/iu.test(inner)) {
      problems.push("study-table-scroll 容器未包含表格");
    }
    if (/<(?:h[1-6]|p|section|article|main|details)\b/iu.test(inner)) {
      problems.push("study-table-scroll 容器错误包裹了后续正文或章节标题");
    }
    if (/<div\b[^>]*\bclass=(["'])[^"']*\bstudy-table-scroll\b[^"']*\1/iu.test(inner)) {
      problems.push("study-table-scroll 容器出现嵌套");
    }
  }
  return problems;
}

const problems: string[] = [];
const licenseUrl = "https://github.com/Cyberl-ty02/cyberl-ty02.github.io/blob/main/LICENSE";
const homePath = "public/index.html";
const home = Bun.file(homePath);

function pageCopyrightNotices(html: string): string[] {
  return [...html.matchAll(/<span itemprop="copyrightNotice">([\s\S]*?)<\/span>/giu)]
    .map(match => match[1] ?? "");
}

function checkPageCopyrightNotices(path: string, html: string): void {
  const notices = pageCopyrightNotices(html);
  if (notices.length === 0) {
    problems.push(`${path}: 缺少公开版权提示`);
    return;
  }
  for (const notice of notices) {
    if (!notice.includes("MITNC-1.0") || !notice.includes(licenseUrl)) {
      problems.push(`${path}: 公开版权提示未指向 MITNC-1.0 与完整条款`);
    }
    if (/creativecommons\.org|CC BY-SA 4\.0|CC BY-NC-SA 4\.0/iu.test(notice)) {
      problems.push(`${path}: 公开版权提示仍使用旧 CC 模板`);
    }
  }
}

if (!(await home.exists())) {
  problems.push(`${homePath}: 尚未生成站点，请先运行 bun run build:site`);
} else {
  const html = await home.text();
  if (!html.includes('href="https://github.com/Cyberl-ty02"')) {
    problems.push(`${homePath}: 页脚 GitHub 链接没有指向博客维护者主页`);
  }
  if (html.includes('id="kr-donate-modal"') || html.includes("krOpenDonateModal()")) {
    problems.push(`${homePath}: 生成首页仍包含捐赠入口或弹窗`);
  }
  if (html.includes("pageview-count")) {
    problems.push(`${homePath}: 首页不应输出文章访问量占位`);
  }
  const footerStart = html.indexOf('<div id="footer">');
  const footerEnd = footerStart >= 0 ? html.indexOf("</footer>", footerStart) : -1;
  const footerHtml = footerStart >= 0 && footerEnd > footerStart
    ? html.slice(footerStart, footerEnd)
    : "";
  if (!footerHtml.includes("MITNC-1.0") || !footerHtml.includes(licenseUrl)) {
    problems.push(`${homePath}: 全站页脚缺少 MITNC-1.0 与完整条款链接`);
  }
  if (/creativecommons\.org|CC BY-NC-SA 4\.0/iu.test(footerHtml)) {
    problems.push(`${homePath}: 全站页脚仍包含主题默认 CC 版权模板`);
  }
}

for (const category of categories) {
  const path = `public/categories/${taxonomySlug(category)}/index.html`;
  if (!(await Bun.file(path).exists())) {
    problems.push(`${path}: 缺少正式分类页面`);
  }
}

for (const tag of tags) {
  const path = `public/tags/${taxonomySlug(tag)}/index.html`;
  if (!(await Bun.file(path).exists())) {
    problems.push(`${path}: 缺少正式标签页面`);
  }
}

await checkSearchOutput();

const siteConfigPath = "public/config.json";
const siteConfigFile = Bun.file(siteConfigPath);
if (!(await siteConfigFile.exists())) {
  problems.push(`${siteConfigPath}: 缺少生成的全站配置`);
} else {
  try {
    const siteConfig = await siteConfigFile.json() as {
      copyrightNoticeForCopy?: { template?: unknown };
    };
    const copyTemplate = siteConfig.copyrightNoticeForCopy?.template;
    if (
      typeof copyTemplate !== "string" ||
      !copyTemplate.includes("MITNC-1.0") ||
      !copyTemplate.includes("LicenseRef-MITNC-1.0") ||
      !copyTemplate.includes(licenseUrl)
    ) {
      problems.push(`${siteConfigPath}: 复制追加版权模板未指向 MITNC-1.0`);
    }
    if (
      typeof copyTemplate === "string" &&
      /creativecommons\.org|CC BY-NC-SA 4\.0/iu.test(copyTemplate)
    ) {
      problems.push(`${siteConfigPath}: 复制追加版权模板仍包含旧 CC 声明`);
    }
  } catch (error) {
    problems.push(`${siteConfigPath}: 无法解析生成配置（${String(error)}）`);
  }
}

for (const feedPath of ["public/atom.xml", "public/rss.xml", "public/feed.xml"]) {
  const feedFile = Bun.file(feedPath);
  if (!(await feedFile.exists())) continue;
  const feedText = await feedFile.text();
  const rightsPattern = feedPath.endsWith("atom.xml")
    ? /<rights(?:\s[^>]*)?>([\s\S]*?)<\/rights>/iu
    : /<copyright(?:\s[^>]*)?>([\s\S]*?)<\/copyright>/iu;
  const feedRights = rightsPattern.exec(feedText)?.[1] ?? "";
  if (!feedRights.includes("MITNC-1.0") || !feedRights.includes("LicenseRef-MITNC-1.0") ||
    !feedRights.includes(licenseUrl)) {
    problems.push(`${feedPath}: 版权声明未指向 MITNC-1.0 与完整条款`);
  }
  if (/All rights reserved|creativecommons\.org|CC BY-NC-SA 4\.0/iu.test(feedRights)) {
    problems.push(`${feedPath}: 版权声明仍包含旧的保留权利或 CC 文本`);
  }
}

const articleGlob = new Bun.Glob("public/posts/**/*.html");
let articleCount = 0;
for await (const path of articleGlob.scan({ cwd: process.cwd(), onlyFiles: true })) {
  if (path.replaceAll("\\", "/") === `public/${redirect}`) continue;
  articleCount += 1;
  const html = await Bun.file(path).text();
  if (!html.includes('/share/share.js') || !html.includes('/share/share.css')) {
    problems.push(`${path}: 缺少本地分享运行时或样式`);
  }
  for (const problem of studyTableScrollProblems(html)) {
    problems.push(`${path}: ${problem}`);
  }
  if (html.includes('id="kr-donate-modal"') || html.includes("krOpenDonateModal()")) {
    problems.push(`${path}: 生成页面仍包含捐赠入口或弹窗`);
  }
  checkPageCopyrightNotices(path, html);
}

for (const pagePath of ["public/knowledge/index.html", "public/friends/index.html"]) {
  const pageFile = Bun.file(pagePath);
  if (await pageFile.exists()) checkPageCopyrightNotices(pagePath, await pageFile.text());
}

function publicOutput(output: string): string | null {
  return output.startsWith("source/") ? `public/${output.slice("source/".length)}` : null;
}

for (const artifact of runtimeArtifacts) {
  const outputExists = await Bun.file(artifact.output).exists();
  if (!outputExists) {
    problems.push(`${artifact.output}: 缺少声明的生成物或第三方资源`);
  }
  const published = publicOutput(artifact.output);
  if (published && !(await Bun.file(published).exists())) {
    problems.push(`${published}: 生成站点缺少声明的运行资源`);
  } else if (published && outputExists) {
    const sourceBytes = Buffer.from(await Bun.file(artifact.output).arrayBuffer());
    const publishedBytes = Buffer.from(await Bun.file(published).arrayBuffer());
    if (!sourceBytes.equals(publishedBytes)) {
      problems.push(`${published}: 与受跟踪的生成物 ${artifact.output} 不一致`);
    }
  }
}

for (const artifact of bundledRuntimeArtifacts) {
  const file = Bun.file(artifact.output);
  if (!(await file.exists()) || artifact.format === "css") continue;
  const contents = await file.text();
  if (artifact.format === "esm" && !/\bexport\s*(?:\{|[A-Za-z_$])/u.test(contents)) {
    problems.push(`${artifact.output}: 预期为浏览器 ESM 生成物`);
  }
  if (artifact.format === "cjs" && !contents.includes("module.exports")) {
    problems.push(`${artifact.output}: 预期为 Hexo CommonJS 生成物`);
  }
}

for (const artifact of vendoredRuntimeArtifacts) {
  const source = Bun.file(artifact.source);
  const output = Bun.file(artifact.output);
  if (!(await source.exists()) || !(await output.exists())) continue;
  if (!Buffer.from(await source.arrayBuffer()).equals(Buffer.from(await output.arrayBuffer()))) {
    problems.push(`${artifact.output}: 第三方资源与 ${artifact.source} 不一致`);
  }
  if (!(await Bun.file(artifact.licenseOutput).exists())) {
    problems.push(`${artifact.output}: 缺少必要的第三方许可证`);
  }
}

const katexCssPath = "source/katex/katex.min.css";
const katexCss = Bun.file(katexCssPath);
if (await katexCss.exists()) {
  const css = await katexCss.text();
  const declaredOutputs = new Set(runtimeArtifacts.map(({ output }) => output));
  for (const match of css.matchAll(/url\(fonts\/([^)]+)\)/gu)) {
    const font = match[1];
    if (!font || !declaredOutputs.has(`source/katex/fonts/${font}`)) {
      problems.push(`${katexCssPath}: 字体引用未在运行资源清单中声明: ${font ?? "<missing>"}`);
    }
  }
  if (/url\(["']?(?:https?:)?\/\//iu.test(css)) {
    problems.push(`${katexCssPath}: KaTeX 样式不应依赖外部 CDN`);
  }
}

const generatedLocales = new Set<string>();
for await (const locale of new Bun.Glob("*.js").scan({
  cwd: "source/comments/twikoo/locales",
  onlyFiles: true,
})) {
  generatedLocales.add(locale);
}
for (const locale of twikooLocaleNames) {
  if (!generatedLocales.has(locale)) {
    problems.push(`source/comments/twikoo/locales/${locale}: 缺少声明的 Twikoo locale`);
  }
}
for (const locale of generatedLocales) {
  if (!(twikooLocaleNames as readonly string[]).includes(locale)) {
    problems.push(`source/comments/twikoo/locales/${locale}: 未在生成物清单中声明`);
  }
}

for (const path of [
  "public/comments/waline.js",
  "public/comments/waline.css",
  "public/comments/waline-overrides.css",
]) {
  if (await Bun.file(path).exists()) problems.push(`${path}: 已退役的 Waline 资源不应继续生成`);
}

if (await home.exists()) {
  const html = await home.text();
  if (/https:\/\/(?:unpkg|cdn\.jsdelivr)\.com\/twikoo/iu.test(html)) {
    problems.push(`${homePath}: 仍从第三方 CDN 加载 Twikoo 客户端`);
  }
  for (const asset of [
    "/katex/katex.min.css?v=0.19.1",
    "/katex/katex-overrides.css?v=20261027-1",
    "/comments/comments.js?v=20261218-1",
    "/comments/comments.css?v=20261218-1",
  ]) {
    if (!html.includes(asset)) problems.push(`${homePath}: 未引用本地资源 ${asset}`);
  }
  if (/waline(?:-overrides)?\.(?:css|js)|cyblwalcom\.zeabur\.app/iu.test(html)) {
    problems.push(`${homePath}: 正式页面不应引用已退役的 Waline 资源或 endpoint`);
  }
  if (html.includes("/comments/twikoo/twikoo.min.js")) {
    problems.push(`${homePath}: Twikoo 未启用时不应直接注入其客户端`);
  }
}

const defaultProviderConfig = await Bun.file("frontend/comments/config.ts").text();
if (!defaultProviderConfig.includes("https://cybltwicom.netlify.app/.netlify/functions/twikoo")) {
  problems.push("frontend/comments/config.ts: 缺少公开 Twikoo endpoint");
}

const dispatcherPath = "public/comments/comments.js";
if (await Bun.file(dispatcherPath).exists()) {
  const generatedDispatcher = await Bun.file(dispatcherPath).text();
  if (!generatedDispatcher.includes(`comments-provider:${DEFAULT_COMMENT_PROVIDER}`)) {
    problems.push(`${dispatcherPath}: 普通构建标记与 DEFAULT_COMMENT_PROVIDER 不一致`);
  }
  if (/legacy-waline|waline\.js|cyblwalcom\.zeabur\.app/iu.test(generatedDispatcher)) {
    problems.push(`${dispatcherPath}: 不应包含已退役的 Waline 运行链`);
  }
  if (!generatedDispatcher.includes("/comments/twikoo.js?v=20261218-1")) {
    problems.push(`${dispatcherPath}: 缺少与页面缓存版本一致的 Twikoo 动态入口`);
  }

  try {
    const moduleUrl = `${pathToFileURL(resolve(dispatcherPath)).href}?check=${Date.now()}`;
    const generated = await import(moduleUrl) as {
      ACTIVE_COMMENT_PROVIDER?: string;
    };
    if (generated.ACTIVE_COMMENT_PROVIDER !== DEFAULT_COMMENT_PROVIDER) {
      problems.push(
        `${dispatcherPath}: 最终 JS 实际提供者 ${generated.ACTIVE_COMMENT_PROVIDER ?? "<missing>"} ` +
        `与 DEFAULT_COMMENT_PROVIDER ${DEFAULT_COMMENT_PROVIDER} 不一致`,
      );
    }
  } catch (error) {
    problems.push(`${dispatcherPath}: 无法导入并验证最终 Provider（${String(error)}）`);
  }
}

const samplePostPath =
  "public/posts/doom-emacs-windows/doom-emacs-windows/index.html";
const samplePost = Bun.file(samplePostPath);
if (await samplePost.exists()) {
  const html = await samplePost.text();
  if (!html.includes('id="comments-root"') || !html.includes("data-comments-container")) {
    problems.push(`${samplePostPath}: 缺少提供者中性的评论容器`);
  }
  if (!html.includes('data-path="/posts/doom-emacs-windows/doom-emacs-windows/"')) {
    problems.push(`${samplePostPath}: 评论路径没有保留目录式 permalink 与尾斜杠`);
  }
  if (!html.includes("comment-count waline-comment-count")) {
    problems.push(`${samplePostPath}: 评论计数器缺少上游主题兼容类名`);
  }
  if (!html.includes("pageview-count waline-pageview-count")) {
    problems.push(`${samplePostPath}: 文章访问量缺少上游主题兼容类名`);
  }
  if (html.includes('id="twikoo_visitors"')) {
    problems.push(`${samplePostPath}: 不应启用 Twikoo init 的隐式第二计数入口`);
  }
}

const commentsDisabledPostPath =
  "public/posts/excerpts-from-websites/excerpts-from-websites/index.html";
const commentsDisabledPost = Bun.file(commentsDisabledPostPath);
if (await commentsDisabledPost.exists()) {
  const html = await commentsDisabledPost.text();
  if (!html.includes("pageview-count waline-pageview-count")) {
    problems.push(`${commentsDisabledPostPath}: comments:false 文章仍应保留访问量占位`);
  }
  if (html.includes("data-comments-container")) {
    problems.push(`${commentsDisabledPostPath}: comments:false 文章不应输出评论容器`);
  }
}

const generatedGlob = new Bun.Glob("public/**/*");
for await (const path of generatedGlob.scan({ cwd: process.cwd(), onlyFiles: true })) {
  const normalizedPath = path.replaceAll("\\", "/");
  if (/\.(?:lean|olean|ilean)$/iu.test(normalizedPath) || normalizedPath.includes("/.lake/")) {
    problems.push(`${path}: Lean 证明源码或构建产物不得进入 public/`);
    continue;
  }
  if (!isOwnGeneratedPublicText(path)) continue;
  const contents = await Bun.file(path).text();
  problems.push(...scanGeneratedPublicText(path, contents));
}

const expectedRenderedText: ReadonlyArray<[string, string]> = [
  [
    "public/posts/gentoo-musl/gentoo-musl/index.html",
    "x86_64-pc-linux-musl",
  ],
  [
    "public/posts/gentoo-glibc/gentoo-glibc/index.html",
    "x86_64-pc-linux-gnu",
  ],
  [
    "public/posts/gentoo-sonicde-openrc-migration/gentoo-sonicde-openrc-migration/index.html",
    "Sonic Login Manager",
  ],
  [
    "public/posts/hexo-waline-bun-notes/hexo-waline-bun-notes/index.html",
    "TypeScript 检查层",
  ],
  [
    "public/knowledge/index.html",
    "路径 A：人工智能基础",
  ],
  [
    "public/knowledge/index.html",
    "考试速览",
  ],
  [
    "public/posts/hello-world/hello-world/index.html",
    "2026 年 12 月内容结构更新",
  ],
  [
    "public/posts/best-response-correspondence-and-equilibrium-structures/best-response-correspondence-and-equilibrium-structures/index.html",
    "Best-response correspondence",
  ],
  [
    "public/posts/extensive-form-strategy-spe-and-multistage-decisions/extensive-form-strategy-spe-and-multistage-decisions/index.html",
    "可信行动与不可信威胁",
  ],
  [
    "public/posts/propositional-logic-resolution/propositional-logic-resolution/index.html",
    "切换 P、Q，检查六种逻辑联结词",
  ],
  [
    "public/posts/propositional-logic-resolution/propositional-logic-resolution/index.html",
    "proofs/CyberlProofs/Logic.lean",
  ],
  [
    "public/posts/ai-search-reasoning-notes/ai-search-reasoning-notes/index.html",
    "proofs/CyberlProofs/SearchComplexity.lean",
  ],
  [
    "public/posts/negotiation-fairness-bargaining/negotiation-fairness-bargaining/index.html",
    "proofs/CyberlProofs/SocialChoice.lean",
  ],
  [
    "public/posts/voting-social-choice-theory/voting-social-choice-theory/index.html",
    "proofs/CyberlProofs/SocialChoice.lean",
  ],
  [
    "public/posts/cooperative-games-shapley-banzhaf/cooperative-games-shapley-banzhaf/index.html",
    "proofs/CyberlProofs/SocialChoice.lean",
  ],
  [
    "public/posts/from-turing-test-to-agent-architectures/from-turing-test-to-agent-architectures/index.html",
    "SOAR",
  ],
];

for (const [path, expected] of expectedRenderedText) {
  const file = Bun.file(path);
  if (!(await file.exists())) {
    problems.push(`${path}: 缺少预期文章页面`);
    continue;
  }
  if (!(await file.text()).includes(expected)) {
    problems.push(`${path}: 没有渲染预期文本：${expected}`);
  }
}

if (problems.length > 0) {
  console.error(`生成结果检查失败（${problems.length} 项）：`);
  for (const problem of problems) console.error(`- ${problem}`);
  process.exit(1);
}

console.log(`生成结果检查通过：已检查首页及 ${articleCount} 篇文章页面。`);
