---
title: 联盟如何分配价值：Shapley 值与 Banzhaf 指数
comments: true
toc: true
donate: false
share: true
date: 2026-11-17 23:04:00
categories: 人工智能与数学
tags:
- 博弈论
- 合作博弈

---

多个参与者共同完成一项工作时，按人数平分、按单独产出分配、按加入联盟带来的增量分配，会得到不同结果。投票系统里也类似：名义权重较大，不代表决定结果的能力与权重成正比。

本文构造一个三人价值博弈和一个四人加权投票博弈，从边际贡献计算 Shapley 值与 Banzhaf 指标。重点是先说清平均的对象和分母，而不是把所有指标都归一化成总和 1。

<!-- more -->

## 特征函数描述联盟能够创造什么

可转移效用合作博弈（transferable-utility game，TU game）由有限玩家集合（player set）$N$ 和特征函数（characteristic function）$v$ 定义：

$$
G=(N,v),\qquad v:2^N\to\mathbb R,\qquad v(\varnothing)=0.
$$

联盟（coalition）是子集 $S\subseteq N$，$v(S)$ 表示该联盟可创造的总价值。大联盟（grand coalition）是 $N$ 本身。幂集（power set）$2^N$ 收录全部可能的联盟，每位玩家有加入或不加入两种选择，因此 $|2^N|=2^{|N|}$。

联盟结构（coalition structure）$CS=\{S_1,\ldots,S_k\}$ 是 $N$ 的一种划分。各块非空、两两不交，并且并集为 $N$：

$$
S_j\ne\varnothing,\qquad S_i\cap S_j=\varnothing\ (i\ne j),\qquad
\bigcup_{j=1}^k S_j=N.
$$

例如对 $N=\{A,B,C\}$，$\{A,B\}$ 是一个联盟，$2^N$ 收录包括空集在内的八个候选联盟，而 $CS=\{\{A,B\},\{C\}\}$ 表示实际形成的两个联盟。不同划分可以使用同一个特征函数 $v$。

收益分配向量（payoff vector）$x=(x_i)_{i\in N}$ 给出每位玩家获得的价值。若各联盟把自身价值全部分给成员，一个可行结果（outcome）$(CS,x)$ 需要对每个块满足 $\sum_{i\in S_j}x_i=v(S_j)$。大联盟结构只有一个块，此时条件简化为 $\sum_{i\in N}x_i=v(N)$。例如下表的 $AB$ 与 $C$ 分别形成联盟时，两块各自分配 10 和 0。形成大联盟时，所有玩家共同分配 18。

TU 假设价值可以在成员间分配；它不是说成员一定愿意接受任何分法，也不自动保证大联盟形成。玩家 $i$ 加入一个不含自己的联盟时，边际贡献（marginal contribution）为：

$$
\Delta_i(S)=v(S\cup\{i\})-v(S),\qquad i\notin S.
$$

构造三个提供互补能力的参与者 $A,B,C$，联盟价值如下。它们是示意价值单位，不是来自真实项目的数据：

| 联盟 | $\varnothing$ | $A$ | $B$ | $C$ |
| --- | --- | --- | --- | --- |
| 价值 | 0 | 3 | 1 | 0 |

<div class="study-table-scroll" tabindex="0" role="region" aria-label="双人联盟与大联盟的价值">

| 联盟 | $AB$ | $AC$ | $BC$ | $ABC$ |
| --- | --- | --- | --- | --- |
| 价值 | 10 | 8 | 5 | 18 |

</div>

单独价值不是全部贡献。虽然 $v(C)=0$，$C$ 加入 $AB$ 时仍增加 8，不能据此把它称为没有贡献的玩家。

## Shapley 值：平均所有加入顺序

设 $n=|N|$。Shapley 值把所有 $n!$ 个玩家排列视为等可能，每个人获得自己加入时的边际贡献，再取平均。等价公式为：

$$
\begin{aligned}
\phi_i(v)&=\sum_{S\subseteq N\setminus\{i\}}a_S\Delta_i(S),\\
a_S&=\frac{|S|!(n-|S|-1)!}{n!}.
\end{aligned}
$$

