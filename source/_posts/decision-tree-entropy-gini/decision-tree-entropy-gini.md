---
title: 人工智能基础：决策树、信息熵与递归划分
date: 2026-11-30 02:32:12
comments: true
toc: true
donate: false
share: true
categories: 人工智能与数学
tags:
- 人工智能基础
- 机器学习

---

决策树像一串连续的“如果……那么……”，但树的质量不来自分支数量，而来自每次划分是否让子节点更接近单一类别。若只看训练样本能否被完全分开，模型甚至可以把噪声逐条记住；因此还需要区分不纯度、增益、停止条件和泛化能力。

本文构造一份 13 条记录的虚拟文献归档数据，逐步比较信息熵（Shannon entropy）与 Gini 不纯度（Gini impurity），展示 ID3 式贪心生长、CART 的二叉划分视角、零增益 XOR 反例和剪枝边界。数据、计算和树结构均为独立设计。

<!-- more -->

> **计算流程：** parent impurity → weighted child impurity → information gain（先算子节点，再按样本比例汇总）。

## 决策树在递归地做什么

分类决策树（decision tree）从整个训练集出发，选择一个特征把样本送到互斥的子节点，并在子节点重复同一过程。停止后，叶节点根据落入其中的训练标签给出预测。

一次划分至少涉及四个对象：

| 对象 | 本问中的作用 |
| --- | --- |
| 节点样本集 $S$ | 当前还没有被此前分支排除的样本 |
| 候选特征 $A$ | 下一步可以用来分支的信息 |
| 子节点 $S_v$ | 满足 $A=v$ 的样本子集 |
| 叶节点标签 | 停止后按固定规则从标签中选出 |

节点“纯”（pure）表示其中只有一个类别。类别混合并不必然意味着树失效，只说明当前节点仍保留不确定性。决策树算法把“怎样减少这种不确定性”转化为一个可比较的划分分数。

## 信息熵如何度量类别不确定性

设节点 $S$ 中类别 $c$ 的比例为 $p_c$。Shannon 熵定义为

$$
H(S)=-\sum_{c\in\mathcal C}p_c\log_2 p_c.
$$

约定 $0\log_2 0=0$。这是

$$
\lim_{p\to0^+}p\log_2p=0
$$

的极限约定，并不意味着 $\log_2 0=0$；零概率项没有直接取对数。

对二分类，令正类比例为 $p$，则

$$
\begin{aligned}
H(p)&=-p\log_2p\\
&\quad-(1-p)\log_2(1-p).
\end{aligned}
$$

纯节点 $p=0$ 或 $p=1$ 的熵为 0；$p=1/2$ 时熵最大，为 1 bit。类别数为 $K$ 时，均匀分布给出最大熵 $\log_2K$。

## Gini 不纯度如何度量随机抽签错误率

对于同一类别比例 $p_c$，Gini 不纯度取

$$
\operatorname{Gini}(S)=1-\sum_{c\in\mathcal C}p_c^2.
$$

若从节点中按类别比例随机抽取两个标签（有放回），它们属于不同类别的概率正是这个量。二分类时

$$
\begin{aligned}
\operatorname{Gini}(p)
&=1-p^2-(1-p)^2\\
&=2p(1-p).
\end{aligned}
$$

纯节点的 Gini 为 0，二分类在 $p=1/2$ 时最大为 $1/2$；$K$ 类均匀分布的值为 $(K-1)/K$。熵和 Gini 都偏向更纯的子节点，但二者的数值尺度和更新方式不同。

![二分类熵和 Gini 曲线在 p=0.5 时分别达到 1 和 0.5](/figures/binary-impurity.svg)

<details data-study-visual="entropy">
<summary>
<span class="study-summary-icon" aria-hidden="true">⚙</span>
<span class="study-summary-copy"><span class="study-summary-eyebrow">可交互演示</span><span class="study-summary-title">比较熵与 Gini 不纯度</span></span>
<span class="study-summary-action" aria-hidden="true"></span>
</summary>
<p>默认正负例各半。两条曲线在 p=0 和 p=1 时为零。</p>
</details>

## 原始案例：虚拟文献归档数据

类别 $P$ 表示“长期保存”，$S$ 表示“进入普通书架”。三项特征为：

- `era`：`old`（旧年代）或 `new`（新年代）；
- `carrier`：`paper`（纸质）或 `digital`（数字载体）；
- `content`：`catalog`（目录）或 `essay`（论述纪录）。

