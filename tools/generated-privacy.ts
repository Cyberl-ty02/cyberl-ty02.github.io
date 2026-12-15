import { privacyPatterns } from "./content-contracts.ts";
import { vendoredRuntimeArtifacts } from "./runtime-artifacts.ts";

const ownTextExtension = /\.(?:html|xml|json|js|css|svg|txt)$/iu;
const thirdPartyPublicPrefixes = [
  "public/comments/twikoo/",
  "public/css/",
  "public/js/",
  "public/katex/fonts/",
  "public/share/icons/",
  "public/vendors/",
] as const;

function publicOutput(output: string): string | null {
  return output.startsWith("source/") ? `public/${output.slice("source/".length)}` : null;
}

const vendoredPublicOutputs = new Set(
  vendoredRuntimeArtifacts
    .map(({ output }) => publicOutput(output))
    .filter((value): value is string => value !== null),
);

export function isOwnGeneratedPublicText(filePath: string): boolean {
  const normalized = filePath.replaceAll("\\", "/");
  if (!normalized.startsWith("public/") || !ownTextExtension.test(normalized)) {
    return false;
  }
  if (vendoredPublicOutputs.has(normalized)) return false;
  return !thirdPartyPublicPrefixes.some((prefix) => normalized.startsWith(prefix));
}

export function scanGeneratedPublicText(filePath: string, contents: string): string[] {
  const problems: string[] = [];
  for (const [pattern, description] of privacyPatterns) {
    if (pattern.test(contents)) {
      problems.push(`${filePath}: 生成结果包含${description}`);
    }
  }
  if (/mongodb(?:\+srv)?:\/\//iu.test(contents)) {
    problems.push(`${filePath}: 生成结果包含 MongoDB 连接字符串`);
  }
  if (
    /cyblwalcom\.zeabur\.app|(?:src|href)=["'][^"']*\/comments\/waline(?:-overrides)?\.(?:css|js)/iu
      .test(contents)
  ) {
    problems.push(`${filePath}: 生成结果包含已退役的 Waline endpoint 或可加载资源引用`);
  }
  return problems;
}
