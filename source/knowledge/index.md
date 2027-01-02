---
title: 知识索引
comments: false
toc: true
donate: false
share: true
date: 2026-12-06 11:20:00
---

这里按阅读目的整理站内的人工智能与数学笔记，不按私人课程或考核范围组织。文章可以独立查阅，也可以沿下面两条路径逐步阅读。每篇教学文章中的原创案例、交互演示与结论都只服务于该文模型，不自动推广到其他问题。

## 考试速览 / Quick Review

需要快速回忆时，按三层顺序使用：先在下面每行用 **30 秒**确认定义与公式；再进入文章末尾的速览表、适用条件和原创例题，用 **2–3 分钟**检查边界；最后按需阅读完整推导、图示和交互演示，用 **5–15 分钟**补齐理解。速览只提供回忆入口，任何结论都以其前提为准。

### 人工智能基础

| 30 秒速览入口 | 用一句话回忆 |
| --- | --- |
| [搜索四项评价指标与算法对照](/posts/ai-search-reasoning-notes/ai-search-reasoning-notes/#四项评价指标与考场对照) | 先问完备、时间、空间、最优，再把 BFS、DFS、IDS、UCS、Greedy 与 A* 放回各自条件。 |
| [局部搜索与最优化](/posts/local-search-optimization-notes/local-search-optimization-notes/#快速复习) | 爬山法只看严格改善，退火按温度接受较差移动，束搜索与遗传算法用多候选换取探索。 |
| [Minimax 与 Alpha–Beta](/posts/minimax-alpha-beta-bounds/minimax-alpha-beta-bounds/#Alpha–Beta-考场速查) | MAX 更新下界 $\alpha$、MIN 更新上界 $\beta$，遇到 $\alpha\ge\beta$ 才能停止余下兄弟。 |
| [命题逻辑与归结反证](/posts/propositional-logic-resolution/propositional-logic-resolution/#快速复习) | 先列真值表找模型与反模型；归结一次只消去一对互补文字，饱和后仍无空子句就用反模型验证不后承。 |
| [贝叶斯与朴素贝叶斯](/posts/probability-bayesian-classification/probability-bayesian-classification/#快速复习) | 先固定条件与分母，再比较先验乘似然得到的后验或未归一化分数。 |
| [决策树、熵与 Gini](/posts/decision-tree-entropy-gini/decision-tree-entropy-gini/#快速复习) | 先分清熵／Gini 的贪心划分与节点最少数；后者取决于允许的测试和叶数下界。 |
| [k 近邻与距离](/posts/knn-distance-and-generalisation/knn-distance-and-generalisation/#快速复习) | 先统一尺度再算距离、排序、选最近 $k$ 个并投票，同时说明并列规则。 |
| [感知机、MLP 与前向传播](/posts/perceptron-mlp-forward-propagation/perceptron-mlp-forward-propagation/#快速复习) | 每层先做仿射变换再做激活；非线性隐藏层才使多层网络突破线性边界。 |
| [图灵测试到智能体架构](/posts/from-turing-test-to-agent-architectures/from-turing-test-to-agent-architectures/#快速复习) | 行为测试不等于理解；显式搜索不等于所有推理，必要／充分条件与伦理责任都要先限定定义。 |

### 问句式入口

| 问题 | 对应入口 |
| --- | --- |
| 已知结果后还能把两个原因直接相乘吗？ | [贝叶斯网络与 d-separation](/posts/bayesian-networks-d-separation/bayesian-networks-d-separation/#已知结果后还能把两个原因直接相乘吗) |
| 联合概率表为什么只加出不到 1？ | [联合表的行和与边缘](/posts/bayesian-networks-d-separation/bayesian-networks-d-separation/#联合概率表为什么没有加到一) |
| 修订 X → Y 到底删哪一边？ | [弧修订方向](/posts/constraint-satisfaction-ac3-backtracking/constraint-satisfaction-ac3-backtracking/#修订弧时到底删哪一边) |
| 所有弧都一致为什么仍可能无解？ | [弧一致与三角反例](/posts/constraint-satisfaction-ac3-backtracking/constraint-satisfaction-ac3-backtracking/#所有弧都一致为什么仍可能无解) |

### 博弈论与多智能体决策

| 30 秒速览入口 | 用一句话回忆 |
| --- | --- |
| [从效用到纳什均衡](/posts/game-theory-utility-nash-equilibrium/game-theory-utility-nash-equilibrium/#快速复习) | NE 检查给定他人策略时的单边偏离，不自动保证总收益最大或帕累托有效。 |
| [策略式博弈、支配与 NE](/posts/strategic-games-nash-equilibrium/strategic-games-nash-equilibrium/#进阶专题与快速复习) | 收益对按玩家顺序读，严格支配处处严格更差，弱支配删除可能依赖顺序。 |
| [最佳回应对应关系与均衡区间](/posts/best-response-correspondence-and-equilibrium-structures/best-response-correspondence-and-equilibrium-structures/#快速复习) | 把最佳回应写成集合值对应，再同时检查纯策略、内部混合与边界均衡。 |
| [混合策略与拍卖基础](/posts/game-theory-mixed-strategies-auctions/game-theory-mixed-strategies-auctions/#进阶阅读与快速复习) | 无差异方程让混合者支持内的行动并列最优；一价付报价、二价付最高落败报价。 |
| [拍卖机制与序贯决策](/posts/auction-mechanisms-equilibrium-sequential-decisions/auction-mechanisms-equilibrium-sequential-decisions/#快速复习) | 先写获胜概率与期望支付，再把失败后的延续价值作为当前报价的机会成本。 |
| [博弈树与逆向归纳基础](/posts/game-theory-extensive-form-backward-induction/game-theory-extensive-form-backward-induction/#进阶专题与快速复习) | 完整策略必须指定路径外的行动，逆向归纳从最后一步向前比较收益。 |
| [完整策略、SPE 与多阶段决策](/posts/extensive-form-strategy-spe-and-multistage-decisions/extensive-form-strategy-spe-and-multistage-decisions/#常见误区与快速复习) | NE 可能依赖路径外的不可信威胁，SPE 要求完整策略在所有子博弈（包括整个原博弈）中都满足 NE。 |
| [Shapley 值与 Banzhaf 指数](/posts/cooperative-games-shapley-banzhaf/cooperative-games-shapley-banzhaf/#一页计算卡) | Shapley 平均排列边际贡献，Banzhaf 等权平均前驱子集；先列联盟再判关键成员。 |
| [联盟稳定性与投票权力](/posts/coalitional-stability-and-voting-power/coalitional-stability-and-voting-power/#快速复习) | Core 要求所有联盟都不能严格改善，swing 与 pivotal 计数回答不同权力口径。 |
| [谈判、公平与纳什议价](/posts/negotiation-fairness-bargaining/negotiation-fairness-bargaining/#快速复习) | Pareto 看共同改进，无羡慕看各人自己的比较，Nash 议价最大化相对破裂点的增益乘积。 |
| [连续谈判与约束优化](/posts/continuous-negotiation-pareto-constrained-optimization/continuous-negotiation-pareto-constrained-optimization/#快速复习) | 先求效用空间可行域和帕累托前沿，再在明确目标与约束下优化。 |
| [投票机制与社会选择](/posts/voting-social-choice-theory/voting-social-choice-theory/#快速复习) | Plurality 数第一名，Copeland 看两两胜负，Borda 累加名次分；先检查总分与固定破平。 |

### Pure NE、Pareto efficiency 与 SPE

| concept | object being tested | key question |
| --- | --- | --- |
| Pure NE | strategy profile | 固定其他人策略后，单个玩家能否通过偏离严格改善？ |
| Pareto efficiency | outcome allocation | 能否在不损害任何人的前提下让至少一人严格改善？ |
| SPE | extensive-form strategy profile | 完整策略在所有子博弈（包括整个原博弈）中是否都构成 NE？ |

这三张表分别检查策略稳定性、结果效率和动态一致性。一个结果可以是 NE 却不帕累托有效；也可以是 SPE 却不符合某个外部公平标准。先确定被检查的对象，再选择对应判据。

### 题型到第一反应

<div class="study-table-scroll" tabindex="0" role="region" aria-label="常见题型、第一反应与站内入口对照表">

| 题型 | 第一反应 | 站内入口 |
| --- | --- | --- |
| Strict / Weak Dominance | 固定玩家，只比较该玩家在所有对手行动下的自身收益 | [策略式博弈](/posts/strategic-games-nash-equilibrium/strategic-games-nash-equilibrium/#进阶专题与快速复习) |
| Pure NE | 固定每个对手策略，找双方最佳回应的交点并保留并列 | [策略式博弈](/posts/strategic-games-nash-equilibrium/strategic-games-nash-equilibrium/#纯策略-NE-的逐行逐列验算) |
| Pie Division · NE / PE / EF | 先换算两人实际所得，再查单方上限、总量、交换意愿 | [三张策略图](/posts/negotiation-fairness-bargaining/negotiation-fairness-bargaining/#单饼策略图) |
| Tit-for-tat | 统一到下一位报价人的效用，比较对方两次提案，再从自己的上次效用扣除让步 | [谈判速算](/posts/negotiation-fairness-bargaining/negotiation-fairness-bargaining/#快速复习) |
| Core / Shapley / Banzhaf | 先找必要成员，再区分排列、前置联盟和总摆动次数 | [联盟计数](/posts/coalitional-stability-and-voting-power/coalitional-stability-and-voting-power/#必要成员博弈的-Core) |
| Borda / Condorcet | 先剥离原票再加新票，逐对多数另算 | [选票剥离](/posts/voting-social-choice-theory/voting-social-choice-theory/#投票操纵的选票剥离法) |
| Mixed NE | 让支持集内的策略无差异，再检查支持集外的偏离与概率之和 | [最佳回应与均衡结构](/posts/best-response-correspondence-and-equilibrium-structures/best-response-correspondence-and-equilibrium-structures/#快速复习) |
| 参数化协调博弈 | 固定对手行动，比较自己选小、选大与选一致时的分段效用 | [最佳回应与均衡结构](/posts/best-response-correspondence-and-equilibrium-structures/best-response-correspondence-and-equilibrium-structures/) |
| Vickrey Auction | 先判断谁赢、赢家支付多少，再检查是否有严格有利的单方偏离 | [拍卖机制与序贯决策](/posts/auction-mechanisms-equilibrium-sequential-decisions/auction-mechanisms-equilibrium-sequential-decisions/) |
| Expected Payment | 用“成交价格乘以对应事件概率”逐项累加，失败时通常计 0 | [拍卖支付与效用](/posts/auction-mechanisms-equilibrium-sequential-decisions/auction-mechanisms-equilibrium-sequential-decisions/#给定分布，比较两种支付机制的最优报价) |
| Expected Utility | 用“估值减实际支付”的剩余逐项加权，不把 EP 与 EU 混在一起 | [拍卖支付与效用](/posts/auction-mechanisms-equilibrium-sequential-decisions/auction-mechanisms-equilibrium-sequential-decisions/#给定分布，比较两种支付机制的最优报价) |
| Sequential Auction | 写入“本轮获胜收益”与“失败后的最优延续价值”，避免重复乘概率 | [拍卖机制与序贯决策](/posts/auction-mechanisms-equilibrium-sequential-decisions/auction-mechanisms-equilibrium-sequential-decisions/#快速复习) |
| SPE | 把路径外行动写进完整策略，并在所有子博弈（包括整个原博弈）中检查 NE | [完整策略、SPE 与多阶段决策](/posts/extensive-form-strategy-spe-and-multistage-decisions/extensive-form-strategy-spe-and-multistage-decisions/) |
| Strategy Profile | 每位玩家在所有信息集上的完整行动计划，不只是实际走到的路径 | [完整策略、SPE 与多阶段决策](/posts/extensive-form-strategy-spe-and-multistage-decisions/extensive-form-strategy-spe-and-multistage-decisions/#常见误区与快速复习) |
| Compute / complete truth table | 固定 000 到 111 的行序，先拆中间列，再按联结词定义合并 | [三变量复杂公式](/posts/propositional-logic-resolution/propositional-logic-resolution/#三变量复杂公式：先拆列再合并) |
| Logical equivalence | 要检查每个赋值都同真同假，不能只看一个模型 | [命题逻辑与归结反证](/posts/propositional-logic-resolution/propositional-logic-resolution/#逻辑等价、等价变换与-CNF) |
| Semantic consequence / entailment | 列出所有 KB 模型；每个模型都满足查询才是后承 | [三规则知识库](/posts/propositional-logic-resolution/propositional-logic-resolution/#三规则知识库：先找模型，再区分后承与可满足) |
| Applying resolution | 否定查询并转成子句；每次只消去一对互补文字，直到推出空子句 | [归结规则](/posts/propositional-logic-resolution/propositional-logic-resolution/#归结：每次只消去一对互补文字) |
| Not entailed / countermodel | 检查饱和后是否仍无空子句，并给出满足 KB、使查询为假的赋值 | [非后承与反模型](/posts/propositional-logic-resolution/propositional-logic-resolution/#非后承：饱和后仍无空子句) |
| As few nodes as possible | 先确认节点计数与允许测试；用叶数下界比较候选树 | [最少节点决策树](/posts/decision-tree-entropy-gini/decision-tree-entropy-gini/#最少节点：从分类表直接构造) |
| Turing Test: support / against | 分开评价行为不可区分性、协议局限与内部理解 | [图灵测试的边界](/posts/from-turing-test-to-agent-architectures/from-turing-test-to-agent-architectures/#Turing-Test：行为证据能说明什么) |
| For and against / All / always / never | 把绝对量词拆成条件和反例，再限定结论 | [英语讨论题模板](/posts/from-turing-test-to-agent-architectures/from-turing-test-to-agent-architectures/#英语概念讨论题：四点答题模板) |
| Sufficient / Necessary | 必要看 $Q\Rightarrow P$，充分看 $P\Rightarrow Q$；一个方向不够 | [必要与充分条件](/posts/from-turing-test-to-agent-architectures/from-turing-test-to-agent-architectures/#必要条件、充分条件与反例) |
| Ethical responsibility | 区分可预见误用、潜在危害、防护、透明度与共同责任 | [开发者伦理责任](/posts/from-turing-test-to-agent-architectures/from-turing-test-to-agent-architectures/#开发者的伦理责任与可预见风险) |

</div>

## 路径 A：人工智能基础

这条路径从状态、搜索与优化开始，再转向逻辑、概率和分类方法。

### 搜索与决策

1. [从状态空间到启发式搜索](/posts/ai-search-reasoning-notes/ai-search-reasoning-notes/)：BFS、UCS、A*、可采纳性与重开节点。
2. [约束满足：MRV、前向检查与 AC-3](/posts/constraint-satisfaction-ac3-backtracking/constraint-satisfaction-ac3-backtracking/)：值域修订、弧一致传播、回溯与三角两色反例。
3. [局部搜索与最优化](/posts/local-search-optimization-notes/local-search-optimization-notes/)：爬山法、模拟退火、束搜索与遗传算法。
4. [Minimax 与 Alpha–Beta](/posts/minimax-alpha-beta-bounds/minimax-alpha-beta-bounds/)：深度、搜索顺序、剪枝窗口与返回值边界。

若先阅读博弈论，也可在掌握最佳回应后回看 Minimax，比较零和特殊结构与一般多人收益。

### 逻辑与概率

5. [命题逻辑与归结反证](/posts/propositional-logic-resolution/propositional-logic-resolution/)：完整真值表、模型与反模型、语义后承、CNF、单步归结、饱和无空子句和永真式查询。
6. [条件概率与朴素贝叶斯](/posts/probability-bayesian-classification/probability-bayesian-classification/)：条件概率、贝叶斯公式、基率效应、平滑与对数评分。
7. [贝叶斯网络与 d-separation](/posts/bayesian-networks-d-separation/bayesian-networks-d-separation/)：十六格联合表、后验、碰撞点、解释消去与参数计数。

### 机器学习基础

8. [决策树、信息熵与 Gini](/posts/decision-tree-entropy-gini/decision-tree-entropy-gini/)：不纯度、信息增益、CART、最少节点构造与测试许可边界。
9. [k 近邻与距离](/posts/knn-distance-and-generalisation/knn-distance-and-generalisation/)：距离度量、投票、LOOCV、维度与检索复杂度。
10. [感知机、MLP 与前向传播](/posts/perceptron-mlp-forward-propagation/perceptron-mlp-forward-propagation/)：线性边界、XOR、激活函数与逐层计算。
11. [从图灵测试到智能体架构](/posts/from-turing-test-to-agent-architectures/from-turing-test-to-agent-architectures/)：图灵测试、中文屋、SOAR、CYC、反应式智能体，以及“所有 AI 都是搜索”、必要条件、伦理责任和英语讨论题模板。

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
