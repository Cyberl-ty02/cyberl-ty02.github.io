import { parseFrontMatter, splitFrontMatter } from "../plugins/hexo-front-matter.ts";

import { inspectDateField, type DateFieldMetadata } from "../plugins/date-metadata.ts";

export interface PostMetadata {
  readonly category: string | undefined;
  readonly date: DateFieldMetadata;
  readonly donate: unknown;
  readonly tags: readonly string[] | undefined;
  readonly title: string | undefined;
  readonly updated: DateFieldMetadata;
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value : undefined;
}

function stringList(value: unknown): readonly string[] | undefined {
  return Array.isArray(value) && value.every((item): item is string => typeof item === "string")
    ? value
    : undefined;
}

/**
 * Parse the same YAML front matter that Hexo consumes, then narrow the
 * dependency's dynamic result before content validation uses it.
 */
export function parsePostMetadata(source: string): PostMetadata {
  const split = splitFrontMatter(source);
  if (
    split.data === undefined ||
    split.prefixSeparator !== true ||
    split.separator !== "---"
  ) {
    throw new Error("缺少以 --- 包围的 YAML front matter");
  }

  // hexo-front-matter exposes `any`; contain it at this adapter boundary.
  const parsed: unknown = parseFrontMatter(source);
  if (!isRecord(parsed)) {
    throw new Error("YAML front matter 没有解析为对象");
  }

  return {
    category: nonEmptyString(parsed.categories),
    date: inspectDateField(parsed, "date"),
    donate: parsed.donate,
    tags: stringList(parsed.tags),
    title: nonEmptyString(parsed.title),
    updated: inspectDateField(parsed, "updated"),
  };
}

export const privacyPatterns: ReadonlyArray<[RegExp, string]> = [
  [/回国|回到国内|出国后|旅居|现居(?:住)?(?:于|在)/u, "可能泄露居住或行程信息的措辞"],
  [/-----BEGIN (?:RSA |OPENSSH |EC )?PRIVATE KEY-----/u, "私钥内容"],
  [/(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})/u, "GitHub 凭据"],
  [/(?:sk-[A-Za-z0-9]{20,})/u, "疑似 API 密钥"],
  [/(?:\/home\/lty\/|C:\\Users\\lty\\)/u, "本机用户目录"],
  [/\bkl\b/u, "旧配置中的本机用户名"],
  [/\blty[A-Za-z0-9_.-]*\b/iu, "本机账户前缀或个性化设备名称"],
  [/(?:GeForce\s+RTX\s+\d{4}[^\n]*GPU)/iu, "过于具体的显卡型号"],
];
