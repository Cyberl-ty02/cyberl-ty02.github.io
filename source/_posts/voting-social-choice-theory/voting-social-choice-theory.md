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

### Condorcet winner 快速判断

不必先算出完整的 Copeland、Borda 或社会排序，可以按下面的顺序逐个筛选：

1. 任选一个候选人 $x$；
2. 把 $x$ 与其余每位候选人分别做两两多数比较；
3. 若 $x$ 对所有人都严格胜出，就立即得到 Condorcet winner；
4. 只要输掉或打平一场，就继续检查下一个候选人；
5. 若所有候选人都至少有一场未能严格胜出，就没有 Condorcet winner；
6. 若两两多数关系形成循环，例如 $A$ 胜 $B$、$B$ 胜 $C$、$C$ 胜 $A$，则这个循环正是没有 Condorcet winner 的原因。

多数循环不是“计算失败”，而是这套两两关系的真实结果：可能存在 $A$ 胜 $B$、$B$ 胜 $C$、$C$ 胜 $A$，却没有一个人击败全部对手。Condorcet winner 若存在则唯一，并且与 Borda winner 不是同一个概念：Condorcet 检查每一场一对一多数，Borda 累加完整名次分数；前文的 13 人剖面中 $A$ 是 Condorcet winner 而 $B$ 是 Borda winner。

为了把有限核验扩展到四候选，[`SocialChoice.lean`](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/blob/main/proofs/CyberlProofs/SocialChoice.lean) 检查三张原创选票
$A\succ B\succ C\succ D$、$B\succ C\succ D\succ A$、$C\succ D\succ A\succ B$：
$A$ 以 $2:1$ 胜 $B$、$B$ 以 $2:1$ 胜 $C$、$C$ 以 $2:1$ 胜 $A$，同时 $D$ 以 $2:1$ 胜 $A$、$B$ 以 $2:1$ 胜 $D$、$C$ 以 $3:0$ 胜 $D$。六场结果里没有候选人击败所有对手；Lean 的 `aBeatsB` 等六条成对断言、`majorityCycle` 与 `noCondorcetWinner` 核验这一有限实例，`consensusHasCondorcetWinner` 则用一致多数剖面作对照，避免把“总是找不到赢家”误当成正确检查。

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

## 三种规则的速算与总分验算

在三个候选、严格完整排序的统一模型下，本文固定两件事：Borda 使用 $(m,m-1,\ldots,1)$，即三候选给 $(3,2,1)$ 分；任何原始领先并列都按事先固定的 $A>B>C$ 选出一个赢家，原始分数与并列仍单独保留。

- **Plurality 速算：** 只看每张选票的第一名，把人数相加。所有候选的总票数必须等于 $n$。
- **Copeland 速算：** 每对候选比较一次，净胜记 $+1$、净负记 $-1$、平票记 0，再按候选相加。每一对的两项贡献相反，所以总分必须等于 0；Condorcet 赢家的分数是 $m-1$。
- **Borda 速算：** 每张选票按名次给 $m,m-1,\ldots,1$ 分，再按候选相加。三候选人时每人贡献 $3+2+1=6$，总分必须是 $6n$；一般地总和为 $n\,m(m+1)/2$。

把 15 人循环剖面放在同一张验算表中：

<div class="study-table-scroll" tabindex="0" role="region" aria-label="三种投票规则在十五人剖面上的分数与总分验算">

| 规则 | 原始分数 $(A,B,C)$ | 总分验算 | 固定顺序后的赢家 |
| --- | --- | --- | --- |
| Plurality | $(4,6,5)$ | $4+6+5=15=n$ | $B$ |
| Copeland | $(0,0,0)$ | $0+0+0=0$ | 三人并列，固定顺序选 $A$ |
| Borda | $(28,31,31)$ | $28+31+31=90=15(3+2+1)$ | $B,C$ 并列，固定顺序选 $B$ |

</div>

总分等式是一道便宜但有效的算术检查：若 Plurality 总票数不等于选民数，或 Borda 总分不等于 $6n$，先查漏票、重复计分或名次权重，而不是继续比较赢家。

### 四候选人的 Borda 总分与破平

沿用前文的记号：$n$ 位选民、$m$ 位候选人。使用 $m,m-1,\ldots,1$ 计分时，每一位选民的完整排序贡献

$$
1+2+\cdots+m=\frac{m(m+1)}2,
$$

所以全部候选人的 Borda 总分必须等于

$$
\sum_{x\in X}b(x)=n\frac{m(m+1)}2.
$$

以 6 位选民、4 位候选人为例，每张选票的 $4+3+2+1=10$ 分必须相加得到 $6\times10=60$。下面的原创剖面使用固定破平顺序 $A>B>C>D$：

