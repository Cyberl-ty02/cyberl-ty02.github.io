---
title: 从个体偏好到群体决策：投票机制与社会选择理论
comments: true
toc: true
donate: false
share: true
date: 2026-11-26 00:00:00
categories: 人工智能与数学
tags:
- 社会选择
- 机制设计
- 多智能体系统

---

几组智能体要从三种调度方案里选一种。一种方案拿到最多第一名，另一种方案在两两比较中谁都能赢。两者完全可能出现在同一场投票里。把第一名、两两胜负或完整名次作为依据，实际上是在回答三个不同的问题。

<!-- more -->

## 从一张选票到一个偏好剖面

设 $N=\{1,\ldots,n\}$ 是有编号的投票者集合，$X$ 是含 $m$ 个元素的候选结果集合。每位投票者提交一个严格偏好排序 $\succ_i$。任意两个不同结果都能比较，没有并列，而且排序满足传递性。

记 $\mathcal L(X)$ 为 $X$ 上所有严格排序的集合。一名投票者有 $m!$ 种排序。所有人的排序按身份排列，构成偏好剖面 $P=(\succ_1,\ldots,\succ_n)$。在不限制偏好、区分投票者身份时，一共有 $(m!)^n$ 个剖面。把同种选票合并计数方便计算，但这些计数并未保留选票属于谁。比如三种方案、六位投票者有 $6^6=46656$ 个有编号的剖面。

| 函数 | 本文记号 | 输出 |
| --- | --- | --- |
| 社会福利函数（social welfare function，SWF） | $F:\mathcal L(X)^n\to\mathcal L(X)$ | 所有候选人的完整群体排序 |
| 单值社会选择函数（social choice function，SCF） | $f:\mathcal L(X)^n\to X$ | 一个获胜结果 |

这里用固定的候选顺序 $A,B,C$ 打破计分并列，便于得到严格排序或单一赢家。原始分数及并列会单独保留。有些模型允许 SWF 输出含并列的弱序，也有对应多个赢家的选择规则，本文的手算使用上表的版本。

## 只数第一名，还是逐对比较？

### 相对多数制：最多第一名也可能被多数人排在最后

相对多数制（plurality）只给每张选票的第一名一票。想象 12 位投票者在三个候选方案之间选择：

| 人数 | 严格排序 |
| ---: | --- |
| 5 | $A\succ B\succ C$ |
| 4 | $B\succ C\succ A$ |
| 3 | $C\succ B\succ A$ |

第一名票数依次为 $(5,4,3)$，所以 $A$ 获胜。$5/12$ 低于一半，另外 7 人都把 $A$ 排在最后。在 $A$ 与 $B$ 的单独对决里，$B$ 反而以 $7:5$ 获胜。相对多数制识别的是第一选择最集中的方案，第二志愿和较低名次不会进入这项计分。

### Condorcet 赢家：每场对决都要赢

令 $M_P(x,y)=|\{i:x\succ_i y\}|$。若对每个 $y\ne x$ 都有 $M_P(x,y)>M_P(y,x)$，$x$ 就是 Condorcet 赢家。它若存在就唯一。**Condorcet 准则**要求规则在这样的赢家存在时选出它。成对票数恰好相等时，没有严格胜者。

考虑另一组 15 人的偏好：

| 人数 | 严格排序 |
| ---: | --- |
| 4 | $A\succ B\succ C$ |
| 6 | $B\succ C\succ A$ |
| 5 | $C\succ A\succ B$ |

| 对决 | 两方票数（按左、右顺序） | 胜者 |
| --- | --- | --- |
| $A$ 对 $B$ | $9:6$ | $A$ |
| $B$ 对 $C$ | $10:5$ | $B$ |
| $C$ 对 $A$ | $11:4$ | $C$ |

于是出现多数关系闭环：

$$
A\xrightarrow{9:6} B\xrightarrow{10:5} C\xrightarrow{11:4} A.
$$

每位投票者自己的排序都传递。三次比较的多数联盟不同，导致群体关系循环。若一个严格群体排序同时接受 $A$ 在 $B$ 之前、$B$ 在 $C$ 之前，传递性要求 $A$ 在 $C$ 之前，第三场的多数关系却要求反过来。因此不存在满足三场多数结果的严格传递排序，也没有 Condorcet 赢家。

![15 人剖面的多数循环：A 以 9:6 赢 B，B 以 10:5 赢 C，C 以 11:4 赢 A；箭头从胜者指向败者](/figures/condorcet-cycle.svg)

## 在同一剖面上比较 Copeland 与 Borda

Copeland 方法统计候选人赢了几场、输了几场：

