import { parsePostMetadata } from "./content-contracts.ts";
import {
  allowedCategories,
  allowedTags,
  maximumTagsPerPost,
} from "./taxonomy.ts";

const privacyPatterns: ReadonlyArray<[RegExp, string]> = [
  [/回国|回到国内|出国后|旅居|现居(?:住)?(?:于|在)/u, "可能泄露居住或行程信息的措辞"],
  [/-----BEGIN (?:RSA |OPENSSH |EC )?PRIVATE KEY-----/u, "私钥内容"],
  [/(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})/u, "GitHub 凭据"],
  [/(?:sk-[A-Za-z0-9]{20,})/u, "疑似 API 密钥"],
  [/(?:\/home\/lty\/|C:\\Users\\lty\\)/u, "本机用户目录"],
  [/\bkl\b/u, "旧配置中的本机用户名"],
  [/\blty[A-Za-z0-9_.-]*\b/iu, "本机账户前缀或个性化设备名称"],
  [/(?:GeForce\s+RTX\s+\d{4}[^\n]*GPU)/iu, "过于具体的显卡型号"],
];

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
  if (!metadata.hasDate) problems.push(`${path}: 缺少 date`);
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
if (!/^donate:\r?\n\s+enable:\s+false\s*$/mu.test(themeConfig)) {
  problems.push("_config.kratos-rebirth.yml: donate.enable 必须保持为 false");
}
if (/https:\/\/(?:unpkg|cdn\.jsdelivr)\.com\/twikoo/iu.test(themeConfig)) {
  problems.push("_config.kratos-rebirth.yml: Twikoo 应使用锁定版本的本地资源");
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
  scripts?: Record<string, string>;
  devDependencies?: Record<string, string>;
};
if (packageJson.scripts?.["server:twikoo"] !== "bun run build:runtime --comments=twikoo && bunx hexo server") {
  problems.push("package.json: 缺少受控的本地 Twikoo 预览命令");
}
if (packageJson.scripts?.["server:disabled"] !== "bun run build:runtime --comments=disabled && bunx hexo server") {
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

for (const staleLock of ["package-lock.json", "pnpm-lock.yaml", "yarn.lock"]) {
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