| 人数 | 严格排序 |
| ---: | --- |
| 2 | $A\succ B\succ C\succ D$ |
| 2 | $B\succ C\succ D\succ A$ |
| 1 | $C\succ D\succ A\succ B$ |
| 1 | $D\succ A\succ B\succ C$ |

按 $4,3,2,1$ 计分得到

$$
(B_A,B_B,B_C,B_D)=(15,17,15,13),\qquad
15+17+15+13=60.
$$

$B$ 以 17 分领先。若手算时漏掉一位选民的 10 分或把某项名次权重写错，总和就不再是 60；这时应先定位算术错误，再谈赢家。若 Borda 原始分并列，本文固定用字典式的 $A>B>C>D$ 顺序打破平局，同时保留原始得分，不能把破平后的赢家说成“唯一最高分”。

形式化核验使用 [`SocialChoice.lean`](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/blob/main/proofs/CyberlProofs/SocialChoice.lean) 中的 `twoSumOneTo` 与 `bordaFourTotal`：Lean 证明一般 $1+2+\cdots+n$ 的双倍恒等式，并核验 6 位选民、4 位候选人的总分是 60。Lean 检查有限算术恒等式，不替代正文对计分版本、破平规则和偏好剖面的解释。

## 性质要按输出类型区分

### 弱帕累托、无关选项与独裁

**弱帕累托条件**（weak Pareto）分别约束两类输出。对 SWF，若每位投票者都严格偏好 $x$ 胜过 $y$，群体排序也必须把 $x$ 排在 $y$ 前：

$$
\forall i,\ x\succ_i y
\quad\Longrightarrow\quad
x\mathrel{F(P)}y.
$$

对单值 SCF，同样的前提要求 $\forall i,\ x\succ_i y$ 时不能选 $y$，即 $f(P)\ne y$。若偏好域允许个人无差异，通常使用扩展版本：所有人满足 $x\succeq_i y$ 且至少一人满足 $x\succ_i y$ 时，SWF 必须严格把 $x$ 排在 $y$ 前，SCF 不能选 $y$。本文的选票全程严格，因此只需检查前一条。

适用条件要先固定偏好域与输出类型：SCF 检查“会不会选中 $y$”，SWF 检查“是否把 $x$ 排在 $y$ 前”。这个条件只要求一致偏好不被反向忽略，不使用基数效用和补偿；它与资源分配中的帕累托效率共享“不能让人一致受损”的直觉，但对象不同，见[谈判机制与纳什议价解](/posts/negotiation-fairness-bargaining/negotiation-fairness-bargaining/)。

固定破平规则能把一个计分 SCF 扩成完整排序，但输出类型一旦改变，仍需重新检查每条公理。例如三位选民都投 $A\succ C\succ B$，Plurality 第一名票为 $(3,0,0)$，SCF 选出 $A$，满足“不能选 $B$”；若再按 $A>B>C$ 给零分并列排序，完整 SWF 会把 $B$ 排在 $C$ 前，违反全体选民的 $C\succ B$。这是一个 SCF 版本满足弱帕累托、但附加破平后的 SWF 不满足的实例。

**无关选项独立性**（IIA）是 SWF 的条件。若两个剖面 $P,P'$ 中每位投票者对 $x,y$ 的相对顺序完全相同，那么群体对 $x,y$ 的相对顺序也必须相同：

