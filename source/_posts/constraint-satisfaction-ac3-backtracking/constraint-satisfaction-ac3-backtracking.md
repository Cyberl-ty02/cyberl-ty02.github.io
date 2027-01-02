---
title: 约束满足：MRV、前向检查与 AC-3 到底删哪边？
date: 2027-01-02 12:30:00
comments: true
toc: true
donate: false
share: true
categories: 人工智能与数学
tags:
- 人工智能基础
- 搜索算法
---

给几个变量各选一个值，并让所有约束同时成立，是排期、着色和资源分配共同面对的问题。难点不在于枚举不出来，而在于如何用最少的试探提前发现矛盾，以及每次删值时究竟删的是谁的值。

本文用四个工作坊的时段排期说明 MRV、Degree、LCV、前向检查与 AC-3，再用三点两色的三角形区分“每一条弧都局部一致”与“整张约束图存在全局解”。案例与数值均为独立构造。

<!-- more -->

## 速查与第一反应

> **速查：**选变量看剩余域，选值看邻居损失，查弧时找支持。写下有向弧 $X\to Y$，就只修订 $X$ 的域。

**看到题目的第一反应：**

1. 先列变量、域和约束；二元不等约束就是图上的边。
2. 选变量时先看最小剩余值（MRV），平局再看未赋值邻居数（Degree），最后用固定字母序。
3. 选定变量后，用 LCV 尝试让邻居剩余值总数损失最少的值；并列时按题目约定破平。
4. 查有向弧 $X\to Y$ 时，从 $X$ 中删去在 $Y$ 里找不到支持的值；不要反过来删 $Y$。
5. 若某域变空，当前分支失败；回溯时恢复本分支删除过的值。

**中英文关键词：**约束满足问题（constraint satisfaction problem, CSP）、变量（variable）、值域（domain）、约束（constraint）、最小剩余值（minimum remaining values, MRV）、度启发式（degree heuristic）、最少约束值（least constraining value, LCV）、前向检查（forward checking）、弧一致（arc consistency）、AC-3、回溯（backtracking）。

## 四个工作坊的排期模型

四场工作坊 $U,V,W,Z$ 只能排在若干时段。$U$ 和 $V$、$V$ 和 $W$、$W$ 和 $Z$ 不能同一时段。初始值域为

$$
D_U=\{1,2\},\quad
D_V=\{1,2\},\quad
D_W=\{1,2\},\quad
D_Z=\{1,2,3\}.
$$

约束是

$$
U\ne V,\qquad V\ne W,\qquad W\ne Z.
$$

约束图是一条路径 $U-V-W-Z$。它没有三角形，因此不会出现“每条弧都一致但整图无解”的环状冲突；但若把某一步的修订方向写反，仍会得到不同的中间值域。

## MRV、Degree 与 LCV 的选择顺序

**MRV（minimum remaining values）**选择合法值最少的未赋值变量。初始时 $U,V,W$ 都剩 $2$ 个值，$Z$ 剩 $3$ 个值，所以先排除 $Z$。

若 MRV 并列，**Degree 启发式**优先选择约束到更多未赋值邻居的变量：

| 变量 | 初始值域大小 | 未赋值邻居数 |
| --- | ---: | ---: |
| $U$ | 2 | 1（$V$） |
| $V$ | 2 | 2（$U,W$） |
| $W$ | 2 | 2（$V,Z$） |
| $Z$ | 3 | 1（$W$） |

MRV 候选是 $\{U,V,W\}$；按未赋值邻居数排除 $U$，剩下 $V,W$ 并列；按字母序选择 $V$。

**LCV（least constraining value）**在变量选定后，优先尝试让未赋值邻居损失最少的值。对 $V$ 试值：

- $V=1$：$U$ 删去 $1$，剩 $\{2\}$；$W$ 删去 $1$，剩 $\{2\}$。两个邻居各损失一个值，总损失为 2。
- $V=2$：$U$ 删去 $2$，剩 $\{1\}$；$W$ 删去 $2$，剩 $\{1\}$。总损失同样为 2。

两种值造成相同的邻居损失，LCV 平局，按数字升序先试 $V=1$。这里 MRV 决定“先选谁”，LCV 决定“给已选变量先试哪个值”，两者不是同一个量。

## 前向检查：指定 V=1 后

一步前向检查只处理当前赋值变量的直接邻居，删去与已赋值冲突的值：

<div class="study-table-scroll" tabindex="0" role="region" aria-label="指定 V=1 后的前向检查与弧修订">

| 步骤 | $U$ | $V$ | $W$ | $Z$ |
| --- | --- | --- | --- | --- |
| 指定 $V=1$ | $\{1,2\}$ | $\{1\}$ | $\{1,2\}$ | $\{1,2,3\}$ |
| 一步前向检查 | $\{2\}$ | $\{1\}$ | $\{2\}$ | $\{1,2,3\}$ |
| 继续修订 $Z\to W$ | $\{2\}$ | $\{1\}$ | $\{2\}$ | $\{1,3\}$ |

</div>

