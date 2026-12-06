export const categories = [
  "人工智能与数学",
  "Linux 与 BSD",
  "Windows",
  "开发工具",
  "网站与博客",
  "随笔与摘录",
] as const;

export const tags = [
  "人工智能基础",
  "搜索算法",
  "逻辑推理",
  "概率推断",
  "机器学习",
  "神经网络",
  "最优化",
  "博弈论",
  "多智能体系统",
  "纳什均衡",
  "机制设计",
  "序贯决策",
  "合作博弈",
  "社会选择",
  "RAG",
  "研究工程",
  "实验评估",
  "Linux",
  "Gentoo",
  "BSD",
  "Windows",
  "系统维护",
  "开发工具",
  "Python",
  "TypeScript",
  "Bun",
  "Hexo",
  "文档工程",
  "系统配置",
  "博客",
  "随笔",
] as const;

export const allowedCategories: ReadonlySet<string> = new Set(categories);
export const allowedTags: ReadonlySet<string> = new Set(tags);
export const maximumTagsPerPost = 3;

export function taxonomySlug(name: string): string {
  return name.trim().replace(/\s+/gu, "-");
}
