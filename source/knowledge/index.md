---
title: 知识索引
comments: false
toc: true
donate: false
share: true
date: 2026-12-06 11:20:00
---

这里按阅读目的整理站内的人工智能与数学笔记，不按私人课程或考核范围组织。文章可以独立查阅，也可以沿下面两条路径逐步阅读。每篇教学文章中的原创案例、交互演示与结论都只服务于该文模型，不自动推广到其他问题。

## 路径 A：人工智能基础

这条路径从状态、搜索与优化开始，再转向逻辑、概率和分类方法。

### 搜索与决策

1. [从状态空间到启发式搜索](/posts/ai-search-reasoning-notes/ai-search-reasoning-notes/)：BFS、UCS、A*、可采纳性与重开节点。
2. [局部搜索与最优化](/posts/local-search-optimization-notes/local-search-optimization-notes/)：爬山法、模拟退火、束搜索与遗传算法。
3. [Minimax 与 Alpha–Beta](/posts/minimax-alpha-beta-bounds/minimax-alpha-beta-bounds/)：深度、搜索顺序、剪枝窗口与返回值边界。

若先阅读博弈论，也可在掌握最佳回应后回看 Minimax，比较零和特殊结构与一般多人收益。

### 逻辑与概率

4. [命题逻辑与归结反证](/posts/propositional-logic-resolution/propositional-logic-resolution/)：命题、联结词、真值表、等价变换、CNF、模型、语义后承和归结反证。
5. [条件概率与朴素贝叶斯](/posts/probability-bayesian-classification/probability-bayesian-classification/)：条件概率、贝叶斯公式、基率效应、平滑与对数评分。

### 机器学习基础

6. [决策树、信息熵与 Gini](/posts/decision-tree-entropy-gini/decision-tree-entropy-gini/)：不纯度、信息增益、CART 与泛化边界。
7. [k 近邻与距离](/posts/knn-distance-and-generalisation/knn-distance-and-generalisation/)：距离度量、投票、LOOCV、维度与检索复杂度。
8. [感知机、MLP 与前向传播](/posts/perceptron-mlp-forward-propagation/perceptron-mlp-forward-propagation/)：线性边界、XOR、激活函数与逐层计算。

## 路径 B：博弈论与多智能体决策

这条路径先建立效用、策略和最佳回应，再进入随机化、机制设计与序贯信息结构。

### 静态博弈

1. [从效用到纳什均衡](/posts/game-theory-utility-nash-equilibrium/game-theory-utility-nash-equilibrium/)：偏好、收益矩阵、最佳回应和单边偏离。
2. [策略式博弈、支配与 NE](/posts/strategic-games-nash-equilibrium/strategic-games-nash-equilibrium/)：严格与弱支配速查、并列最佳回应、逐行逐列验算、纯策略和混合策略。
3. [最佳回应对应关系与均衡区间](/posts/best-response-correspondence-and-equilibrium-structures/best-response-correspondence-and-equilibrium-structures/)：集合值对应、参数化协调博弈、连续边界均衡、多玩家降维与候选验证。

### 随机化与机制

4. [混合策略与拍卖基础](/posts/game-theory-mixed-strategies-auctions/game-theory-mixed-strategies-auctions/)：support、无差异条件和两类拍卖支付规则。
5. [拍卖机制与序贯决策](/posts/auction-mechanisms-equilibrium-sequential-decisions/auction-mechanisms-equilibrium-sequential-decisions/)：期望支付与效用分解、一价与二价最优报价、NE 分类和两轮延续价值。

### 动态博弈

6. [博弈树与逆向归纳基础](/posts/game-theory-extensive-form-backward-induction/game-theory-extensive-form-backward-induction/)：完整条件策略、子博弈、SPE 与并列分支。
7. [完整策略、可信威胁与多阶段决策](/posts/extensive-form-strategy-spe-and-multistage-decisions/extensive-form-strategy-spe-and-multistage-decisions/)：NE 与 SPE 的差距、不可信威胁和 Continue / Stop 递推。

### 合作与社会选择

8. [Shapley 值与 Banzhaf 指数](/posts/cooperative-games-shapley-banzhaf/cooperative-games-shapley-banzhaf/)：联盟价值、边际贡献与不同归一化口径。
9. [联盟稳定性与投票权力](/posts/coalitional-stability-and-voting-power/coalitional-stability-and-voting-power/)：Core、阻挡联盟与按权重和人数计数。
10. [谈判、公平与纳什议价](/posts/negotiation-fairness-bargaining/negotiation-fairness-bargaining/)：效率、福利、无羡慕和议价目标。
11. [连续谈判与约束优化](/posts/continuous-negotiation-pareto-constrained-optimization/continuous-negotiation-pareto-constrained-optimization/)：效用空间、分段帕累托前沿、目标效用与连续福利最优解。
12. [投票机制与社会选择](/posts/voting-social-choice-theory/voting-social-choice-theory/)：Plurality、Copeland、Borda 速算、策略操纵、弱帕累托、IIA 与不可能定理。

## 检索入口

只记得一个术语时，可以用[站内搜索](/search/)查找 `NE`、`BFS` 或 `α–β`。想了解这些写法如何匹配文章，参见[用 TypeScript 改进 Hexo 站内搜索](/posts/hexo-typescript-local-search/hexo-typescript-local-search/)。

- [人工智能与数学分类](/categories/人工智能与数学/)
- [博弈论标签](/tags/博弈论/)
- [机器学习标签](/tags/机器学习/)
- [序贯决策标签](/tags/序贯决策/)

## 阅读与维护说明

想知道一条议价公式怎样从 Markdown 变成网页，以及怎样检查读者看不见的数学结构，可以读[受 ArkTS 启发的严格 TypeScript：从类型约束到 Web 安全纵深防御](/posts/arkts-inspired-typescript-hardening/arkts-inspired-typescript-hardening/)。

这里的顺序是知识依赖建议，不代表任何学校、课程或考试范围的官方顺序。文章会继续根据新的理解补充例题、修复措辞和更新引用；新增内容遵循[博客维护规则](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/blob/main/AGENTS.md)中的教学、数学验证和隐私边界。
