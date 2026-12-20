---
title: 从 Minimax 到 Alpha–Beta：博弈树、剪枝与返回值的边界
comments: true
toc: true
donate: false
share: true
date: 2026-11-18 01:48:56
categories: 人工智能与数学
tags:
- 人工智能基础
- 搜索算法
- 博弈论

---

一个剪枝节点返回 9，完整搜索却得到 12，算法一定算错了吗？如果这个 9 只承诺“真实值至少为 9”，而父节点已经有更低的选择，它仍然足够支持正确决策。

本文独立构造一棵小博弈树，同时记录完整 Minimax 值、Alpha–Beta 的继承窗口、访问次序与实际返回值。理解剪枝的关键，是把真实值、当前已见值和上下界分开。

<!-- more -->

## 从谁的视角定义值

模型限定为确定性、双人零和、完全信息、轮流行动的有限博弈。所有叶值都从 MAX 的视角定义；MIN 要让同一个数值尽量小。若写双方效用，可取 $(u,-u)$，不能在 MIN 层突然改成最小化它自己的收益。

对状态 $s$，设 $\operatorname{Succ}(s)$ 是合法后继，终局效用为 $U(s)$。下式的最大、最小值均在 $t\in\operatorname{Succ}(s)$ 上取得。Minimax 的真实值为：

$$
V(s)=
\begin{cases}
U(s),&\text{终局},\\
\max_t V(t),&\text{MAX},\\
\min_t V(t),&\text{MIN}.
\end{cases}
$$

根深度为 0；经过一条行动边叫一个 ply。若两人各行动一次，一般是两个 ply。本文“深度 3”指从根到最多三条行动边，不是双方各走三次。