$$
\bigl(\forall i,\ x\succ_i y\iff x\succ'_i y\bigr)
\quad\Longrightarrow\quad
\bigl(x\mathrel{F(P)}y\iff x\mathrel{F(P')}y\bigr).
$$

用两个四选民剖面检验按 Borda 总分排序、再用固定顺序破平的 SWF：

| 剖面 | 严格选票 | Borda 分数 $(A,B,C)$ | 群体排序 |
| --- | --- | --- | --- |
| $P_1$ | $2\times A\succ B\succ C$，$2\times B\succ C\succ A$ | $(8,10,6)$ | $B\succ A\succ C$ |
| $P_2$ | $2\times A\succ C\succ B$，$2\times B\succ A\succ C$ | $(10,8,6)$ | $A\succ B\succ C$ |

在 $P_1$ 与 $P_2$ 中，每位投票者对 $A,B$ 的相对顺序逐一相同：都是两位选 $A\succ B$、两位选 $B\succ A$。Borda 群体排序却从 $B\succ A$ 翻成 $A\succ B$，所以这个 Borda SWF 违反 IIA。

这与“删除候选人 $C$”是不同操作。IIA 固定候选集 $X=\{A,B,C\}$，只比较两个剖面上每位对 $A,B$ 的顺序；删除 $C$ 则把候选集缩小为 $\{A,B\}$，并改变 Borda 的位置分值。这里删去 $C$ 后，两剖面都变成 $2\times A\succ B$ 与 $2\times B\succ A$，在两点 Borda 计分下同样是 6:6 平局。删除候选人的稳定性属于另一项收缩一致性或选择函数检验，不能用它替代固定候选集下的 IIA。

![上半图给出弱帕累托对 SCF 与 SWF 的约束；下半图用两个四选民剖面说明 Borda 群体排序会翻转，但每位选民对 A、B 的相对顺序并未改变](/figures/social-choice-weak-pareto-iia.svg)

**非独裁**排除某个固定投票者在所有剖面上决定任意一对候选的群体顺序。对满射的单值 SCF，独裁表现为无论其余选票如何，总选中同一位固定投票者的第一名。后文三种规则对投票者身份对称，在 $n\ge2$ 时都不由某一个人单独决定结果。

### 两种单调性，以及策略性误报

通常的**候选人提升单调性**要求，把已获胜的 $x$ 在若干选票中上移，同时保持其他候选之间的顺序，$x$ 仍应获胜。下文的单值选择定理采用更强的条件，常称 **Maskin 单调性**或强正关联。对每位投票者，只要求原来排在 $x$ 下方的候选在新剖面里仍排在它下方，其他候选之间允许重排。形式上写成：

$$
f(P)=x,\qquad
\{y:x\succ_i y\}\subseteq\{y:x\succ'_i y\}\quad(\text{每个 }i)
\quad\Longrightarrow\quad f(P')=x.
$$

例如从 $C\succ A\succ B$ 变到 $A\succ B\succ C$，$A$ 的下方集合扩大，但 $B,C$ 相对顺序也变了，所以这次变化属于后一个条件的检验范围。候选人提升是后一个条件所允许的特殊变化。

两种条件不能混写：

<div class="study-table-scroll" tabindex="0" role="region" aria-label="普通候选人提升单调性与强正关联的对照">

| 条件 | 对每位投票者允许的变化 | 与策略防操纵的关系 |
| --- | --- | --- |
| 普通候选人提升单调性 | 只把原赢家 $x$ 上移，其余候选相对顺序不变 | 强正关联的特例；单独使用不足以推出策略防操纵 |
| 强正关联／Maskin 单调性 | 原来在 $x$ 下方的候选仍留在其下方，其他候选允许重排 | 在全域严格偏好、满射单值 SCF 上，与策略防操纵等价；Muller–Satterthwaite 使用此条件 |

</div>

例如 Borda 满足普通候选人提升单调性，但下面的案例 2 仍可被单票误报操纵；这正说明普通提升条件与强正关联不能互换。

若一名投票者在其他选票固定时，能通过误报让新赢家在自己的**真实偏好**中严格优于原赢家，就构成可获利的操纵。策略防操纵（strategy-proofness）要求任何剖面都不存在这样的单人偏离。

验证操纵时，按以下顺序检查，不要只凭“改报后赢了”下结论：

1. 固定候选集、选民数、计分版本、平局顺序和其余选票。
2. 写下操纵者的真实排序、真诚申报时的原赢家。
3. 枚举该投票者所有可能申报（$m$ 个候选共 $m!$ 种）；若人数众多，可先按可能改变关键票或名次的排序筛选，但不能遗漏验证最终申报。
4. 用同一规则和同一平局顺序重新计算结果，并只按操纵者的**真实排序**判断新赢家是否严格优于原赢家。
5. 一个有效偏离就足以否定策略防操纵；某一剖面上没找到偏离，并不能证明规则全局满足策略防操纵。

### 投票操纵的选票剥离法

当只有一名选民可以改变申报时，先用**选票剥离**排除不可能赢的改报，不必立刻枚举全部 $m!$ 种排序：

1. 暂时去掉操纵者的原始选票，只计算其他选民形成的基础分数。
2. 在固定计分和平局顺序下，计算目标候选人从这一张选票中最多能获得的贡献，得到理论上限 $S_t^{\max}$。
3. 对每个对手，计算其在这一张选票任意改报下至少能保留的分数 $S_r^{\min}$；若计分规则使对手分数可能下降，不能直接把基础分当作下界。
4. 如果某个对手满足 $S_r^{\min}>S_t^{\max}$，或二者相等而固定破平顺序把该对手排在目标之前，则目标无法获胜，可以直接排除这一目标。
5. 只有无法用上述界排除时，才枚举操纵者的其余可能申报，逐张重新计票。

一个抽象 Plurality 例子：固定破平顺序 $A>B>C$，剥离操纵者后其余选民的第一名票为 $(0,2,1)$，目标是 $C$。Plurality 一张选票最多给目标增加 1 票，所以 $C$ 的理论上限是 2；$B$ 至少保留 2 票。即使操纵者把第一名写给 $C$，结果也只有 $B$ 与 $C$ 在 2 票处并列，而固定顺序让 $B$ 获胜，因此 $C$ 无论怎样改报都不能赢。这个方法只是剪枝工具：对 Borda、Copeland 或其他计分版本，必须按该规则重新计算单票最大贡献与对手下界。

下面三组数据分别只改一名投票者的一张选票，固定平局顺序均为 $A>B>C$：

**案例 1：Plurality，4 人。** 真诚剖面为 $1\times A\succ C\succ B$、$2\times B\succ C\succ A$、$1\times C\succ A\succ B$。第一名票数是 $(1,2,1)$，$B$ 获胜。最后一位投票者的真实偏好是 $C\succ A\succ B$，把 $CAB$ 改报为 $ABC$ 后，第一名票数变成 $(2,2,0)$；$A,B$ 并列，固定顺序选出 $A$。在真实偏好中 $A\succ B$，因此这是有利偏离。这里的平局规则参与了最终结果；若没有固定破平，改报后只得到并列。

**案例 2：Borda，3 人。** 真诚剖面为 $2\times C\succ B\succ A$、$1\times B\succ C\succ A$。按 $3,2,1$ 计分，分数为 $(A,B,C)=(3,7,8)$，$C$ 唯一获胜。该投票者真实偏好是 $B\succ C\succ A$，把 $BCA$ 改报为 $BAC$ 后，分数变为 $(4,7,7)$；$B,C$ 并列并由固定顺序选出 $B$。真实偏好中 $B\succ C$，所以严格获益。

**案例 3：Copeland，3 人。** 真诚剖面为 $ACB$、$BCA$、$CAB$。成对多数给出 $A$ 胜 $B$ 2:1、$C$ 胜 $A$ 2:1、$C$ 胜 $B$ 2:1，因此 Copeland 分数为 $(A,B,C)=(0,-2,2)$，$C$ 唯一获胜。第一位投票者真实偏好是 $A\succ C\succ B$，把 $ACB$ 改报为 $ABC$ 后，成对结果变成 $A$ 胜 $B$ 2:1、$B$ 胜 $C$ 2:1、$C$ 胜 $A$ 2:1，形成三候选循环；三人的 Copeland 分数都变成 $(0,0,0)$，固定顺序选出 $A$。由于真实偏好中 $A\succ C$，该偏离有利。

三个案例合在一起表明 Plurality、Borda 与 Copeland 都不满足策略防操纵。这是针对本文固定计分和固定破平规则的反例，不依赖任何课程题面或外部数据。

### 性质对照：证明思路与反例

把三种规则的判定分开写，可以避免把“对某个剖面结果不满意”误当成“性质不成立”：

| 性质 | Plurality | Copeland | Borda | 判定依据 |
| --- | --- | --- | --- | --- |
| 弱帕累托（SCF） | 满足 | 满足 | 满足 | 全体一致时，被压低的 $y$ 不能被选中 |
| Condorcet 准则 | 不满足 | 满足 | 不满足 | 反例／成对分数证明 |
| 非独裁（$n\ge2$） | 满足 | 满足 | 满足 | 三种规则对投票者匿名 |
| 普通候选人提升单调性 | 满足 | 满足 | 满足 | 上移赢家不会降低其分数或提高对手分数 |
| 强正关联 | 不满足 | 不满足 | 不满足 | 操纵案例与满射下的等价关系 |
| 策略防操纵 | 不满足 | 不满足 | 不满足 | 上面三个单票偏离案例 |

弱帕累托的 SCF 版本可以直接证明：若所有选票都把 $x$ 排在 $y$ 前，Plurality 中 $y$ 不可能获得第一名票，因而不会被选中；Borda 中每位选民给 $x$ 的位置分都严格高于 $y$，所以 $B(x)>B(y)$；Copeland 中 $x$ 对 $y$ 成对获胜，且凡是 $y$ 能击败的第三候选 $z$，$x$ 也能借同一批选民击败 $z$，因此 $y$ 不可能达到最高分。若把计分与固定破平直接拼成完整 SWF，还需单独检查群体排序；上面 $A\succ C\succ B$ 的三票例子说明 Plurality 的完整排序版本可能因零分并列破平而违反 SWF 弱帕累托。

Condorcet 准则的 Copeland 证明已由“Condorcet 赢家得 $m-1$ 分，其余候选至少输一场”给出。Plurality 的反例只需 7 人：$2\times A\succ C\succ B$、$3\times B\succ C\succ A$、$2\times C\succ B\succ A$。Plurality 第一名票为 $(A,B,C)=(2,3,2)$，选出 $B$；但成对比较中 $C$ 以 5:2 胜 $A$、以 4:3 胜 $B$，所以 $C$ 是唯一 Condorcet 赢家。Borda 的反例是前面 13 人剖面：$A$ 是 Condorcet 赢家，Borda 总分却由 $B$ 领先。

三种规则都对投票者编号对称：交换任意两位选民的选票，不改变任何分数或固定顺序后的赢家。因此 $n\ge2$ 时，不可能有一位固定选民在所有剖面上决定结果。上移已获胜的 $x$ 并保持其他候选相对顺序时，Plurality 中 $x$ 的第一名票只会增加或不减，Borda 中 $x$ 的位置分上升、被其超过的候选下降，Copeland 中 $x$ 的成对成绩只会改善；所以三种规则都满足普通候选人提升单调性。操纵案例则证明它们都不满足策略防操纵，结合下文的满射等价关系，也都不满足更强的 Maskin 单调性。

### 三条不可能定理分别限制什么

以下三条定理都假设候选集有限且 $|X|\ge3$，并使用所有严格偏好组成的全域：

| 定理 | 输出与附加前提 | 结论 |
| --- | --- | --- |
| Arrow | 完整、传递的群体排序 SWF；弱帕累托、IIA | 与非独裁不能同时满足 |
| Muller–Satterthwaite | 确定性满射单值 SCF；强正关联 | 规则必为独裁。弱帕累托在此定义域上可推出满射，因此可作替代前提 |
| Gibbard–Satterthwaite | 确定性满射单值 SCF；策略防操纵 | 规则必为独裁 |

满射意味着每位候选都曾在某个剖面获胜。弱帕累托在所有人一致把某候选排第一时迫使规则选它，因此推出满射。在这组严格、全域、满射、单值设定中，强正关联与策略防操纵等价，这把后两条定理连接起来；常用的候选人提升单调性更弱，不能代入这个等价关系。参见 [Muller 与 Satterthwaite（1977）](https://www.kellogg.northwestern.edu/academics-research/research/detail/1977/the-equivalence-of-strong-positive-association-and-strategy-proofness/)。

三条定理的输出对象也不同：Arrow 约束产生完整群体排序的 SWF；后两条约束只返回一个赢家的 SCF。不能把策略防操纵直接塞进 Arrow 的前提，也不能把 Arrow 的 IIA 当成后两条 SCF 定理的额外假设。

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

<details>
<summary>为什么 Borda 总分能检查漏票或权重写错？</summary>

每张严格完整选票无论怎样排名，都恰好给所有候选人贡献 $1+2+\cdots+m$ 分。因此 $n$ 位选民的总分必须是 $nm(m+1)/2$。若总分不对，应先修正漏票、重复计分或名次权重；总分正确只是必要条件，不自动证明计票逻辑全部正确。

</details>

<details>
<summary>选票剥离法什么时候能直接排除目标候选人？</summary>

只有在剥离后算出目标在任意改报下的最高可能分数，并证明某个对手即使目标用最高分仍无法追平，或在平票时按固定破平顺序仍输，才可以排除。若规则会让对手分数下降或涉及多张协调选票，不能直接套用 Plurality 的简单 +/- 计数。

</details>

## 延伸阅读

- 效用与策略性偏离的基础见[从效用到纳什均衡](/posts/game-theory-utility-nash-equilibrium/game-theory-utility-nash-equilibrium/)，机制如何改变申报激励见[混合策略与拍卖](/posts/game-theory-mixed-strategies-auctions/game-theory-mixed-strategies-auctions/)。
- [Shapley 值与 Banzhaf 指数](/posts/cooperative-games-shapley-banzhaf/cooperative-games-shapley-banzhaf/)从联盟和关键票讨论投票权力。本篇关注给定偏好后如何选出结果。
- 若参与者能给实际分配赋予效用，见[谈判机制与纳什议价解](/posts/negotiation-fairness-bargaining/negotiation-fairness-bargaining/)。
- Arrow 与 Gibbard–Satterthwaite 定理的原始论文见 [Arrow（1950）](https://doi.org/10.1086/256963)、[Gibbard（1973）](https://doi.org/10.2307/1914083) 与 [Satterthwaite（1975）](https://doi.org/10.1016/0022-0531%2875%2990050-2)。