| 编号 | `era` | `carrier` | `content` | 标签 |
| --- | --- | --- | --- | --- |
| p1 | old | paper | catalog | $P$ |
| p2 | old | paper | catalog | $P$ |
| p3 | old | paper | essay | $P$ |
| p4 | old | paper | essay | $P$ |
| p5 | new | paper | catalog | $S$ |
| p6 | new | paper | catalog | $S$ |
| p7 | new | paper | essay | $P$ |
| p8 | new | paper | essay | $P$ |
| d9 | old | digital | catalog | $P$ |
| d10 | old | digital | catalog | $P$ |
| d11 | old | digital | essay | $P$ |
| d12 | new | digital | catalog | $S$ |
| d13 | new | digital | essay | $S$ |

根节点共有 9 个 $P$ 和 4 个 $S$。因此

$$
\begin{aligned}
H(S_{\mathrm{root}})&=-\frac9{13}\log_2\frac9{13}\\
&\quad-\frac4{13}\log_2\frac4{13}\\
&\approx0.8905.
\end{aligned}
$$

$$
\begin{aligned}
\operatorname{Gini}(S_{\mathrm{root}})
&=1-\left(\frac9{13}\right)^2\\
&\quad-\left(\frac4{13}\right)^2\\
&=\frac{72}{169}.
\end{aligned}
$$

`catalog` 与 `essay` 是特征的**取值**；某个子节点内部的类别比例，以“该子节点当前样本数”为分母。例如 `era=new` 中有 2 个 $P$、4 个 $S$，所以其内部比例为 $1/3$ 和 $2/3$，并非使用根节点的 13 作分母。

## 增益先算子节点，再按父节点权重汇总

按属性 $A$ 划分为子集 $S_v$ 后，加权子节点熵为

$$
\begin{aligned}
H(S\mid A)
&=\sum_v\frac{|S_v|}{|S|}H(S_v).
\end{aligned}
$$

其中 $v$ 遍历属性 $A$ 的所有取值。信息增益（information gain）是

$$
\operatorname{IG}(S,A)=H(S)-H(S\mid A).
$$

同理，Gini 增益为

$$
\begin{aligned}
g(S)&=\operatorname{Gini}(S),\\
\Delta_G(S,A)&=g(S)\\
&\quad-\sum_v\frac{|S_v|}{|S|}g(S_v).
\end{aligned}
$$

其中 $g(S)$ 是 Gini 不纯度、$\Delta_G$ 是 Gini 增益的简写。权重 $\frac{|S_v|}{|S|}$ 使用**父节点**总样本数，内部类别比例才使用各子节点样本数。两个分母回答不同问题，不能混用。

对三个候选属性分别计算，结果如下：

- **`era`**：old 为 $7P$，new 为 $2P,4S$；信息增益 $0.4667$，Gini 增益 $112/507\approx0.2209$。
- **`carrier`**：paper 为 $6P,2S$，digital 为 $3P,2S$；信息增益 $0.0178$，Gini 增益 $9/845\approx0.0107$。
- **`content`**：catalog 为 $4P,3S$，essay 为 $5P,1S$；信息增益 $0.0600$，Gini 增益 $121/3549\approx0.0341$。

在这个特定数据上，两种指标都选择 `era`。不能因此宣称熵与 Gini 永远选出相同属性；它们对分布变化的敏感程度不同，完全可能产生不同排序。

## ID3 的贪心选择与递归生长

ID3 的基本流程可以写成：

```text
build(S, available_features):
    if S is pure:
        return leaf(label(S))
    if available_features is empty:
        majority ← most frequent label in S
        if majority is unique:
            return leaf(majority)
        return leaf(tie_break(labels_tied_for_most_frequent(S)))

    A ← feature maximizing information_gain(S, A)
    node ← new internal node(A)
    for each value v observed in S:
        Sv ← records in S with A = v
        node.child(v) ← build(Sv, available_features - {A})
    return node
```

当特征耗尽时，先选择当前节点样本的多数类；只有多个类别票数相同，才调用预先声明的 tie-breaking rule。循环也只需遍历当前节点实际出现的属性取值，因此不会为了一个未出现的值创建空子节点。预测阶段若遇到训练时未见过的属性值，可以按实现约定把样本送到最常见的分支，或直接回退到当前节点多数类；这个策略必须与训练和验证流程保持一致。

