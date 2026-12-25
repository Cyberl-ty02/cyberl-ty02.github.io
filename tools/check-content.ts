import { parsePostMetadata, privacyPatterns } from "./content-contracts.ts";
import {
  allowedCategories,
  allowedTags,
  maximumTagsPerPost,
} from "./taxonomy.ts";

const problems: string[] = [];
const postGlob = new Bun.Glob("source/_posts/**/*.md");
const usedTags = new Set<string>();
const categoryCounts = new Map<string, number>();
const tagCounts = new Map<string, number>();
let postCount = 0;

for await (const path of postGlob.scan({ cwd: process.cwd(), onlyFiles: true })) {
  postCount += 1;
  const contents = await Bun.file(path).text();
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

const themeConfig = await Bun.file("_config.kratos-rebirth.yml").text();
const licenseUrl = "https://github.com/Cyberl-ty02/cyberl-ty02.github.io/blob/main/LICENSE";
if (!/^donate:\r?\n\s+enable:\s+false\s*$/mu.test(themeConfig)) {
  problems.push("_config.kratos-rebirth.yml: donate.enable 必须保持为 false");
}
if (/https:\/\/(?:unpkg|cdn\.jsdelivr)\.com\/twikoo/iu.test(themeConfig)) {
  problems.push("_config.kratos-rebirth.yml: Twikoo 应使用锁定版本的本地资源");
}

const licenseText = await Bun.file("LICENSE").text();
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

const commentConfig = await Bun.file("frontend/comments/config.ts").text();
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

const packageJson = await Bun.file("package.json").json() as {
  license?: string;
  packageManager?: string;
  scripts?: Record<string, string>;
  devDependencies?: Record<string, string>;
};
if (packageJson.license !== "SEE LICENSE IN LICENSE") {
  problems.push("package.json: license 必须指向仓库根 LICENSE 文件");
}
if (!/^bun@\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/u.test(packageJson.packageManager ?? "")) {
  problems.push("package.json: packageManager 必须固定到 Bun 版本");
}
if (packageJson.scripts?.["server:twikoo"] !== "bun run build:runtime --comments=twikoo && bun x hexo server") {
  problems.push("package.json: 缺少受控的本地 Twikoo 预览命令");
}
if (packageJson.scripts?.["server:disabled"] !== "bun run build:runtime --comments=disabled && bun x hexo server") {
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
  if (await Bun.file(retiredAsset).exists()) {
    problems.push(`${retiredAsset}: 已退役的 Waline 运行资源仍然存在`);
  }
}

const sensitiveGlob = new Bun.Glob("{frontend,docs}/**/*.{ts,md,json}");
for await (const path of sensitiveGlob.scan({ cwd: process.cwd(), onlyFiles: true })) {
  const contents = await Bun.file(path).text();
  for (const match of contents.matchAll(/mongodb(?:\+srv)?:\/\/[^\s)`"']+/giu)) {
    if (!/(?:<[^>]+>|REDACTED|\*\*\*|…)/iu.test(match[0])) {
      problems.push(`${path}: 不得保存未经显式占位或脱敏的 MongoDB 连接字符串`);
    }
  }
  if (/MONGODB_URI\s*=\s*[^\s<][^\r\n]*/iu.test(contents)) {
    problems.push(`${path}: 不得保存 MONGODB_URI 的真实值`);
  }
}

const bunLock = "bun.lock";
if (!(await Bun.file(bunLock).exists())) {
  problems.push(`${bunLock}: 缺少 Bun 文本锁文件`);
} else {
  const bunLockContents = await Bun.file(bunLock).text();
  if (!bunLockContents.trimStart().startsWith("{") || !/"lockfileVersion"\s*:\s*\d+/u.test(bunLockContents)) {
    problems.push(`${bunLock}: 必须保持 Bun 文本锁文件格式`);
  }
}
if (!(await Bun.file("bunfig.toml").exists())) {
  problems.push("bunfig.toml: 缺少 Bun 仓库配置");
}

for (const staleLock of ["bun.lockb", "package-lock.json", "pnpm-lock.yaml", "yarn.lock"]) {
  if (await Bun.file(staleLock).exists()) problems.push(`${staleLock}: 不应与 bun.lock 并存`);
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
