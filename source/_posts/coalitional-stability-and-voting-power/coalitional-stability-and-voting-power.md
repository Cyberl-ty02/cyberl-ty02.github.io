---
title: 从联盟稳定性到投票权力：Core、边际贡献与组合计数
comments: true
toc: true
donate: false
share: true
date: 2026-12-09 00:57:35
categories: 人工智能与数学
tags:
- 博弈论
- 合作博弈
---

[合作博弈基础篇](/posts/cooperative-games-shapley-banzhaf/cooperative-games-shapley-banzhaf/) 用排列和子集平均计算边际贡献。这一篇沿用其中两组原创数据：先检查分配能否抵挡联盟偏离，再把加权投票中的子集枚举改写成按权重与人数的计数。

<!-- more -->

## 核心与阻挡联盟

设 $N$ 为玩家集合，$v(S)$ 为联盟 $S\subseteq N$ 能够独立创造并自由分配的价值。对大联盟的收益分配 $x=(x_i)_{i\in N}$，记 $x(S)=\sum_{i\in S}x_i$。核心（Core）定义为：

$$
\operatorname{Core}(v)=\left\{x\in\mathbb R^N:\;
x(N)=v(N),\quad x(S)\ge v(S)\ \text{对所有 }S\subseteq N\right\}.
$$

等式是大联盟效率（efficiency），单人联盟的约束 $x_i\ge v(\{i\})$ 是个体理性（individual rationality），其他真子集的约束检查集体偏离。空联盟只给出 $0\ge0$。

若某个非空联盟有 $x(S)<v(S)$，它可以给每名成员保留原分配，再每人增加 $(v(S)-x(S))/|S|>0$。每名成员都严格改善，因此 $S$ 是阻挡联盟（blocking coalition）。反过来，若每位成员都严格改善，新分配的总和就大于 $x(S)$，所以必须有 $v(S)>x(S)$。这个判据使用 TU 假设，并把联盟独立行动的价值写成 $v(S)$。当 $x(S)=v(S)$ 时，该联盟恰能维持原分配。

## 手算三人博弈的 Core

沿用基础篇的联盟价值。大联盟有 18 单位价值。先写出每个小联盟能保证的下界，再用效率等式把双人约束换成对剩下一人的上界。

<div class="study-table-scroll" tabindex="0" role="region" aria-label="三人价值博弈的联盟约束">

| 联盟 | $v(S)$ | 约束 | 坐标限制 |
| --- | ---: | --- | --- |
| $A$ | 3 | $x_A\ge3$ | $x_A\ge3$ |
| $B$ | 1 | $x_B\ge1$ | $x_B\ge1$ |
| $C$ | 0 | $x_C\ge0$ | $x_C\ge0$ |
| $AB$ | 10 | $x_A+x_B\ge10$ | $x_C\le8$ |
| $AC$ | 8 | $x_A+x_C\ge8$ | $x_B\le10$ |
| $BC$ | 5 | $x_B+x_C\ge5$ | $x_A\le13$ |

</div>

例如 $(8,6,4)$ 满足总和与六条约束，因此 Core 非空。用 $x_C=18-x_A-x_B$ 消去一个变量，完整可行域为：

$$
3\le x_A\le13,\qquad 1\le x_B\le10,\qquad 10\le x_A+x_B\le18.
$$

![Core 可行域是三个范围的交集。Shapley 分配位于域内，分配 (4,2,12) 位于域外。](/figures/coalitional-core-feasible-region.svg)

基础篇求得的 Shapley 分配是 $(49/6,17/3,25/6)$，总和为 18，三个坐标分别落在 $[3,13]$、$[1,10]$、$[0,8]$，所以它在本例的 Core 中。相比之下，$(4,2,12)$ 虽然满足效率和个体理性，$AB$ 在现有分配中合计只拿到 6。两人可以独立创造 10 并改分为 $(6,4)$，各增加 2，因而 $AB$ 会阻挡这一分配。

### 一个空 Core 反例

在三人简单多数博弈中，单人联盟的价值是 0，任意两人和大联盟的价值均为 1。Core 的三个双人约束要求：

$$
x_A+x_B\ge1,\qquad x_A+x_C\ge1,\qquad x_B+x_C\ge1.
$$

相加会得到 $2(x_A+x_B+x_C)\ge3$，而效率要求左边等于 2，因此 Core 为空。三人对称，Shapley 分配为 $(1/3,1/3,1/3)$，仍会被任意一对玩家阻挡。边际贡献给出一个分配依据，稳定性则取决于该分配能否满足所有联盟约束。

## 加权投票的计数窗口

沿用投票例 $[8;5,3,2,1]$，其中门槛 $q=8$，玩家 $A,B,C,D$ 的权重依次为 $5,3,2,1$。记 $w(S)=\sum_{j\in S}w_j$。对玩家 $i$，只考虑不含 $i$ 的前驱子集 $S$。当 $S$ 本来失败、加入 $i$ 后获胜时，出现一次 swing：

$$
w(S)<q\le w(S)+w_i\quad\Longleftrightarrow\quad q-w_i\le w(S)<q.
$$

窗口左端包含在内，刚达到门槛即获胜。右端排除，因为该子集在玩家加入前已经获胜。对 $A$，窗口是 $[3,8)$。

<div class="study-table-scroll" tabindex="0" role="region" aria-label="玩家 A 的前驱子集和排列计算">

| 人数 $k$ | 满足窗口的子集（括号内是权重） | 子集数 | 每个子集对应的排列数 |
| ---: | --- | ---: | ---: |
| 0 | 无 | 0 | 6 |
| 1 | $B$（3） | 1 | 2 |
| 2 | $BC$（5）、$BD$（4）、$CD$（3） | 3 | 2 |
| 3 | $BCD$（6） | 1 | 6 |