本例根节点选择 `era`：

1. `era=old` 时 7 条记录全部为 $P$，立即形成纯叶；
2. `era=new` 时得到 2 个 $P$、4 个 $S$，继续在剩余属性中比较；
3. 在 `era=new` 内，`content` 的信息增益约为 $0.4591$，高于 `carrier` 的约 $0.2516$，所以第二层选择 `content`；
4. `content=catalog` 的三条均为 $S$，`content=essay` 的三条为 2 个 $P$、1 个 $S$；
5. 对 `content=essay` 子节点，`carrier=paper` 的 2 条均为 $P$，`carrier=digital` 的 1 条为 $S$，因此形成纯叶。

令 $H(n_P,n_S)$ 表示一个含 $n_P$ 个 $P$、$n_S$ 个 $S$ 的节点熵。`era=new` 节点自身有

$$
\begin{aligned}
H(2P,4S)
&=-\frac13\log_2\frac13\\
&\quad-\frac23\log_2\frac23\\
&\approx0.9183.
\end{aligned}
$$

以下用 $S_N$ 简写 `era=new` 节点，用 `car`、`con` 分别简写 `carrier`、`content`，并令 $H_c=H(S_N\mid\mathrm{car})$、$H_t=H(S_N\mid\mathrm{con})$，$I_c=\operatorname{IG}(S_N,\mathrm{car})$、$I_t=\operatorname{IG}(S_N,\mathrm{con})$。若用 `carrier` 划分，`paper` 子节点为 $2P,2S$，`digital` 子节点为 $0P,2S$，所以

$$
\begin{aligned}
H_c
&=\frac46H(2P,2S)\\
&\quad+\frac26H(0P,2S)\\
&=\frac23,\\
I_c
&\approx0.9183\\
&\quad-\frac23\\
&\approx0.2516.
\end{aligned}
$$

若用 `content` 划分，`catalog` 子节点为 $0P,3S$，`essay` 子节点为 $2P,1S$，所以

$$
\begin{aligned}
H_t
&=\frac36H(0P,3S)\\
&\quad+\frac36H(2P,1S)\\
&\approx0.4591,\\
I_t
&\approx0.9183\\
&\quad-0.4591\\
&\approx0.4591.
\end{aligned}
$$

这正是第二种划分在该子节点被选中的计算依据。

完整树可写成：

![文献归档 ID3 树：era=new 先按 content 划分，essay 再按 carrier 划分](/figures/id3-archive-tree.svg)

若改用 `carrier` 划分，并在 `era=new, carrier=paper` 时提前停止，该节点有 2 个 $P$、2 个 $S$。此时必须声明 tie-breaking convention，例如“票数相同取字典序较小类别”或业务规则优先 $P$。树分裂与最终标签平票是两层不同规则。

“零信息增益就停止”不是所有 ID3 实现都采用的统一停止条件。实现可能有最小样本数、最大深度、特征耗尽、增益阈值等不同策略；应描述具体约定，而非把一种实现当成理论定义。

## CART 使用二叉划分

CART 分类树通常每一步把父节点分成两个互斥子集，并选择使 Gini 不纯度下降最大的二划分。若特征只有两个取值，按该属性划分自然就是二分；若有多取值或连续值，CART 仍需选择一个二分阈值或类别子集，而不是一次生成任意多个分支。

本文的 `era=old / new` 恰好可形成一个二叉划分，其 Gini 增益为

$$
\frac{112}{507}\approx0.2209.
$$

普通多分支 Gini 计算与 CART 的“每个内部节点最多两个子节点”是不同规则。CART 可以在后续节点继续使用同一特征的不同二分，ID3 式多分支生长通常会把已经用于划分的属性从候选集中移除。

不纯度下降只是局部贪心分数。它不保证得到全局最小树，也不表示每一步划分都带来更好的测试集泛化。

## 最少节点：从分类表直接构造

“用尽可能少的节点分类”与“每一步选最大信息增益”不是同一个问题。节点数通常把根节点、内部测试节点与叶节点都计入；同一个类别出现在不同分支时，仍是不同的叶节点。题目还需要说明允许哪些测试，否则“最少”没有唯一含义。

先看四行二值数据：

| 记录 | $x$ | $y$ | 类别 |
| --- | ---: | ---: | --- |
| 1 | 0 | 0 | A |
| 2 | 0 | 1 | A |
| 3 | 1 | 0 | B |
| 4 | 1 | 1 | C |