系数的来源很具体：如果 $S$ 恰好是 $i$ 的前驱集合，$S$ 内可排列 $|S|!$ 种，后面的玩家可排列 $(n-|S|-1)!$ 种。这里等概率的是**排列**，不是所有前驱子集。定义与排列解释可对照[合作博弈公开资料](https://ocw.mit.edu/courses/14-16-strategy-and-information-spring-2016/resources/mit14_16s16_cooperative/)。

对本例列出全部排列。链上的数值依次是空联盟及每次加入后的联盟价值。相邻值相减得到该次加入的贡献，再填入对应玩家的固定列：

<div class="study-table-scroll" tabindex="0" role="region" aria-label="按加入顺序计算 Shapley 边际贡献">

| 加入顺序 | 联盟价值链 | $A$ 的贡献 | $B$ 的贡献 | $C$ 的贡献 |
| --- | --- | --- | --- | --- |
| $ABC$ | $0\to3\to10\to18$ | 3 | 7 | 8 |
| $ACB$ | $0\to3\to8\to18$ | 3 | 10 | 5 |
| $BAC$ | $0\to1\to10\to18$ | 9 | 1 | 8 |
| $BCA$ | $0\to1\to5\to18$ | 13 | 1 | 4 |
| $CAB$ | $0\to0\to8\to18$ | 8 | 10 | 0 |
| $CBA$ | $0\to0\to5\to18$ | 13 | 5 | 0 |

</div>

例如在 $BCA$ 中，$C$ 加入前是 $B$，加入后是 $BC$，贡献为 $5-1=4$，填入 $C$ 列。

因此：

$$
\begin{aligned}
\phi_A&=\frac{49}{6},\\
\phi_B&=\frac{17}{3},\\
\phi_C&=\frac{25}{6},\\
\phi_A+\phi_B+\phi_C&=18.
\end{aligned}
$$

对任一排列 $\pi$，记 $S_k$ 为前 $k$ 名玩家组成的联盟，$S_0=\varnothing$。每个排列的贡献之和都沿着联盟形成过程望远镜相消：

$$
\sum_{k=1}^{n}\bigl[v(S_k)-v(S_{k-1})\bigr]
=v(N)-v(\varnothing)=18.
$$

平均后仍然是 18，也可直接验算 $(49+34+25)/6=18$。这就是效率性（efficiency）的检查。

![六个排列的边际贡献始终按 A、B、C 对齐；每列取排列平均，得到总和为 18 的 Shapley 值](/figures/shapley-permutation-marginal-contribution.svg)

## 四个性质，以及 dummy 的术语边界

在本文采用的约定下，Shapley 值满足：

- **Efficiency**：全部分配之和等于 $v(N)$。
- **Symmetry**：若两人在每个不含他们的联盟上的增量相同，则分配相同。
- **Dummy**：若玩家 $i$ 对任意联盟的边际贡献恒等于 $v(\{i\})$，则分配为该单独价值。
- **Additivity**：对同一玩家集合上的两个价值函数，分别计算再相加，与对价值函数之和直接计算的结果一致。

加法性可以写成

$$
\phi(v+w)=\phi(v)+\phi(w).
$$

Null player 是边际贡献处处为 0 的玩家，是上述 dummy 且单独价值为 0 的特例。有些资料把 dummy 一词直接用于 null player，阅读时必须看定义，不能只对照名称。

例如，在本例额外加入一个玩家 $d$，令其对所有联盟都固定增加 2，则 $d$ 是 dummy，Shapley 值为 2，但不是 null player。原玩家的边际贡献不因 $d$ 是否在场而改变，其 Shapley 值也不变。

这些公理提供一种分配依据，各种现实公平标准仍需独立考察。若要判断某个联盟能否通过另行合作让成员都获得更高收益，还需要检查稳定性。[联盟稳定性与投票权力](/posts/coalitional-stability-and-voting-power/coalitional-stability-and-voting-power/) 用同一组数据计算核心（Core），并检验本例的 Shapley 分配。

## Banzhaf value：平均子集，而不是排列

一般 TU 博弈的概率型 Banzhaf value 可定义为：

$$
\beta_i(v)=\frac1{2^{n-1}}
\sum_{S\subseteq N\setminus\{i\}}\Delta_i(S).
$$

这里等权的是其他玩家的全部子集。与 Shapley 不同，大小不同的联盟不会因其可对应的排列数而得到不同权重。

先展开 $A$ 的全部四个候选子集。即使没有其他玩家先加入，空集也要计入平均：

<div class="study-table-scroll" tabindex="0" role="region" aria-label="玩家 A 的四项 Banzhaf 边际贡献">

| 前驱联盟 $S$ | 加入后 | $v(S)$ | 加入后价值 | $\Delta_A(S)$ |
| --- | --- | --- | --- | --- |
| $\varnothing$ | $A$ | 0 | 3 | 3 |
| $B$ | $AB$ | 1 | 10 | 9 |
| $C$ | $AC$ | 0 | 8 | 8 |
| $BC$ | $ABC$ | 5 | 18 | 13 |

</div>

对 $B$、$C$ 进行相同的子集枚举。这张共用边际贡献表同时可以计算 Shapley 与 Banzhaf。对于三人博弈，按空集、两个单人子集、双人子集的顺序，Shapley 阶乘权重为 $(2,1,1,2)/6$，Banzhaf 等权为 $(1,1,1,1)/4$。

<div class="study-table-scroll" tabindex="0" role="region" aria-label="三位玩家共用的 Shapley 与 Banzhaf 子集贡献表">

| 玩家 | 前驱子集（按顺序） | 对应边际贡献 | Shapley 加权分子 | Banzhaf 分子 |
| --- | --- | --- | ---: | ---: |
| $A$ | $\varnothing$、$B$、$C$、$BC$ | $3$、$9$、$8$、$13$ | 49 | 33 |
| $B$ | $\varnothing$、$A$、$C$、$AC$ | $1$、$7$、$5$、$10$ | 34 | 23 |
| $C$ | $\varnothing$、$A$、$B$、$AB$ | $0$、$5$、$4$、$8$ | 25 | 17 |

</div>

例如，$B$ 加入 $AC$ 的贡献如下：

$$
v(ABC)-v(AC)=18-8=10.
$$

同一行分别算两个分子：

$$
\begin{aligned}
2\cdot1+7+5+2\cdot10&=34,\\
1+7+5+10&=23.
\end{aligned}
$$

Shapley 分子除以 6 得 $17/3$，与排列法一致；Banzhaf 分子除以 4。对各行作相同运算：

$$
\begin{aligned}
\beta_A&=\frac{33}{4},\\
\beta_B&=\frac{23}{4},\\
\beta_C&=\frac{17}{4},\\
\sum_i\beta_i&=\frac{73}{4}\ne18.
\end{aligned}
$$

因此这一 Banzhaf value 不满足一般的效率性。不能为了让它看起来像分配份额，就悄悄改成总和 1 或总和 $v(N)$；那是在引入另一个变换。一般 TU 博弈还可能有负贡献或零总和，归一化更不能不加条件地进行。

## 简单投票博弈的两种分母

标准单调简单博弈（simple game）要求 $v:2^N\to\{0,1\}$，其中 0 表示失败，1 表示获胜。其边界和单调性条件为：

$$
v(\varnothing)=0,\qquad v(N)=1,\qquad S\subseteq T\Rightarrow v(S)\le v(T).
$$

一般 TU 博弈允许联盟价值取实数。加权多数博弈（weighted majority game）按 $\sum_{i\in S}w_i\ge q$ 判定获胜。当权重 $w_i\ge0$ 且门槛（quota）满足 $0<q\le\sum_iw_i$ 时，该规则定义了一个单调简单博弈。

玩家加入使失败联盟变为获胜联盟时，记作一次 swing。设对玩家 $i$ 而言，这样的其他玩家子集共有 $\eta_i$ 个。

在单调简单博弈中，边际贡献只能为 0 或 1，所以一般 TU 博弈的 Banzhaf value 在这里恰好化为 swing 次数除以子集总数。一般价值博弈仍须累加实际的边际价值，包括可能的负值。

常见的两种 Banzhaf 指标是：

$$
\begin{aligned}
\beta_i^{\mathrm{abs}}&=\frac{\eta_i}{2^{n-1}},\\
\beta_i^{\mathrm{norm}}&=\frac{\eta_i}{\sum_j\eta_j}.
\end{aligned}
$$

第一种对应“其他人各自以 $1/2$ 概率加入联盟”的模型，因而所有其他人子集等可能；它不要求各玩家指标总和为 1。第二种是相对于总 swing 次数的份额，才归一化为总和 1。这种机会模型也不等于真实投票行为的统计预测。两种分母的明确区分可参见[投票权力研究](https://www.lse.ac.uk/cpnss/assets/documents/voting-power-and-procedures/publications/2002/leech7.pdf)。

## 原创加权投票案例

用 $[8;5,3,2,1]$ 表示四个玩家权重分别为 $5,3,2,1$，联盟权重至少为 8 才获胜：

$$
v(S)=\mathbf1\!\left\{\sum_{i\in S}w_i\ge8\right\}.
$$

全部获胜联盟为 $AB$、$ACD$、$ABC$、$ABD$ 和 $ABCD$。极小获胜联盟只有 $AB$ 和 $ACD$；“极小”意味着移除任何成员都会失败，不等于人数最少。

玩家在某个获胜联盟中是关键成员（critical player），指移除他后联盟失败。下表列出不含玩家本人的、加入后发生 swing 的子集：

<div class="study-table-scroll" tabindex="0" role="region" aria-label="四位玩家的 swing 前驱联盟与相对指标">

| 玩家 | 前驱联盟 | $\eta_i$ | 相对指标 |
| --- | --- | --- | --- |
| $A$ | $B$、$BC$、$BD$、$CD$、$BCD$ | 5 | $1/2$ |
| $B$ | $A$、$AC$、$AD$ | 3 | $3/10$ |
| $C$ | $AD$ | 1 | $1/10$ |
| $D$ | $AC$ | 1 | $1/10$ |

</div>

绝对指标向量为 $(5/8,3/8,1/8,1/8)$，总和是 $5/4$，不是 1。$C,D$ 虽然权重不同，结构性权力却相同。权重 5 也不能直接解释成 $5/11$ 的决策权力。

$A$ 不在场时，其余权重总和只有 6，达不到门槛，所以 $A$ 拥有否决权（veto power）。但 $A$ 单独也不能通过决议，因此不是独裁者。拥有 veto 不等于可以独立决定通过。

若改为随机排列玩家，首次把前缀联盟变为获胜联盟的玩家叫 pivotal player。例如，顺序 $C,D,A,B$ 的累计权重为 $2,3,8,11$；在 $A$ 加入时首次达到门槛，所以这个排列中 $A$ 是 pivotal player，后面的 $B$ 不再改变胜负。

枚举本例全部 24 个排列，得到：

| 玩家 | Pivotal 排列数 | Shapley–Shubik 指数 |
| --- | --- | --- |
| $A$ | 14 | $14/24=7/12$ |
| $B$ | 6 | $6/24=1/4$ |
| $C$ | 2 | $2/24=1/12$ |
| $D$ | 2 | $2/24=1/12$ |

计数之和为 24，因为每个排列恰好有一个首次越过门槛的玩家。这个指数就是简单博弈的 Shapley 值。它按等概率排列计数，同一个前驱子集可能对应多个排列；Banzhaf 则等权考虑其他玩家的子集。因此两者分别得到 $(7/12,1/4,1/12,1/12)$ 和归一化的 $(1/2,3/10,1/10,1/10)$，并不矛盾。

![加权投票按 C、D、A、B 加入时累计权重为 2、3、8、11，A 首次越过门槛](/figures/coalition-threshold.svg)

![上半图平均 TU 前驱子集，下半图另算投票 swing；原始次数、概率型、归一化和排列指标采用不同分母](/figures/banzhaf-coalition-critical-player.svg)

## 独立核验与结论边界

价值博弈分别通过六个排列和组合权重公式计算 Shapley 值，再枚举各玩家的全部四个前驱子集计算 Banzhaf value。另以附加 dummy、交换玩家标签和价值函数相加检查性质。

投票例枚举全部 16 个联盟，检查获胜与极小获胜联盟；独立统计加入与移除的临界次数，并枚举 24 个排列核对 pivotal 计数。所有分数使用精确有理数，避免四舍五入伪造“总和差一点”。

选择指标前，应先问：这里要分配可转移价值，还是衡量结构性投票权力？平均的是排列还是子集？是否又做了一次相对归一化？这三个问题确定后，公式的分母才有意义。

## 一页计算卡

| 检查步骤 | Shapley value | Banzhaf value／swing 指标 |
| --- | --- | --- |
| 先列对象 | 列出全部玩家排列，或对每名玩家列全部前驱子集 | 对每名玩家列所有不含自己的前驱子集，空集不能漏 |
| 计算边际贡献 | $\Delta_i(S)=v(S\cup\{i\})-v(S)$ | 一般 TU 博弈同样计算 $\Delta_i(S)$；简单投票博弈只判断是否从失败变成获胜 |
| 权重口径 | 前驱大小为 $k$ 时权重 $\frac{k!(n-k-1)!}{n!}$ | 一般 Banzhaf 对 $2^{n-1}$ 个子集等权 |
| 加权多数快速判断 | 先判断联盟是否满足 $\sum_{j\in S}w_j\ge q$ | $i$ 是 swing 成员当且仅当 $i\notin S$、$w(S)<q$ 且 $w(S)+w_i\ge q$ |
| 归一化 | 排列平均已经是分配值，总和应为 $v(N)$ | 绝对 Banzhaf 除以 $2^{n-1}$；归一化 Banzhaf 再除以所有玩家 swing 次数之和 |
| 总和与对称性检查 | 所有玩家 Shapley 值之和等于 $v(N)$；在价值函数中作用对称的玩家得到相同值 | 未归一化 Banzhaf 总和一般不等于 $v(N)$；归一化后才总和为 1 |

本文的三玩家价值博弈给出 $\phi=(49/6,17/3,25/6)$，总和为 18；Banzhaf value 为 $(33/4,23/4,17/4)$，总和为 $73/4$。四玩家加权多数博弈 $[8;5,3,2,1]$ 的 swing 次数为 $(5,3,1,1)$，绝对 Banzhaf 为 $(5/8,3/8,1/8,1/8)$，归一化 Banzhaf 为 $(1/2,3/10,1/10,1/10)$，Shapley–Shubik 为 $(7/12,1/4,1/12,1/12)$。所有分母都应在计算前明确，所有四舍五入留到最后一步。

最常见的错误有三个：凭成员权重直接猜权力大小；把一般 TU 博弈的平均边际价值写成“关键票是否为 1”；以及把未归一化与归一化 Banzhaf 混用。先列联盟、再判关键成员，能同时防止漏掉空集和误用分母。

有限案例的形式化核验见 [`SocialChoice.lean`](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/blob/main/proofs/CyberlProofs/SocialChoice.lean)：`shapleyNumeratorA`、`banzhafNumeratorA` 等定理逐项核验本文三人价值博弈的 Shapley／Banzhaf 分子，`swingCountA` 与 `pivotalCountA` 等定理核验 $[8;5,3,2,1]$ 的 swing 与 pivotal 计数。它们验证的是声明的有限价值表与枚举结果，不等同于对任意合作博弈、任意投票系统或所有 TypeScript 实现的完整证明；手算仍负责解释每个联盟与分母为何这样定义。

## 快速复习

<details>
<summary>Shapley 值与 Banzhaf 指数为什么可能给出不同结果？</summary>

Shapley 值平均玩家加入联盟的顺序；Banzhaf 等权平均各前驱子集上的边际价值。在单调简单投票博弈中，边际价值才化为是否发生 swing 的 0 或 1。两种平均方式可以使用同一张贡献表，但权重不同。

</details>

<details>
<summary>Banzhaf 的绝对指标为什么总和不一定是 1？</summary>

绝对指标把每位玩家的 swing 次数除以同一个 $2^{n-1}$。归一化指标才再除以全部 swing 次数；只有后者按定义为份额，不能随意混用两种分母。

</details>

<details>
<summary>为什么“权重最大”不自动等于“投票权力最大”？</summary>

投票权力取决于一个成员能否把失败联盟变成获胜联盟，以及这样的联盟与排列有多少。门槛、其他成员的权重分布和投票规则都会改变关键票位置；名义权重只是描述规则的一种方式，不能跳过联盟枚举直接比较。

</details>

## 延伸阅读

- [合作博弈与 Shapley 值](https://ocw.mit.edu/courses/14-16-strategy-and-information-spring-2016/resources/mit14_16s16_cooperative/)：比较排列解释与公理。
- [投票权力的 Banzhaf 口径](https://www.lse.ac.uk/cpnss/assets/documents/voting-power-and-procedures/publications/2002/leech7.pdf)：区分绝对指标与相对归一化指标。

阅读资料用于核对通用概念；本文价值表、加权投票系统与枚举表均为独立构造。

相关笔记：[策略式博弈与纳什均衡](/posts/game-theory-utility-nash-equilibrium/game-theory-utility-nash-equilibrium/)讨论单边偏离；[扩展式博弈与逆向归纳](/posts/game-theory-extensive-form-backward-induction/game-theory-extensive-form-backward-induction/)讨论行动顺序。本文的联盟模型处理的是另一种问题，不能直接替代前两种模型。