</div>

这里 $B$ 与 $CD$ 的总权重相同，人数不同。两者各算一次 swing。计算一个前驱集合对应的排列数时，必须保留人数。

### 把子集枚举写成递推

以下递推适用于非负整数权重。固定玩家 $i$，依次处理其他玩家的权重 $a_1,\ldots,a_{n-1}$。令 $D_j(s,k)$ 表示从前 $j$ 位中选出 $k$ 位、总权重恰为 $s$ 的子集个数。初始只有空集，所以 $D_0(0,0)=1$，其他项为 0。

$$
D_j(s,k)=D_{j-1}(s,k)+D_{j-1}(s-a_j,k-1).
$$

两项分别对应不选与选第 $j$ 位。下标越界的项取 0。权重相同的玩家仍按各自身份处理。若权重为 0，选入该玩家依然会使子集人数增加 1。

定义 $c_{i,k}$ 为窗口内大小恰为 $k$ 的前驱子集数，即对所有满足 $q-w_i\le s<q$ 的 $D_{n-1}(s,k)$ 求和。由此得到两种原始计数：

$$
\begin{aligned}
\eta_i&=\sum_{k=0}^{n-1}c_{i,k},\\
P_i&=\sum_{k=0}^{n-1}c_{i,k}\,k!(n-k-1)!.
\end{aligned}
$$

$\eta_i$ 直接数子集。$P_i$ 则数玩家 $i$ 第一个使累计权重达到门槛的排列。固定一个 $k$ 人前驱集合后，前面有 $k!$ 种顺序，后面有 $(n-k-1)!$ 种顺序。以 $A$ 为例，$\eta_A=1+3+1=5$，$P_A=1\cdot2+3\cdot2+1\cdot6=14$。若只计算 Banzhaf，可以省去人数维度。按权重建表的成本随整数权重的数值范围增长，对极大权重未必比直接枚举更实用。

### 用不同分母回答不同问题

<div class="study-table-scroll" tabindex="0" role="region" aria-label="四位玩家的 swing、pivotal 和权力指标">

| 玩家 | 窗口内人数分布 $(c_{i,0},c_{i,1},c_{i,2},c_{i,3})$ | Swing 数 | 绝对 Banzhaf | 归一化 Banzhaf | Pivotal 数 | Shapley–Shubik |
| --- | --- | ---: | --- | --- | ---: | --- |
| $A$ | $(0,1,3,1)$ | 5 | $5/8$ | $1/2$ | 14 | $7/12$ |
| $B$ | $(0,1,2,0)$ | 3 | $3/8$ | $3/10$ | 6 | $1/4$ |
| $C$ | $(0,0,1,0)$ | 1 | $1/8$ | $1/10$ | 2 | $1/12$ |
| $D$ | $(0,0,1,0)$ | 1 | $1/8$ | $1/10$ | 2 | $1/12$ |

</div>

- **绝对 Banzhaf** 的分母是 $2^{n-1}$。在其他玩家独立且各以 $1/2$ 概率加入的模型下，它是一次 swing 的概率。
- **归一化 Banzhaf** 的分母是所有玩家的 swing 数之和。它给出总次数中的相对份额。
- **Shapley–Shubik** 的分母是 $n!$。它是在等概率排列中成为关键玩家的概率。有效门槛和非负权重保证每个排列恰好一次首次达标，所以本例的 pivotal 数合计为 24。

这些概率依赖各自的抽样假设。若成员有固定联盟、会策略性协调，或加入顺序并非等概率，实际行为需要另建模型。这里的权力指标以联盟是否通过议案为对象。[投票机制与社会选择](/posts/voting-social-choice-theory/voting-social-choice-theory/) 则从选民排序出发计算候选人的集体选择结果。

## 快速复习

<div class="study-table-scroll" tabindex="0" role="region" aria-label="联盟稳定性与投票权力复习表">

| 要回答的问题 | 先检查什么 | 自检 |
| --- | --- | --- |
| 分配是否稳定？ | 总和等于 $v(N)$，逐个非空联盟检查 $x(S)\ge v(S)$ | 等号允许，任何严格缺口都能构造阻挡 |
| 一位玩家能翻转多少子集？ | $q-w_i\le w(S)<q$，且 $i\notin S$ | 空集要纳入候选，门槛右端排除 |
| 一位玩家能决定多少排列？ | 按前驱人数乘 $k!(n-k-1)!$ | 所有 pivotal 数应加到 $n!$ |

</div>

<details>
<summary>若把门槛改为玩家权重总和，应该得到什么？</summary>

本例四个权重均严格为正，只有全体加入才获胜。每位玩家唯一的 swing 前驱是其他三人，因此绝对 Banzhaf 都是 $1/8$，归一化 Banzhaf 都是 $1/4$。每个排列的最后一人成为 pivotal player，每人有 $3!=6$ 个这样的排列。

</details>

<details>
<summary>只检查个体理性，能判断分配在 Core 中吗？</summary>

还要检查多人联盟。对 $(4,2,12)$，三个单人约束都满足，但 $x(AB)=6<10=v(AB)$。

</details>

## 延伸阅读

- [合作博弈公开讲义](https://ocw.mit.edu/courses/14-16-strategy-and-information-spring-2016/resources/mit14_16s16_cooperative/)介绍 TU 博弈、Core 和 Shapley 值。
- [Leech 的投票权力研究](https://www.lse.ac.uk/cpnss/assets/documents/voting-power-and-procedures/publications/2002/leech7.pdf)讨论绝对和归一化的 Banzhaf 口径。
