---
title: 你好，世界！
date: 2025-01-07 11:32:57
updated: 2027-01-02 00:00:00
donate: false
categories: 随笔与摘录
tags:
- 随笔
sticky: 1
#cover:
comments: true
toc: true
---
这是本博客迁移到新站点后的第一篇文章，也算是给这个小屋挂上的一块门牌。

这里记录折腾过程、系统与开发环境，也会整理 AI、机器学习和博弈论的学习笔记。文章并不追求固定格式：有些是完整的推导，有些是排错后留下的线索，还有些只是方便以后回看的资料摘录。目前比较集中的内容有：

- 从搜索、概率分类、决策树、k 近邻到神经网络的 AI 基础笔记，例如[从状态空间到启发式搜索](/posts/ai-search-reasoning-notes/ai-search-reasoning-notes/)和[从条件概率到朴素贝叶斯分类](/posts/probability-bayesian-classification/probability-bayesian-classification/)。
- 博弈论、拍卖与序贯决策，例如[最佳回应与纳什均衡](/posts/strategic-games-nash-equilibrium/strategic-games-nash-equilibrium/)和[从拍卖机制到序贯决策](/posts/auction-mechanisms-equilibrium-sequential-decisions/auction-mechanisms-equilibrium-sequential-decisions/)。
- Gentoo、Windows、WSL、编辑器和开发工具链的实际配置与迁移记录。
- Hexo 静态博客的构建、评论系统和长期维护经验。

博客目前使用 [Hexo](https://hexo.io/) 生成静态页面，主题为 [Kratos : Rebirth](https://github.com/Candinya/Kratos-Rebirth)，部署在 GitHub Pages 上。仓库以 Node.js 和 [pnpm](https://pnpm.io/) 管理依赖、运行 TypeScript 工具并执行检查，Rolldown 与 Lightning CSS 负责浏览器资源、独立 CSS 与 Hexo 兼容包的构建，Hexo 和主题继续沿用上游接口。数学内容由 KaTeX 渲染；教学图使用本地 SVG，部分专题还提供可选交互面板，并在 JavaScript 不可用时保留静态说明。完整工程过程见[个人博客工程现代化与可复现构建实践](/posts/hexo-bun-typescript-phase7-modernization/hexo-bun-typescript-phase7-modernization/)。

评论系统目前使用 [Twikoo](https://twikoo.js.org/)，前端客户端版本在博客仓库中锁定，后端由独立的 Netlify Functions 仓库维护。本站早期使用 Gitalk，后来迁到 Waline；原 Waline 服务退役后，又将经原始资料核验的历史评论重建到 Twikoo。完整过程见[从 Gitalk、Waline 到 Twikoo：Hexo 博客评论迁移与数据修复实践](/posts/gitalk-waline-twikoo-migration/gitalk-waline-twikoo-migration/)。

个人环境配置由公开的 [dotfiles](https://github.com/Cyberl-ty02/dotfiles) 仓库管理。仓库说明将 Gentoo PC 当前默认方案记录为 musl／LLVM／OpenRC，并把 WSL、Windows 等配置按平台边界分别维护：PC、WSL、Windows 与 root 共用 Doom 私人配置，PC 与 Windows 使用 Neomacs，VSCodium 的可迁移设置和扩展清单由 Git 管理，而不是依赖第三方 Settings Sync。这里是仓库中记录的配置方案，并不表示每个可选环境都已在当前机器安装。

总之，欢迎来到这里。这个博客大概会继续保持“边用边修、边写边迁”的状态，像一间慢慢添置家具的小屋。

## 2026 年 12 月内容结构更新

上面的开篇保留最初建站时的语气。随着笔记增多，站内内容现在更明确地分为工程记录、人工智能基础和博弈论与多智能体决策三类。Cyberl Blog 是一个持续维护的个人技术与知识笔记站点，记录 AI、数学、系统工程、开发工具、文档工程与开源实践中的学习和研究探索；它不是官方课程资料站，也不是权威学术出版物。

教学文章优先写清变量、公式适用条件、原创案例和证据边界。重要计算尽量保留中间步骤，并配以本地 SVG 图或可选的轻量交互演示。你可以从[知识索引](/knowledge/)进入两条独立阅读路径：

- **人工智能基础**：搜索与最优化、逻辑、概率、分类和神经网络。
- **博弈论与多智能体决策**：效用、最佳回应、混合策略、机制设计、序贯决策、合作博弈、谈判与社会选择。

这些路径是阅读顺序建议，不对应任何私人课程编号或考试范围。页面之间的推荐链接用于保持知识连续性，各篇仍可独立查阅。

截至 2026 年 12 月 20 日的快照中，博客曾锁定 Bun 1.4.5，并使用 `bunfig.toml` 与 `bun.lock`；该配置保留在 Git 历史中。2026 年 12 月 26 日起，仓库已迁移到 Node.js 26.15.1、pnpm 12.30.1、TypeScript 7.1.2 与 KaTeX 0.19.1，唯一 npm 生态锁文件改为 `pnpm-lock.yaml`，继续通过冻结安装与禁用安装脚本保持可复现。评论客户端与独立的 [twikoo-netlify](https://github.com/Cyberl-ty02/twikoo-netlify) 后端均升级到 Twikoo 2.0.20，继续使用原生 Cloudflare Turnstile，运维边界见 [TURNSTILE.md](https://github.com/Cyberl-ty02/twikoo-netlify/blob/main/TURNSTILE.md)。2027 年 1 月 1 日，正式类型检查器迁移到保持相同 TypeScript 7.1.2 语言语义的 TSRS 7.1.2，构建器从 esbuild 0.28.2 迁移到 Rolldown 1.6.0 与 Lightning CSS 1.33.0；当前锁定的 KaTeX 与 Twikoo 版本分别为 0.19.4 与 2.0.23。后续版本和配置以 `package.json`、`pnpm-lock.yaml` 与 `tools/runtime-artifacts.ts` 为准；相关设计与取舍见[从依赖审计到受控发布](/posts/hexo-dependency-security-and-controlled-release/hexo-dependency-security-and-controlled-release/)。