前向检查后没有空域，但 $Z$ 还没有被直接邻居的进一步缩小重新检查。现在 $W=\{2\}$，$Z$ 中哪些值能在 $W$ 中找到异值支持？

- $Z=2$：需要 $W\ne2$，但 $W$ 只有 $\{2\}$，没有支持，删去。
- $Z=1$：$W=2$ 与它不同，有支持，保留。
- $Z=3$：$W=2$ 与它不同，有支持，保留。

于是 $D_Z$ 从 $\{1,2,3\}$ 变成 $\{1,3\}$。这里写出的有向弧是 $Z\to W$，只修订 $Z$ 的域。

## 修订弧时到底删哪一边

约定有向弧 $X\to Y$ 表示“用 $Y$ 的支持修订 $X$”。因此 $X\to Y$ 删除的是 $X$ 的值，不是 $Y$ 的值。若 $X$ 的某个值 $x$ 在 $D_Y$ 中找不到满足约束的 $y$，就删去 $x$。

在本题的 $W\ne Z$ 上：

- 修订 $Z\to W$：固定 $W=\{2\}$，检查 $Z$ 的每个值。$Z=2$ 找不到 $W\ne2$，所以删 $Z=2$；结果 $D_Z=\{1,3\}$。
- 若改为先修订 $W\to Z$：固定 $Z=\{1,2,3\}$，检查 $W$。$W=2$ 可由 $Z=1$ 或 $Z=3$ 支持，所以 $W$ 不删值。

固定点可能相同，但单步修订的中间结果取决于方向。若 $X$ 缩小了，就要把其他邻居指向 $X$ 的弧重新入队：例如 $Z\to W$ 使 $Z$ 缩小后，$W\to Z$ 需要重新检查，因为 $W$ 现在可能失去原本由 $Z$ 提供的支持。

## AC-3 的队列过程

AC-3 把所有有向弧放入队列，反复修订，直到队列为空或某个值域变空。伪代码如下：

```text
function AC3(domains, constraints):
  queue ← all directed arcs (X, Y) for every binary constraint between X and Y
  while queue is not empty:
    (X, Y) ← dequeue(queue)
    if REVISE(domains, X, Y) is true:
      if domains[X] is empty:
        return failure
      for each neighbor Z of X with Z ≠ Y:
        enqueue(queue, (Z, X))
  return domains

function REVISE(domains, X, Y):
  revised ← false
  for each value x in domains[X]:
    if no value y in domains[Y] satisfies constraint(X, Y):
      remove x from domains[X]
      revised ← true
  return revised
```

伪代码中的 `(X, Y)` 就是有向弧 $X\to Y$，`REVISE` 删的是 `domains[X]` 中的值。若 `domains[X]` 变空，立即报告失败；否则只把“其他邻居 $Z$ 指向 $X$”的弧重新入队，因为 $X$ 缩小后，$Z$ 可能失去支持。

继续本题 $V=1$ 的轨迹：

1. 前向检查后 $D_U=\{2\}$、$D_V=\{1\}$、$D_W=\{2\}$、$D_Z=\{1,2,3\}$。
2. 由于 $W$ 从 $\{1,2\}$ 缩为 $\{2\}$，重新检查 $V\to W$ 与 $Z\to W$。前者中 $V=1$ 有支持，不变；后者删去 $Z=2$，得到 $D_Z=\{1,3\}$。
3. 因为 $Z$ 缩小，重新检查 $W\to Z$。$W=2$ 可由 $Z=1$ 或 $Z=3$ 支持，保持不变。
4. 队列为空且没有空域。此时满足全部约束的完整排期有多少？由于 $V=1$ 强制 $U=2$、$W=2$，而 $Z$ 可选 $1$ 或 $3$，恰有两组解：

$$
(U,V,W,Z)=(2,1,2,1)\quad\text{或}\quad(2,1,2,3).
$$

回溯搜索时，若继续给 $Z$ 赋值并发现冲突，要恢复本分支删去的值。实现上通常用值域快照或 trail 记录每次删值；恢复的是搜索开始时保存的域，不是把整个问题重置为“无解”。

## 前向检查与 AC-3 不是同一强度

| 方法 | 什么时候删值 | 传播范围 | 代价与边界 |
| --- | --- | --- | --- |
| 一步前向检查 | 变量赋值后 | 只检查该变量的直接邻居 | 便宜，但可能留下尚未传播的冲突 |
| AC-3 | 队列中每条被检查的弧 | 反复传播直到固定点 | 更强，但每轮要维护队列与修订 |
| 回溯搜索 | 搜索出现冲突时 | 回退到上一个分支 | 解决全局选择；局部一致不等于全局可解 |

对树形二元 CSP，若 AC-3 后所有值域非空，则可以从叶向根取支持并得到全局解；对含环的约束图，这个保证一般失效。下面的三角形就是最小反例。

## 所有弧都一致为什么仍可能无解

考虑三个变量 $A,B,C$，每个值域都是 $\{\text{红},\text{蓝}\}$，要求三条边上的相邻变量不同：

$$
A\ne B,\qquad B\ne C,\qquad C\ne A.
$$

