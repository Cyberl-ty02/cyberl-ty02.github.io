import { parsePostMetadata, privacyPatterns } from "./content-contracts.ts";
import {
  allowedCategories,
  allowedTags,
  maximumTagsPerPost,
} from "./taxonomy.ts";
import { fileExists, globFiles, readJson, readText } from "./runtime-io.ts";

const problems: string[] = [];
const postFiles = await globFiles("source/_posts/**/*.md");
const usedTags = new Set<string>();
const categoryCounts = new Map<string, number>();
const tagCounts = new Map<string, number>();
let postCount = 0;

for (const path of postFiles) {
  postCount += 1;
  const contents = await readText(path);
  let metadata;
  try {
    metadata = parsePostMetadata(contents);
  } catch (error) {
    problems.push(`${path}: ${error instanceof Error ? error.message : String(error)}`);
    continue;
  }

  if (!metadata.title) problems.push(`${path}: 缺少 title`);
  if (!metadata.date.present) problems.push(`${path}: 缺少 date`);
  else if (!metadata.date.valid) problems.push(`${path}: date 必须是有效日期`);
  if (metadata.updated.present && !metadata.updated.valid) {
    problems.push(`${path}: updated 必须是有效日期`);
  }
  if (metadata.donate !== false) {
    problems.push(`${path}: donate 必须显式设为 false`);
  }
  if (!metadata.category || !allowedCategories.has(metadata.category)) {
    problems.push(`${path}: 分类不在约定集合中：${metadata.category ?? "<missing>"}`);
  } else {
    categoryCounts.set(metadata.category, (categoryCounts.get(metadata.category) ?? 0) + 1);
  }
  if (!metadata.tags) {
    problems.push(`${path}: tags 必须是 YAML 字符串列表`);
  } else {
    if (metadata.tags.length === 0 || metadata.tags.length > maximumTagsPerPost) {
      problems.push(`${path}: 标签数量必须为 1–${maximumTagsPerPost} 个，当前为 ${metadata.tags.length}`);
    }
    if (new Set(metadata.tags).size !== metadata.tags.length) {
      problems.push(`${path}: 标签不得重复`);
    }
    for (const tag of metadata.tags) {
      if (!tag.trim()) {
        problems.push(`${path}: 标签不得为空`);
      } else if (!allowedTags.has(tag)) {
        problems.push(`${path}: 标签不在约定集合中：${tag}`);
      } else {
        usedTags.add(tag);
        tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
      }
    }
  }

  for (const [pattern, description] of privacyPatterns) {
    if (pattern.test(contents)) problems.push(`${path}: 检测到${description}`);
  }
}

for (const tag of allowedTags) {
  if (!usedTags.has(tag)) problems.push(`taxonomy 标签没有正式文章使用：${tag}`);
}

const themeConfig = await readText("_config.kratos-rebirth.yml");
const licenseUrl = "https://github.com/Cyberl-ty02/cyberl-ty02.github.io/blob/main/LICENSE";
if (!/^donate:\r?\n\s+enable:\s+false\s*$/mu.test(themeConfig)) {
  problems.push("_config.kratos-rebirth.yml: donate.enable 必须保持为 false");
}
if (/https:\/\/(?:unpkg|cdn\.jsdelivr)\.com\/twikoo/iu.test(themeConfig)) {
  problems.push("_config.kratos-rebirth.yml: Twikoo 应使用锁定版本的本地资源");
}

const licenseText = await readText("LICENSE");
if (!licenseText.startsWith(
  "MIT + NO CLAUDE License (MITNC-1.0)\nSPDX-License-Identifier: LicenseRef-MITNC-1.0\n",
)) {
  problems.push("LICENSE: 必须使用 MITNC-1.0 标题和 LicenseRef-MITNC-1.0 标识");
}
if (!licenseText.includes("Copyright (c) 2026 Cyberl-ty02")) {
  problems.push("LICENSE: 缺少当前版权人信息");
}

const copyrightSection = themeConfig.split("copyright_notice:")[1]?.split("comments:")[0] ?? "";
const [inPageSection = "", appendCopySection = ""] = copyrightSection.split("append_copy:");
if (!inPageSection.includes("MITNC-1.0") || !inPageSection.includes("LicenseRef-MITNC-1.0") ||
  !inPageSection.includes(`href="${licenseUrl}"`)) {
  problems.push("_config.kratos-rebirth.yml: 页面内版权提示必须显式指向 MITNC-1.0");
}
if (!appendCopySection.includes("MITNC-1.0") || !appendCopySection.includes(licenseUrl) ||
  !appendCopySection.includes("$LINK")) {
  problems.push("_config.kratos-rebirth.yml: 复制追加提示必须显式指向 MITNC-1.0 与完整条款");
}
if (/creativecommons\.org|CC BY-SA 4\.0|CC BY-NC-SA 4\.0/iu.test(copyrightSection)) {
  problems.push("_config.kratos-rebirth.yml: 不应继续继承主题默认 CC 版权模板");
}
const footerSection = themeConfig.split("footer:")[1]?.split("# 代码高亮")[0] ?? "";
if (!footerSection.includes("MITNC-1.0") || !footerSection.includes(licenseUrl)) {
  problems.push("_config.kratos-rebirth.yml: 全站页脚缺少 MITNC-1.0 与完整条款链接");
}