如果根节点测试 $x$，则 $x=0$ 的样本全是 A，可以直接成为叶；$x=1$ 的样本还需测试 $y$，分别得到 B 与 C。总计 1 个根 + 1 个内部节点 + 3 个叶 = **5 个节点**：

```text
x
├─ 0 → A
└─ 1 → y
        ├─ 0 → B
        └─ 1 → C
```

若先测试 $y$，两条分支都还会混合两个类别，必须再各自测试一次 $x$，于是共有根、2 个内部节点和 4 个叶，合计 **7 个节点**：

```text
y
├─ 0 → 测试 x
│      ├─ 0 → A
│      └─ 1 → B
└─ 1 → 测试 x
       ├─ 0 → A
       └─ 1 → C
```

3 个类别至少需要 3 个叶；只含 $L$ 个叶的满二叉决策树有 $2L-1$ 个节点，因此至少需要 5 个节点。根选 $x$ 恰好达到这个下界，所以 5 是全局最小值，而不只是相对 7 更小。

![最少节点决策树对照：先测试 x 需要 5 个节点，先测试 y 需要 7 个节点](/figures/minimal-decision-tree-comparison.svg)

允许哪些测试会改变答案。再看一个六行原创分类表：

| 记录 | mode | urgent | 类别 |
| --- | --- | --- | --- |
| 1 | dawn | No | A |
| 2 | dawn | Yes | B |
| 3 | noon | No | A |
| 4 | noon | Yes | B |
| 5 | dusk | No | B |
| 6 | dusk | Yes | C |

`dawn` 与 `noon` 在各 `urgent` 取值下的类别响应完全相同，可以把它们合成一个成员测试。先测试 `urgent`，再在两侧测试 `mode ∈ {dawn, noon}`：

- `urgent=No` 且属于 `{dawn, noon}` → A；否则 → B。
- `urgent=Yes` 且属于 `{dawn, noon}` → B；否则 → C。

根节点和两个内部测试加上四个叶，共 **7 个节点**。由于 `urgent=No` 分支仍含 A、B，`urgent=Yes` 分支仍含 B、C，两个分支都至少需要再次划分，所以这里也取得了二元测试下的最小值。

如果算法只允许对三值 `mode` 做一次多路划分、不能把 `dawn` 与 `noon` 合并，那么根节点会生成三个子节点，而每个子节点还要测试 `urgent`，总计 1 个根 + 3 个内部节点 + 6 个叶 = **10 个节点**。合并后的 7 节点树依赖“任意子集成员测试”这一许可；不能把这个更小的数直接套到所有 ID3、CART 或手工决策树规则上。

所以做题时应先确认三件事：节点是否包含内部节点和叶、属性或二元测试能否复用、是否允许把多个属性值合并成成员测试。若题目指定按 ID3 的熵或 Gini 选择划分，应先按该规则计算；若题目只问最少节点，则应在给定测试类别下构造并证明下界。

## 零信息增益不等于之后没有价值

考虑四行 XOR 数据：

| $x_1$ | $x_2$ | $y=x_1\oplus x_2$ |
| ---: | ---: | ---: |
| 0 | 0 | 0 |
| 0 | 1 | 1 |
| 1 | 0 | 1 |
| 1 | 1 | 0 |

根节点有两个 0、两个 1，$H=1$，Gini $=1/2$。按 $x_1$ 划分后，$x_1=0$ 子节点仍有一个 0 和一个 1，$x_1=1$ 子节点也一样。这里的 $H(S_{x_1=0})$ 表示对一个含两个不同标签的样本集合计算熵，并不表示概率向量 $(0,1)$：

$$
\begin{aligned}
H(S\mid x_1)
&=\frac12H(S_{x_1=0})\\
&\quad+\frac12H(S_{x_1=1})\\
&=\frac12(1)+\frac12(1)\\
&=1.
\end{aligned}
$$

所以 $\operatorname{IG}(S,x_1)=0$，按 $x_2$ 划分同样为 0。可是先按 $x_1$ 分成两枝后，再用 $x_2$ 就能把每个一枝中的两类完全拆开。

“第一次增益为零”只表示当前单特征的一步划分没有降低平均不纯度；一旦保留数据并继续递归，后续组合仍可能有用。贪心算法是否允许零增益扩展，需要检查具体停止规则。

## 训练集完美不等于泛化良好