对每条有向弧 $X\to Y$，无论 $X$ 取红还是蓝，$Y$ 都有另一个颜色作为支持，所以每条弧都满足弧一致。可是给三个变量染两种颜色时，至少有两个变量同色；三角形的任意两点都相邻，必然违反一条边。枚举全部 $2^3=8$ 种赋值也会发现，没有一种同时满足三条不等式。

因此，“每条弧都有支持”只是局部一致性：它保证每个单值在相邻域中有搭档，却不保证这些搭档能同时拼成一个全局赋值。弧一致是剪枝工具，不是全局可解性的充分证明。

![约束满足图：V=1 后前向检查缩小 U 与 W，弧 Z 到 W 删除 Z=2 留下 1 和 3；下方三点两色三角形每条弧有支持但没有全局解](/figures/csp-ac3-domain-revision.svg)

英文结论句：

> A value is removed only if it has no supporting value in the neighbouring domain.

## 纸笔模板与常见错误

**纸笔计算模板：**

1. 画约束图，在每个变量旁写下初始值域。
2. 用 MRV 选变量；并列时数未赋值邻居数，再用题目给定顺序破平。
3. 对已选变量逐个候选值计算“邻居删去多少值”；LCV 选损失最少者。
4. 赋值后做一步前向检查，写下新值域；再按 AC-3 队列检查受影响的弧。
5. 每查一条弧，明确写“修订 $X$，支持来自 $Y$”，并只删 $X$ 的值。
6. 空域则回溯并恢复值域；否则继续检查是否有全局赋值，不能只看每弧都有支持就停止。

**常见错误：**

- 把 MRV 和 Degree 混在一起：MRV 看域大小，Degree 只在 MRV 并列时看邻居数。
- 把 LCV 当作“给变量选最大收益”，忘记要看它让未赋值邻居损失多少。
- 把 $X\to Y$ 理解成删 $Y$ 的值，或修订 $X$ 后忘记重新入队其他邻居指向 $X$ 的弧。
- 只做一步前向检查，就宣称已完成全部弧一致性传播。
- 用“每条弧都一致”推出“整图一定可解”；三角两色就是反例。
- 回溯时只撤销赋值，不恢复本分支删掉的值。

## 英文简答示范

> Forward checking removes conflicting values from the neighbours of the newly assigned variable, whereas AC-3 repeatedly revises domains until every arc is consistent. When revising an arc $(X,Y)$, only values in the domain of $X$ are removed if they have no supporting value in the domain of $Y$. Arc consistency is necessary but not sufficient for a global solution: a triangle requiring three different colours on two-colour domains is arc-consistent yet unsatisfiable.

若只回答修订方向：

> The revision of $(X,Y)$ deletes values from $X$, not from $Y$, because $Y$ is being used as the supporting domain for $X$.

## 快速自检

<details>
<summary>为什么 MRV 先选 U、V、W 中的变量，却最终先选 V？</summary>

$U,V,W$ 的域大小都为 2，$Z$ 为 3，所以 MRV 先排除 $Z$。在 $U,V,W$ 中，$U$ 只有一个未赋值邻居，$V,W$ 各有两个，Degree 排除 $U$；$V,W$ 仍并列，按字母序选 $V$。

</details>

<details>
<summary>为什么修订有向弧 Z 到 W 时删除 Z 的值，而不是 W 的值？</summary>

有向弧 $Z\to W$ 的约定是“用 $W$ 修订 $Z$”。$Z=2$ 要求 $W\ne2$，但 $W$ 只有 $\{2\}$，所以 $Z=2$ 没有支持，被删去；$W=2$ 本身仍可由 $Z=1$ 或 $Z=3$ 支持。

</details>

<details>
<summary>为什么三角形两色时每条弧都有支持，却无解？</summary>

相邻变量的值域都有另一个颜色，所以每个单值都能找到局部支持；但三个顶点只用两种颜色时必有两个同色，而三角形任意两点相邻，必违反一条不等约束。局部支持无法同时兼容。

</details>

<details>
<summary>前向检查与 AC-3 的核心区别是什么？</summary>

一步前向检查只在赋值后检查直接邻居；AC-3 用队列反复修订，直到每条弧都一致或发现空域。两者的传播强度和代价不同，不能把一次前向检查当作完整弧一致性。

</details>

## 延伸阅读

- [状态空间与启发式搜索](/posts/ai-search-reasoning-notes/ai-search-reasoning-notes/)：比较 CSP 的变量赋值搜索与图搜索的前沿维护。
- [局部搜索与最优化](/posts/local-search-optimization-notes/local-search-optimization-notes/)：比较从完整但可能冲突的赋值出发的 min-conflicts 与回溯搜索。
- [Poole 与 Mackworth：约束满足问题](https://artint.info/3e/html/ArtInt3e.Ch4.html)：查阅 AC-3、前向检查、MRV、LCV 与树形 CSP 的一般讨论。

本文的四工作坊排期、逐弧修订与三角两色反例均为独立构造与核算，不来自任何课程题面或私人记录。