const commentConfig = await readText("frontend/comments/config.ts");
if (!/DEFAULT_COMMENT_PROVIDER\s*=\s*"(?:twikoo|disabled)"/u.test(commentConfig)) {
  problems.push("frontend/comments/config.ts: DEFAULT_COMMENT_PROVIDER 缺失或不受支持");
}
if (!/DEFAULT_COMMENT_PROVIDER\s*=\s*"twikoo"/u.test(commentConfig)) {
  problems.push("frontend/comments/config.ts: 正式评论 Provider 必须为 twikoo");
}
if (!commentConfig.includes("https://cybltwicom.netlify.app/.netlify/functions/twikoo")) {
  problems.push("frontend/comments/config.ts: 缺少已部署的公开 Twikoo Netlify endpoint");
}
if (/legacy-waline|cyblwalcom\.zeabur\.app/iu.test(commentConfig)) {
  problems.push("frontend/comments/config.ts: 不应保留已退役的 Waline Provider 或 endpoint");
}

const packageJson = await readJson("package.json") as {
  license?: string;
  packageManager?: string;
  scripts?: Record<string, string>;
  engines?: { node?: string };
  devDependencies?: Record<string, string>;
};
if (packageJson.license !== "SEE LICENSE IN LICENSE") {
  problems.push("package.json: license 必须指向仓库根 LICENSE 文件");
}
if (packageJson.engines?.node !== ">=26.13.1 <27") {
  problems.push("package.json: engines.node 必须固定到 Node.js 26.13.1 系列");
}
const nodeVersion = await readText(".node-version").catch(() => "");
if (nodeVersion.trim() !== "26.13.1") {
  problems.push(".node-version: 必须固定到 26.13.1");
}
if (!/^pnpm@12\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/u.test(packageJson.packageManager ?? "")) {
  problems.push("package.json: packageManager 必须固定到 pnpm 12 版本");
}
if (packageJson.scripts?.["server:twikoo"] !== "pnpm run build:runtime --comments=twikoo && hexo server") {
  problems.push("package.json: 缺少受控的本地 Twikoo 预览命令");
}
if (packageJson.scripts?.["server:disabled"] !== "pnpm run build:runtime --comments=disabled && hexo server") {
  problems.push("package.json: 缺少仅限本地的评论紧急关闭预览命令");
}
if (packageJson.devDependencies?.["@waline/client"]) {
  problems.push("package.json: 不应保留已退役的 @waline/client 依赖");
}

for (const retiredAsset of [
  "frontend/waline.ts",
  "source/comments/waline.js",
  "source/comments/waline.css",
  "source/comments/waline-overrides.css",
]) {
  if (await fileExists(retiredAsset)) {
    problems.push(`${retiredAsset}: 已退役的 Waline 运行资源仍然存在`);
  }
}

const sensitiveFiles = [
  ...await globFiles("frontend/**/*.{ts,md,json}"),
  ...await globFiles("docs/**/*.{ts,md,json}"),
].sort((left, right) => left.localeCompare(right));
for (const path of new Set(sensitiveFiles)) {
  const contents = await readText(path);
  for (const match of contents.matchAll(/mongodb(?:\+srv)?:\/\/[^\s)`"']+/giu)) {
    if (!/(?:<[^>]+>|REDACTED|\*\*\*|…)/iu.test(match[0])) {
      problems.push(`${path}: 不得保存未经显式占位或脱敏的 MongoDB 连接字符串`);
    }
  }
  if (/MONGODB_URI\s*=\s*[^\s<][^\r\n]*/iu.test(contents)) {
    problems.push(`${path}: 不得保存 MONGODB_URI 的真实值`);
  }
}

const pnpmLock = "pnpm-lock.yaml";
if (!(await fileExists(pnpmLock))) {
  problems.push(`${pnpmLock}: 缺少 pnpm 锁文件`);
} else {
  const pnpmLockContents = await readText(pnpmLock);
  if (!/^lockfileVersion: '9\.0'$/mu.test(pnpmLockContents)) {
    problems.push(`${pnpmLock}: 必须保持 pnpm 锁文件格式版本 9.0`);
  }
}
if (await fileExists("bunfig.toml")) {
  problems.push("bunfig.toml: Node.js/pnpm 路线不应保留 Bun 仓库配置");
}
const npmrc = await readText(".npmrc");
if (!npmrc.split(/\r?\n/u).includes("registry=https://registry.npmjs.org/")) {
  problems.push(".npmrc: 缺少固定配置 registry=https://registry.npmjs.org/");
}
const pnpmWorkspace = await readText("pnpm-workspace.yaml").catch(() => "");
if (!/^ignoreScripts:\s+true\s*$/mu.test(pnpmWorkspace)) {
  problems.push("pnpm-workspace.yaml: 必须默认禁用包安装脚本");
}

for (const staleLock of ["bun.lock", "bun.lockb", "package-lock.json", "yarn.lock"]) {
  if (await fileExists(staleLock)) problems.push(`${staleLock}: 不应与 pnpm-lock.yaml 并存`);
}

if (problems.length > 0) {
  console.error(`内容检查失败（${problems.length} 项）：`);
  for (const problem of problems) console.error(`- ${problem}`);
  process.exit(1);
}

const categorySummary = [...categoryCounts].map(([name, count]) => `${name} ${count}`).join("，");
const tagSummary = [...tagCounts].map(([name, count]) => `${name} ${count}`).join("，");
console.log(
  `内容检查通过：${postCount} 篇文章；分类：${categorySummary}；` +
  `标签：${tagSummary}；捐赠开关与基础隐私规则均符合约定。`,
);