$$
c(x)=\sum_{y\in X\setminus\{x\}}
\operatorname{sgn}\bigl(M_P(x,y)-M_P(y,x)\bigr).
$$

它每场胜负记 $+1,-1$，平局双记零。胜一票和胜十票都只记一场胜利。每一对的净贡献为零，因此所有候选人的 Copeland 分数之和恒为零。Condorcet 赢家若存在，其分数为 $m-1$，其他候选都输过至少一场，所以 Copeland 一定选它。

Borda 计数则按一张完整排序中的位置给分。把最高名次记为 $r_i(x)=1$，本文使用 $m,m-1,\ldots,1$：

$$
b(x)=\sum_{i\in N}(m+1-r_i(x)),\qquad
\sum_{x\in X}b(x)=n\frac{m(m+1)}2.
$$

改用 $m-1,m-2,\ldots,0$ 会让每位候选的总分都减少 $n$，排序和并列不变。做同一张表时应使用同一套分值。

把上一个循环剖面的三场对决和完整选票代入：

| 候选 | 胜场／负场 | Copeland | Borda |
| --- | --- | ---: | --- |
| $A$ | $1/1$ | 0 | $4(3)+6(1)+5(2)=28$ |
| $B$ | $1/1$ | 0 | $4(2)+6(3)+5(1)=31$ |
| $C$ | $1/1$ | 0 | $4(1)+6(2)+5(3)=31$ |

Copeland 总分为 $0$，Borda 总分为 $90=15(3+2+1)$。原始 Copeland 三人并列，Borda 则是 $B,C$ 并列领先。应用同一固定顺序后，两个规则的赢家分别为 $A$ 和 $B$。这个例子展示两种计分如何分歧。要检验 Condorcet 准则，还需一个确实存在 Condorcet 赢家的剖面。

## Borda 违反 Condorcet 准则的反例

换成 13 位投票者：

| 人数 | 严格排序 |
| ---: | --- |
| 7 | $A\succ B\succ C$ |
| 4 | $B\succ C\succ A$ |
| 2 | $B\succ A\succ C$ |

| 对决 | 两方票数（按左、右顺序） | 胜者 |
| --- | --- | --- |
| $A$ 对 $B$ | $7:6$ | $A$ |
| $A$ 对 $C$ | $9:4$ | $A$ |
| $B$ 对 $C$ | $13:0$ | $B$ |

$A$ 两场全胜，是唯一的 Condorcet 赢家。Copeland 分数是 $(2,0,-2)$。Borda 却得到：

| 候选 | Borda 总分 |
| --- | ---: |
| $A$ | $7(3)+4(1)+2(2)=29$ |
| $B$ | $7(2)+4(3)+2(3)=32$ |
| $C$ | $7(1)+4(2)+2(1)=17$ |

总分 $78=13(3+2+1)$，$B$ 唯一领先，因此不需要打破平局。这才是一个有效反例。$B$ 在所有选票上都位列前二，位置分数足以超过以微弱优势赢得直接对决的 $A$。

![另一个 13 人剖面：Plurality、Copeland 选 Condorcet 赢家 A，Borda 选 B；各类计分尺度不直接比较](/figures/voting-rule-comparison.svg)

<details data-study-visual="voting">
<summary>
<span class="study-summary-icon" aria-hidden="true">⚙</span>
<span class="study-summary-copy"><span class="study-summary-eyebrow">可交互演示</span><span class="study-summary-title">在原创剖面上比较三种投票规则</span></span>
<span class="study-summary-action" aria-hidden="true"></span>
</summary>
<p>切换本文的 12 人、15 人与 13 人剖面，对照原始分数、并列、固定顺序 A、B、C 处理后的赢家及成对多数关系。Copeland 允许负分；上方表格和静态图保留完整案例。</p>
</details>

## 性质要按输出类型区分

### 一致偏好、无关选项与独裁

对 SWF，若所有人都把 $x$ 排在 $y$ 之前，群体排序也必须如此。这是 Arrow 定理用到的一致同意条件，常称**弱帕累托条件**，也常简称帕累托条件。对单值 SCF，相应的弱帕累托效率要求上述情况下不能选 $y$。在允许个人无差异的模型里，还可以定义更强的版本，要求在所有人弱偏好 $x$ 且至少一人严格偏好 $x$ 时排除 $y$。本文只用严格选票。

SWF 的**无关选项独立性**（IIA）要求，若两个剖面中每个人对 $x,y$ 的相对顺序都一样，则群体对这两者的相对顺序也一样。它比较的是同一候选集上的两个剖面，无须实际删除候选人。**非独裁**排除某一固定投票者在所有剖面上决定群体排序。对满射的单值 SCF，独裁表现为总选某位固定投票者的第一名。

