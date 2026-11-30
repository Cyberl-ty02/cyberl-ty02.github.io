---
title: 你好，世界！
date: 2025-01-07 11:32:57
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

博客目前使用 [Hexo](https://hexo.io/) 生成静态页面，主题为 [Kratos : Rebirth](https://github.com/Candinya/Kratos-Rebirth)，部署在 GitHub Pages 上。仓库以 [Bun](https://bun.sh/) 和 TypeScript 负责站内自有构建与检查，Hexo 和主题继续沿用上游接口。数学内容由 KaTeX 渲染；教学图使用本地 SVG，部分专题还提供可选交互面板，并在 JavaScript 不可用时保留静态说明。完整工程过程见[个人博客工程现代化与可复现构建实践](/posts/hexo-bun-typescript-phase7-modernization/hexo-bun-typescript-phase7-modernization/)。

评论系统目前使用 [Twikoo](https://twikoo.js.org/)，前端客户端版本在博客仓库中锁定，后端由独立的 Netlify Functions 仓库维护。本站早期使用 Gitalk，后来迁到 Waline；原 Waline 服务退役后，又将经原始资料核验的历史评论重建到 Twikoo。完整过程见[从 Gitalk、Waline 到 Twikoo：Hexo 博客评论迁移与数据修复实践](/posts/gitalk-waline-twikoo-migration/gitalk-waline-twikoo-migration/)。

个人环境配置由公开的 [dotfiles](https://github.com/Cyberl-ty02/dotfiles) 仓库管理。仓库说明将 Gentoo PC 当前默认方案记录为 musl／LLVM／OpenRC，并把 WSL、Windows 等配置按平台边界分别维护：PC、WSL、Windows 与 root 共用 Doom 私人配置，Windows 使用 Scoop Emacs，VSCodium 的可迁移设置和扩展清单由 Git 管理，而不是依赖第三方 Settings Sync。这里是仓库中记录的配置方案，并不表示每个可选环境都已在当前机器安装。

总之，欢迎来到这里。这个博客大概会继续保持“边用边修、边写边迁”的状态，像一间慢慢添置家具的小屋。