若不限制深度，树可以不断切分，直到训练叶全纯或特征耗尽。纯叶只说明训练样本在给定表示下被区分，不能说明新样本的标签也被正确预测。

典型风险包括：

- 噪声样本制造很深的局部枝；
- 高基数特征因为可以生成很多小分支而获得偶然高增益；
- 叶节点样本过少，标签估计波动大；
- 训练集与部署环境的分布不同。

**预剪枝**（pre-pruning）在生长时提前限制，例如最大深度、最小叶样本数、最小增益；**后剪枝**（post-pruning）先生成较大树，再用验证数据或惩罚项收缩子树。二者都在偏差与方差之间取舍，也都会依赖具体数据划分。

## 熵与 Gini 的适用边界

信息熵来自信息论，对类别概率接近零或接近一时变化敏感；Gini 来自随机抽到不同类别的概率，计算较直接。它们都是不纯度指标，却不等价。

- 两者在纯节点都为 0，在二分类均匀节点分别达到 1 和 $1/2$；
- 不能把熵值与 Gini 值直接比较大小；
- 在同一数据上排序一致或不一致都要实际计算；
- 对类别不平衡，单看节点不纯度可能不足以反映业务代价；
- 划分分数之外的剪枝、交叉验证和概率校准同样重要。

决策树寻找的是由一系列划分得到的局部决策区域。下一篇文章的 [k 近邻](/posts/knn-distance-and-generalisation/knn-distance-and-generalisation/)把“相似”写成距离，并在预测时才组合局部邻居，体现了另一类归纳偏好。

## 常见误区与复查清单

- 子节点类别比例除以子节点样本数，子节点汇总权重除以父节点样本数。
- $0\log0=0$ 是极限约定，不能移用到 $\log0$。
- 信息增益为零与“该特征以后必无用”不是同一命题。
- ID3 的零增益停止策略必须由实现或算法说明定义。
- CART 内部节点是二分的；多分支计算不能直接冒充 CART。
- 特征耗尽时先选当前节点多数类；只有多数类平票时才使用 tie-breaking convention。
- 只遍历当前节点实际出现的属性取值，并为未知取值声明预测回退策略。
- 熵与 Gini 不保证选择相同属性。
- 训练集纯度、训练准确率与验证集泛化表现是三个不同层面。
- 剪枝要使用与训练过程隔离的数据或明确的复杂度惩罚，不能偷看最终测试集。

## 快速复习

<details>
<summary>信息增益与 Gini gain 可以直接比较数值大小吗？</summary>

不能。两者基于不同的不纯度尺度。可以在各自尺度内选择最大增益，却不能让“熵下降 0.3”和“Gini 下降 0.1”直接比较谁更有意义。

</details>

<details>
<summary>属性耗尽或没有信息增益时，叶子的预测应怎样确定？</summary>

先采用当前节点多数类；只有多数类平票时才按明确约定打破平局。遇到训练时未出现的属性值时，还需要事先声明回退到父节点、忽略该特征或使用默认分支等预测规则。

</details>

## 延伸阅读

- [scikit-learn：决策树用户指南](https://scikit-learn.org/stable/modules/tree.html)：核对分类树、回归树、复杂度控制和剪枝参数。
- [Tom M. Mitchell：Machine Learning 决策树章节节选](https://www.cs.princeton.edu/courses/archive/spr07/cos424/papers/mitchell-dectrees.pdf)：查阅 ID3 的贪心选择背景与信息增益。

公开资料用于核对一般定义；本文的 13 条文献记录、全部划分统计、完整树和 XOR 计算均为独立构造与复算。

## 系列阅读导航

机器学习基础系列可按以下顺序阅读，各篇也可独立查阅：

1. [概率与朴素贝叶斯](/posts/probability-bayesian-classification/probability-bayesian-classification/)
2. **决策树、信息熵与 Gini 不纯度（本文）**
3. [k 近邻、距离度量与泛化](/posts/knn-distance-and-generalisation/knn-distance-and-generalisation/)
4. [从感知机到多层前馈网络](/posts/perceptron-mlp-forward-propagation/perceptron-mlp-forward-propagation/)

若关心树搜索本身如何选择下一状态，可继续阅读[状态空间与启发式搜索](/posts/ai-search-reasoning-notes/ai-search-reasoning-notes/)；决策树划分的是训练样本空间，启发式搜索展开的是问题状态空间，两者的“节点”含义需要分开理解。