### 两种单调性，以及策略性误报

通常的**候选人提升单调性**要求，把已获胜的 $x$ 在若干选票中上移，同时保持其他候选之间的顺序，$x$ 仍应获胜。下文的单值选择定理采用更强的条件，常称 **Maskin 单调性**或强正关联。对每位投票者，只要求原来排在 $x$ 下方的候选在新剖面里仍排在它下方，其他候选之间允许重排。形式上写成：

$$
f(P)=x,\qquad
\{y:x\succ_i y\}\subseteq\{y:x\succ'_i y\}\quad(\text{每个 }i)
\quad\Longrightarrow\quad f(P')=x.
$$

例如从 $C\succ A\succ B$ 变到 $A\succ B\succ C$，$A$ 的下方集合扩大，但 $B,C$ 相对顺序也变了，所以这次变化属于后一个条件的检验范围。候选人提升是后一个条件所允许的特殊变化。

若一名投票者在其他选票固定时，能通过误报让新赢家在自己的**真实偏好**中严格优于原赢家，就构成可获利的操纵。策略防操纵（strategy-proofness）要求任何剖面都不存在这样的单人偏离。

### 三条不可能定理分别限制什么

| 定理 | 定义域与输出 | 结论 |
| --- | --- | --- |
| Arrow | 至少三个候选，所有严格偏好剖面，输出完整且传递的群体排序 | 一致同意、IIA 与非独裁无法同时满足 |
| Muller–Satterthwaite | 至少三个候选，所有严格偏好剖面，确定性单值 SCF | 弱帕累托效率与上述强单调性同时成立时，规则必为独裁。也可用满射代替弱帕累托效率陈述 |
| Gibbard–Satterthwaite | 至少三个候选，所有严格偏好剖面，确定性、满射的单值 SCF | 策略防操纵意味着独裁。因此非独裁规则至少在某个剖面可被单人操纵 |

满射意味着每位候选都曾在某个剖面获胜。弱帕累托效率在所有人一致把某候选排第一时迫使规则选它，因此推出满射。在这里的严格、全域、单值设定中，强正关联与策略防操纵的等价关系可以解释后两条定理的联系。不能把常用的候选人提升单调性代入这个等价关系。参见 [Muller 与 Satterthwaite（1977）](https://www.kellogg.northwestern.edu/academics-research/research/detail/1977/the-equivalence-of-strong-positive-association-and-strategy-proofness/)。

这些结论告诉我们哪些要求在同一套假设下不能兼得。具体采用哪种规则，仍取决于需要完整排序还是单一决策，关心第一志愿、成对多数还是整体名次，以及偏好域能否合理限制。

| 规则 | 计票使用的偏好信息 | 满足 Condorcet 准则 |
| --- | --- | --- |
| Plurality | 每张选票的第一名 | 否 |
| Copeland | 各候选对决的胜、负、平 | 是 |
| Borda | 每张选票上的完整名次 | 否 |

## 快速复习

<details>
<summary>Condorcet 赢家与 Borda 赢家为何可能不同？</summary>

Condorcet 检查两两多数，Borda 累加完整名次的位置分数。不同规则使用了不同的偏好信息；Borda 赢家不保证在所有一对一比较中获胜。

</details>

<details>
<summary>引用 Arrow 定理前必须确认哪些边界？</summary>

典型表述要求至少三个候选、在相应偏好域上生成完整的群体排序，并同时讨论一致同意、无关选项独立性与非独裁。改变输出类型或偏好域，就要重新核对定理前提。

</details>

## 延伸阅读

- 效用与策略性偏离的基础见[从效用到纳什均衡](/posts/game-theory-utility-nash-equilibrium/game-theory-utility-nash-equilibrium/)，机制如何改变申报激励见[混合策略与拍卖](/posts/game-theory-mixed-strategies-auctions/game-theory-mixed-strategies-auctions/)。
- [Shapley 值与 Banzhaf 指数](/posts/cooperative-games-shapley-banzhaf/cooperative-games-shapley-banzhaf/)从联盟和关键票讨论投票权力。本篇关注给定偏好后如何选出结果。
- 若参与者能给实际分配赋予效用，见[谈判机制与纳什议价解](/posts/negotiation-fairness-bargaining/negotiation-fairness-bargaining/)。
- Arrow 与 Gibbard–Satterthwaite 定理的原始论文见 [Arrow（1950）](https://doi.org/10.1086/256963)、[Gibbard（1973）](https://doi.org/10.2307/1914083) 与 [Satterthwaite（1975）](https://doi.org/10.1016/0022-0531%2875%2990050-2)。