有限且完整的树可自底向上精确计算。带循环的实际游戏图还需要终止、重复局面或和棋规则，不能不经处理无限递归。一般模型和评估函数可参照[Minimax 与 Alpha–Beta](https://inst.eecs.berkeley.edu/~cs188/textbook/games/minimax.html)。

## 先把完整树算清楚

以下字母表示非终局节点，数字表示终局效用。按从左到右的顺序访问；深度为 2 的某些位置已经终局，另一个分支还要继续一步：

![完整树的七个终局和内部 Minimax 值。根节点 Z 选 R，值为 8](/figures/minimax-full-tree.svg)

完整递归访问七个叶子，节点值为：

| 节点 | 完整计算 |
| --- | --- |
| $L$ | $\min(6,7)=6$ |
| $X$ | $\max(9,12)=12$ |
| $R$ | $\min(8,12)=8$ |
| $M$ | $\min(4,3)=3$ |
| $Z$ | $\max(6,8,3)=8$ |

因此 MAX 在根选 $R$。完整树的真实值不会因为遍历先后而变化；先后改变的是我们何时已掌握足够的信息。

## 窗口不是节点的完整答案

Alpha–Beta 在递归中携带窗口 $(\alpha,\beta)$。它记录当前路径上已知的替代选择形成的限制：MAX 已有的保证与 MIN 已有的限制。它们是搜索上下文，不是“当前节点真实值必然位于窗口内”的断言；节点也可能 fail-high 或 fail-low。

当前 MAX 节点已访问子节点的最大返回值记为 $v$，初始为 $-\infty$；MIN 用已见最小值，初始为 $+\infty$。MAX 更新 $\alpha\leftarrow\max(\alpha,v)$，MIN 更新 $\beta\leftarrow\min(\beta,v)$。当 $\alpha\ge\beta$ 时，不需要再搜索余下兄弟。

本文采用 **fail-soft**：截断时返回当前 $v$，允许超出入口窗口。另一种 fail-hard 实现可能返回窗口边界；不能拿一种伪代码的期望数值去判断另一种实现是否正确。

核心过程可以写成下面的伪代码；先检查终局，节点类型由状态决定：

```python
def search(s, alpha, beta):
    if terminal(s):
        return utility(s)
    if is_max(s):
        v = -infinity
        for child in children(s):
            v = max(v, search(child, alpha, beta))
            alpha = max(alpha, v)
            if alpha >= beta:
                break
    else:
        v = infinity
        for child in children(s):
            v = min(v, search(child, alpha, beta))
            beta = min(beta, v)
            if alpha >= beta:
                break
    return v
```

根以 $(-\infty,+\infty)$ 开始。真实实现还要记录最佳行动，以及入口窗口用于判别结果类型；这里先聚焦数值。

## 同一棵树的逐步搜索

先搜 $L$。它继承无限窗口，两叶都访问，返回 6；根把 $\alpha$ 更新为 6。进入 $R$ 时，窗口是 $(6,+\infty)$。

| 位置 | 已见信息与动作 |
| --- | --- |
| $R$ 的第一叶 | 得到 8；$v=8,\beta=8$ |
| 进入 $X$ | 继承窗口 $(6,8)$ |
| $X$ 的第一叶 | 得到 9；$v=9,\alpha=9$ |
| $X$ 截断 | $9\ge8$，跳过叶 12，返回 9 |
| 回到 $R$ | $v=\min(8,9)=8$，返回 8 |
| 回到根 | 根 $\alpha=8$，当前最优为 $R$ |

$X$ 是 MAX 节点，只看到 9，能说的是真实值至少为 9。它的完整值实际上是 12。入口的 $\beta=8$ 来自上方 MIN 已有的 8：不管 $X$ 以后升到 9、12 或更大，$R$ 都会选已见的 8。因而这里是 MAX 的 **β 截断**。

接下来进入 $M$，继承窗口 $(8,+\infty)$。第一叶是 4，使 $v=4,\beta=4$，满足 $8\ge4$，跳过最后的 3，返回 4。这是 MIN 的 **α 截断**。

$M$ 的完整值是 3，返回 4 只是上界。根已经有 8，所以即使 $M$ 的真实值继续变小，也不会改变选择。这里上下两种界都出现了：

| 节点 | 本次返回 | 完整值 | 本次信息 |
| --- | --- | --- | --- |
| $X$ | 9 | 12 | 下界 |
| $R$ | 8 | 8 | 精确值 |
| $M$ | 4 | 3 | 上界 |
| $Z$ | 8 | 8 | 精确值 |

实际访问叶序为 $6,7,8,9,4$，共五次叶评估，比完整递归少两次。根值和根行动仍然正确。不可把所有子节点返回值都回填为“已算出的精确 Minimax 值”。

<details data-study-visual="alpha-beta">
<summary>
<span class="study-summary-icon" aria-hidden="true">⚙</span>
<span class="study-summary-copy"><span class="study-summary-eyebrow">可交互演示</span><span class="study-summary-title">逐步检查 Alpha–Beta 搜索</span></span>
<span class="study-summary-action" aria-hidden="true"></span>
</summary>
<p>默认按 L、R、M 搜索。逐步展开可观察窗口、叶评估及截断后的上下界。</p>
</details>

## 换序后，真实值不变，工作量可以变

保持各子树内部顺序，只把根的访问顺序改为 $R,L,M$：

1. $R$ 先看 8，再进入 $X$。此时 $X$ 的入口窗口为 $(-\infty,8)$，看 9 即可跳过 12；$R$ 返回 8。
2. 根已经有 $\alpha=8$。$L$ 看第一叶 6 后截断，跳过 7，返回上界 6。
3. $M$ 看第一叶 4 后截断，跳过 3，返回上界 4。

访问叶序变成 $8,9,6,4$，共四次，根仍选择 $R$，值为 8。这就是 move ordering 的作用：更早遇到有用的选择，可以更早形成紧的窗口。

本例的四次不是所有排序的统一结果，也不是一般复杂度。最大分支数为 $b$、最大深度为 $m$ 的规则树中，Minimax 的时间为 $O(b^m)$；Alpha–Beta 最坏仍是这个量级，理想排序下常见分析可到 $O(b^{m/2})$。不规则树、终局深度差异和实际排序成本都需要另计。

### Alpha–Beta 考场速查

| 检查项 | 正确写法 | 常见错误 |
| --- | --- | --- |
| MAX 更新 | $\alpha\leftarrow\max(\alpha,v)$ | 把 MAX 的保证写成下界以外的东西 |
| MIN 更新 | $\beta\leftarrow\min(\beta,v)$ | 把 MIN 的约束方向写反 |
| 截断条件 | $\alpha\ge\beta$ 时停止搜索余下兄弟 | 只写 $>$，漏掉相等已足够截断 |
| fail-soft | 截断时返回当前 $v$，结果可能超出入口窗口 | 把局部返回值直接当成真实 Minimax 值 |
| 换序 | 真实根值不变，访问叶数可减少 | 把一次剪枝结果当成所有输入的统一加速 |

窗口记录搜索上下文，不是“当前节点的完整值一定落在窗口内”。只有回到根或未截断的精确计算，才可把返回值当作根问题的完整答案；中间节点返回值必须结合入口窗口解释为精确值、下界或上界。搜索顺序影响窗口收紧速度；当排序理想且满足规则树假设时，常见分析可达到 $O(b^{m/2})$，但排序本身也耗费计算。

### 满足截断条件，不代表省下了叶子

另看一个只有一个终局子节点、入口窗口为 $(-\infty,8)$ 的 MAX 节点。唯一叶值为 9；访问它后确实满足 $\alpha\ge\beta$，但已经没有下一个子节点，实际节省评估数为 0。

因此日志应分别统计“触发截断条件”和“跳过的未访问子节点”。本文主树的 $X$、$M$ 各有一个尚未访问的叶，才真实节省了两次。不能仅凭 `break` 执行次数宣称加速比例。

## 深度截断后，精确的是哪棵树

实际搜索常在非终局位置达到深度上限，用评估函数 $e(s)$ 代替完整未来的真实效用。应先检查是否终局，再检查剩余深度是否为 0；否则可能拿启发式覆盖已经确定的胜负。

Alpha–Beta 与 Minimax 在相同截断深度、相同叶评估、相同游戏模型下，应得到同一个截断树根值。这保证相对于截断树的计算正确，不保证评估等于完整游戏的真实值。

一个独立的尺度错误例子：根有两个选择，$W$ 已经终局获胜，记效用 1；$H$ 是非终局，评估器却给出 20。最大化数值会选择 $H$，即使继续展开会发现其所有后续都输、真实效用为 $-1$。

若胜负优先，可以令终局赢、和、输分别为 $1,0,-1$，并把非终局估计限制在 $(-1,1)$；或者用明确的词典序评分。这能避免一个非终局估计压过已知胜局，但没有解决估计本身可能误判，也没有保证能识别所有胜局或和局。

视野效应（horizon effect）是另一类问题。例如非终局 $H$ 在当前截断层看似不错，强制失败却恰在下一层。继续向前搜索或对战术不稳定局面延伸搜索，可能缓解它；单纯统一评分尺度不能消除所有深度限制。

## 搜索树与重复局面

不同动作序列可能到达相同局面，称为 transposition。树中是多个节点，游戏图中可能是一个状态；是否真是同一状态，还要包含轮到谁、重复规则计数及其他影响合法行动或收益的信息。

置换表不仅存一个数值，还需区分精确值、下界和上界，并记录相应搜索深度。本文的 $X$ 返回 9，不能缓存成“精确值 9”，然后在另一条更宽窗口的路径中直接当作完整答案。较浅深度的估计也不能无条件替代较深搜索。

这与[状态空间搜索中的节点重开](/posts/ai-search-reasoning-notes/ai-search-reasoning-notes/)有相似的记账需求，但保证不同：A* 关注累计路径代价，Alpha–Beta 关注对抗选择下的值和界。[策略式博弈](/posts/strategic-games-nash-equilibrium/strategic-games-nash-equilibrium/)中的一般双方收益，也不能不经零和假设直接塞进单一 MAX/MIN 标量模型。

## 独立复核与延伸阅读

完整树先用无剪枝递归求值，再用明确的 fail-soft 实现运行两种根顺序；另外枚举各节点叶值、检查返回界的方向。结果分别为完整七叶、默认剪枝五叶、换序四叶，三种根值均为 8。单叶案例独立记录条件触发一次、节省零次。

- [Minimax、Alpha–Beta 与评估函数](https://inst.eecs.berkeley.edu/~cs188/textbook/games/minimax.html)。
- [对抗搜索与剪枝的公开讲义](https://inst.eecs.berkeley.edu/~cs188/fa23/assets/notes/cs188-fa23-note06.pdf)。

本文树结构、叶值、访问次序及尺度错误案例均为独立设计。对一个返回值，先问它承诺的是精确答案还是一个界，再判断它是否足以支持父节点的决策。

## 快速复习

<details>
<summary>Alpha–Beta 返回值一定是真实 Minimax 值吗？</summary>

在完整搜索、正确窗口和无缺陷实现的条件下，根值应与 Minimax 相同。节点调用的返回区间、置换表缓存或 fail-soft 日志却可能只是界，不能脱离窗口把局部返回数当作精确值。

</details>

<details>
<summary>改变子节点顺序会改变正确结果还是只改变访问叶数？</summary>

对同一棵完整树，正确实现下的根值不变；搜索顺序主要影响窗口收紧速度与实际访问的叶节点数。剪枝条件被触发也可能没有真正省下节点。

</details>

<details>
<summary>为什么 MAX 节点可能返回一个高于入口 $\beta$ 的数？</summary>

在 fail-soft 实现中，MAX 节点找到第一个就足以触发 $\alpha\ge\beta$ 的子节点时，会返回已经看到的当前最大值；这个数说明真实值至少这么大，但可能高于父节点窗口上界。若把该返回值当成精确值，就会丢失“它只是下界”的信息。

</details>

<details>
<summary>深度截断后的搜索值为什么仍可能与真实游戏值不同？</summary>

深度截断把非终局节点替换成评估函数 $e(s)$，所以算法精确计算的是“这棵截断树”的 Minimax 值。评估函数可能误判未来胜负，也可能只看有限视野而忽略下一层强制失败；这与 Alpha–Beta 在同一截断树上算错是两类不同问题。

</details>

## 系列阅读导航

AI 基础知识系列可按以下顺序阅读，各篇也可独立查阅：

1. [状态空间与搜索](/posts/ai-search-reasoning-notes/ai-search-reasoning-notes/)
2. [局部搜索与遗传算法](/posts/local-search-optimization-notes/local-search-optimization-notes/)
3. [策略式博弈与纳什均衡](/posts/strategic-games-nash-equilibrium/strategic-games-nash-equilibrium/)
4. **Minimax 与剪枝（本文）**
5. [命题逻辑与归结反证](/posts/propositional-logic-resolution/propositional-logic-resolution/)
