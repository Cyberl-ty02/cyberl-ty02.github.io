---
title: 人工智能基础：从条件概率到朴素贝叶斯分类
date: 2026-11-30 02:32:12
comments: true
toc: true
donate: false
share: true
categories: 人工智能与数学
tags:
- 人工智能基础
- 概率推断
- 机器学习

---

一个检测器提示“可能有问题”，究竟有多大概率是真的有问题？答案取决于事件以什么顺序被观察，也取决于问题本身有多常见。把 $P(A\mid B)$ 和 $P(B\mid A)$ 混为一谈，往往会让一个看似很高的准确率产生完全不同的现实含义。

本文先用一张新的网页快照计数表区分联合概率、边缘概率与条件概率，再推导贝叶斯分类器；随后构造一个含零频特征的软件快照分类任务，比较未平滑与拉普拉斯平滑的结果。所有计数、概率和分类分数均为独立设计。

<!-- more -->

> **计算流程：** prior → likelihood → posterior → compare（先固定条件与分母，再比较后验或未归一化分数）。

## 先问事件在什么条件下被计数

设随机变量 $B$ 表示“快照有失效链接徽标”，$F$ 表示“摘要含法语”。对 20 个虚构快照逐条检查后，得到以下联合频数表：

| $B\backslash F$ | $F=0$ | $F=1$ | 行合计 |
| --- | ---: | ---: | ---: |
| $B=0$ | 8 | 1 | 9 |
| $B=1$ | 8 | 3 | 11 |
| 列合计 | 16 | 4 | 20 |

把频数除以 20，就得到**联合概率**（joint probability），例如：

$$
P(B=1,F=1)=\frac{3}{20}.
$$

对同一行或同一列求和，得到**边缘概率**（marginal probability）：

$$
\begin{aligned}
P(B=1)&=\frac{11}{20},\\
P(F=1)&=\frac{4}{20}.
\end{aligned}
$$

边缘化（marginalisation）是在消去不关心的变量；“边缘”并不表示数值一定较小。

**条件概率**（conditional probability）固定一个事件已经发生，并重新用该条件事件的频数作分母。这个分母的变化正是条件概率最容易出错的地方：

$$
\begin{aligned}
P(F\mid B)&=\frac{P(B,F)}{P(B)}\\
&=\frac{3/20}{11/20}\\
&=\frac{3}{11}.
\end{aligned}
$$

反方向则是：

$$
\begin{aligned}
P(B=1\mid F=1)
&=\frac{3/20}{4/20}\\
&=\frac34.
\end{aligned}
$$

两者分子相同，分母不同。条件事件不能省略；如果写成 $P(F\mid B)=P(B\mid F)$，就已经换了问题。

## 乘法、全概率与贝叶斯定理

当 $P(B)>0$ 时，条件概率定义可以改写为乘法公式：

$$
P(A,B)=P(A\mid B)P(B).
$$

若事件 $B_1,\ldots,B_m$ 互斥且覆盖所有可能情况，则全概率公式（law of total probability）把边缘概率拆成若干条件路径：

$$
P(A)=\sum_{j=1}^{m}P(A\mid B_j)P(B_j).
$$

贝叶斯定理（Bayes' theorem）交换条件方向：

$$
P(B_j\mid A)=\frac{N_j}{P(A)}.
$$

这里分子 $N_j=P(A\mid B_j)P(B_j)$；$P(B_j)$ 是先验概率（prior），$P(A\mid B_j)$ 是似然（likelihood），分母 $P(A)$ 是证据（evidence），左侧是后验概率（posterior）。贝叶斯公式没有创造新信息，它把联合概率的两种乘法分解连接起来。

上式以及后文的后验计算都要求相关条件事件与证据具有正概率，才能执行除法；说明“某些类别的后验无法由这组条件定义”，比把 $0/0$ 当成一个数值更准确。

## 基率效应：高准确率仍可能给出低后验

构造一个虚构的软件库巡检器。1,000 个快照真正需要隔离的比例为 3%；对真正异常的快照，警报率为 90%；对正常快照，误报率为 6%。记 $D$ 为“确实需要隔离”，$+$ 为“警报触发”。已知：

$$
\begin{aligned}
P(D)&=0.03,\\
P(+\mid D)&=0.90,\\
P(+\mid D^c)&=0.06.
\end{aligned}
$$

警报出现时真正异常的概率是：

$$
\begin{aligned}
P(D\mid +)&=\frac{P(+\mid D)P(D)}{P(+)}.
\end{aligned}
$$

代入数值并分成较短的两行：

$$
\begin{aligned}
P(+)&=0.90\times0.03\\
&\quad+0.06\times0.97\\
&=0.0852,\\
P(D\mid +)&=\frac{0.90\times0.03}{0.0852}\\
&=\frac{45}{142}\approx0.3169.
\end{aligned}
$$

尽管检测器在异常样本上的灵敏度很高，正警报后验仍只有约 31.7%，因为绝大多数样本本来正常，大量低基率分支贡献了误报。这就是基率效应（base-rate effect）。如果研究问题改问 $P(+\mid D)$，0.90 才是正确对象；不能把它直接叫作“警报正确的概率”。

![概率树：异常分支贡献 2.70% 的真警报，正常分支贡献 5.82% 的误报](/figures/bayes-alert-tree.svg)

<details data-study-visual="bayes">
<summary>
<span class="study-summary-icon" aria-hidden="true">⚙</span>
<span class="study-summary-copy"><span class="study-summary-eyebrow">可交互演示</span><span class="study-summary-title">调整先验与警报率</span></span>
<span class="study-summary-action" aria-hidden="true"></span>
</summary>
<p>默认沿用巡检案例。先验 3%、灵敏度 90%、误报率 6%，正警报后验约为 31.69%。</p>
</details>

## 独立与条件独立不是同义词

两个事件 $A,B$ 无条件独立，要求

$$
P(A,B)=P(A)P(B).
$$

当 $P(B)>0$ 时，这个定义还等价于 $P(A\mid B)=P(A)$。若不先检查条件事件的正概率前提，条件概率本身就没有定义。

条件独立（conditional independence）则是给定第三个事件 $C$ 后。以下条件表达式默认 $P(C)>0$：

$$
\begin{aligned}
P(A,B\mid C)&\\
&=P(A\mid C)\\
&\quad\times P(B\mid C).
\end{aligned}
$$

后一个等式不能自动推出 $A$ 与 $B$ 在边缘意义上独立。例如两个不同日志字段都可能由同一系统状态触发：知道类别时二者都变得可解释，但在全部样本混在一起时仍可能相关。朴素贝叶斯采用

$$
\begin{aligned}
q_{i,c}&=P(x_i\mid c),\\
P(x\mid c)&=\prod_{i=1}^{d}q_{i,c},
\end{aligned}
$$

其中 $c$ 简写类别事件 $C=c$，$x_i$ 简写特征事件 $X_i=x_i$，$q_{i,c}$ 是单项条件概率。朴素贝叶斯采用的条件独立假设是：在**给定类别**后，各特征**联合条件独立**，因此整个特征向量的联合似然可以分解为单项条件概率之积；它并未声称特征本身或不同类别之间无条件独立。

若要把多个条件独立关系写成有向无环图，并区分链、共同原因与碰撞点，请继续阅读[贝叶斯网络：给定结果后，两种原因还独立吗？](/posts/bayesian-networks-d-separation/bayesian-networks-d-separation/)。那里用一张 16 格联合表和 d-separation 说明：两个原因即使先验独立，观察到共同结果后也可能相关。

## 从评分公式到朴素贝叶斯分类

设类别集合为 $\mathcal C$，特征向量为 $x=(x_1,\ldots,x_d)$。由贝叶斯定理：

$$
\begin{aligned}
L_c&=P(x\mid C=c),\\
P(C=c\mid x)&=\frac{P(C=c)L_c}{P(x)}.
\end{aligned}
$$

其中 $L_c$ 是类别 $c$ 下观测到特征向量的似然。在朴素假设下，

$$
\begin{aligned}
L_c&=\prod_{i=1}^{d}q_{i,c},\\
P(C=c\mid x)&\propto P(C=c)L_c.
\end{aligned}
$$

符号 $\propto$ 表示只相差一个不依赖类别 $c$ 的正因数 $1/P(x)$，所以这里同样要求 $P(x)>0$。分类时不必先恢复公共分母，可以直接计算未归一化分数

$$
\begin{aligned}
s_c&=P(C=c)\\
&\quad\times\prod_{i=1}^{d}\hat P(x_i\mid C=c).
\end{aligned}
$$

再取

$$
\hat c_{\mathrm{MAP}}=\arg\max_{c\in\mathcal C}s_c.
$$

若确实需要跨类别可比较的模型后验，可用所有候选类别的分数归一化：

$$
\hat P(C=c\mid x)=\frac{s_c}{\sum_{c'\in\mathcal C}s_{c'}}.
$$

漏掉任何一个候选类别，都会改变分母；归一化还要求

$$
\sum_{c'\in\mathcal C}s_{c'}>0.
$$

若所有原始分数精确为零，则这些因子无法确定一个归一化后验。若真实分数应为正、只是乘法链发生浮点下溢，应改用对数或 log-sum-exp 计算。这里的“概率”仍是模型在给定先验、条件独立假设和估计方法下给出的量，不能自动等同于客观真值。

## 用计数估计条件概率

继续构造一个二分类任务。类别 $I$ 表示“放入临时索引”，$A$ 表示“转为长期档案”。训练集中有 $N_I=12,N_A=8$。四项二值特征及其计数为：

| 特征 | $I$ 中 $x_i=1$ | $I$ 中 $x_i=0$ |
| --- | ---: | ---: |
| `catalog` | 8 | 4 |
| `review` | 7 | 5 |
| `broken` | 5 | 7 |
| `french` | 0 | 12 |

| 特征 | $A$ 中 $x_i=1$ | $A$ 中 $x_i=0$ |
| --- | ---: | ---: |
| `catalog` | 5 | 3 |
| `review` | 5 | 3 |
| `broken` | 6 | 2 |
| `french` | 7 | 1 |

待分类快照的特征为 `catalog=1`、`review=1`、`broken=0`、`french=1`。

先验为 $\hat P(I)=12/20=3/5$、$\hat P(A)=8/20=2/5$。在最大似然计数下，

以类别 $I$ 中的 `catalog=1` 为例，其估计为 $8/12=2/3$。

计算两个未归一化分数：

$$
\begin{aligned}
s_I={}&\frac{12}{20}\cdot\frac23
\cdot\frac7{12}\\
&\cdot\frac7{12}\cdot\frac0{12}=0,\\
s_A={}&\frac8{20}\cdot\frac58
\cdot\frac58\cdot\frac28\cdot\frac78\\
&=\frac{35}{1024}.
\end{aligned}
$$

在这个训练集内，类别 $A$ 被唯一选中。然而 $I$ 的分数为零只是因为出现了一个未观察到的 `french=1`；零频观测被当成了“绝对不可能”。样本量稍小或类别稀疏时，这种结论很不稳健。

## 拉普拉斯平滑要作用于整个条件分布

对第 $i$ 个特征，记其可能取值数量为 $K_i$。参数为 $\alpha>0$ 的加性平滑写成：

$$
\begin{aligned}
\hat P_\alpha(k\mid C=c)
&=\frac{N_{k,c}+\alpha}{N_c+\alpha K_i}.
\end{aligned}
$$

式子省略了特征下标 $i$；二值特征取 $K_i=2$。同一类别、同一特征下的所有取值都要加 $\alpha$，并在分母加 $\alpha K_i$，不能只修补恰好为零的那一项。例如 $\alpha=1$ 时（以下用 $f$ 表示 `french`）：

$$
\begin{aligned}
\hat P(f=1\mid I)&\\
&=\frac{0+1}{12+2}=\frac1{14},\\
\hat P(f=0\mid I)&\\
&=\frac{12+1}{12+2}=\frac{13}{14}.
\end{aligned}
$$

四项特征的平滑条件概率为：

| 特征与取值 | $\hat P(\cdot\mid I)$ | $\hat P(\cdot\mid A)$ |
| --- | ---: | ---: |
| `catalog=1` | $9/14$ | $6/10=3/5$ |
| `review=1` | $8/14=4/7$ | $6/10=3/5$ |
| `broken=0` | $8/14=4/7$ | $3/10$ |
| `french=1` | $1/14$ | $8/10=4/5$ |

于是：

$$
\begin{aligned}
s_I={}&\frac{12}{20}\cdot\frac9{14}\\
&\quad\cdot\frac47\cdot\frac47\cdot\frac1{14}\\
&=\frac{108}{12005},\\
s_A={}&\frac8{20}\cdot\frac35\\
&\quad\cdot\frac35\cdot\frac3{10}\cdot\frac45\\
&=\frac{108}{3125}.
\end{aligned}
$$

两者之和为

$$
s_I+s_A=\frac{326808}{7503125},
$$

因此归一化后验为：

$$
\begin{aligned}
\hat P(I\mid x)&=\frac{625}{3026}\approx0.2065,\\
\hat P(A\mid x)&=\frac{2401}{3026}\approx0.7935.
\end{aligned}
$$

平滑保留了“法语特征在类别 $I$ 中罕见”的信息，却没有再把它解释为零概率。$\alpha$ 的大小会影响后验；它是有意的归纳偏好，不是对真实概率的无假设恢复。

![加一平滑前后，I 类的 french 两种取值仍构成总和为 1 的条件分布](/figures/bayes-smoothing.svg)

## 对数概率处理下溢与比较

许多很小概率相乘会迅速下溢为浮点数零。为避免乘法链过早失去精度，可对正分数取对数：

$$
\begin{aligned}
\ell_{i,c}&=\log\hat P(x_i\mid C=c),\\
\log s_c&=\log\hat P(C=c)\\
&\quad+\sum_{i=1}^{d}\ell_{i,c}.
\end{aligned}
$$

对数的单调性保证 $\arg\max_c\log s_c=\arg\max_c s_c$（只要对数底数固定且大于 1）。本例平滑后的比值满足

$$
\ln\frac{s_A}{s_I}\approx1.3459,
$$

其中 $\ln$ 明确表示自然对数。因此在对数空间中 $A$ 仍领先。对数技巧只改变计算表示；零概率仍应先通过平滑或其他概率模型处理，因为 $\ln0$ 没有有限值。

若分数是未归一化的概率乘积，可以在对数空间用 log-sum-exp 进行归一化；若直接对原始分数相加后归一化，则同样必须使用所有候选类别，并确认分数总和为正。两种操作在不同的表示空间中完成，不能混写。

## 常见误区与适用边界

- 先判断条件是哪个事件，再给分母：$P(A\mid B)$ 除以 $P(B)$，不是 $P(A)$。
- 条件独立必须写清“给定类别”。它不能推出特征在总体中无条件独立。
- 零频会导致乘法链归零；若平滑，就要统一修改该特征的全部取值。
- MAP 比较可以省略公共分母，但归一化后验不能只除以获胜类别的分数。
- 训练集上的分类正确率不等于泛化准确率；特征选择、独立假设和样本覆盖都会影响新数据表现。
- 朴素贝叶斯输出受先验估计和条件独立假设限制，不应无条件称为客观概率。
- 对数换底会产生常数倍缩放，不改变排序；归一化概率仍需在原尺度或正确转换后的尺度上计算。

概率模型把“观察到了什么”与“据此更新哪个类别”分开。先验、似然和后验各自承担不同工作，条件独立则是为了让似然可分解而额外加入的模型假设。下一篇文章会换一种确定性划分方式，用[决策树与不纯度](/posts/decision-tree-entropy-gini/decision-tree-entropy-gini/)递归组织特征，而不是为类别建立乘积分布。

## 快速复习

<details>
<summary>给定类别条件独立为什么不等于特征在总体中独立？</summary>

条件独立只描述固定类别后似然的分解。若不同类别的特征分布不同，特征在混合总体中仍可能相关，不能把 class-conditional independence 与 marginal independence 混同。

</details>

<details>
<summary>所有类别的原始分数都很小时，归一化要注意什么？</summary>

原始分数之和必须为正才能按比例归一。若所有分数都精确为零，模型没有定义好的后验；若只是浮点下溢，应在对数空间用 log-sum-exp 稳定计算。

</details>

## 延伸阅读

- [scikit-learn：朴素贝叶斯用户指南](https://scikit-learn.org/stable/modules/naive_bayes.html)：核对多项式、Bernoulli 与 Gaussian 朴素贝叶斯的不同假设。
- [Kevin P. Murphy：Probabilistic Machine Learning: An Introduction](https://probml.github.io/pml-book/book1.html)：查阅概率模型、条件独立与分类的一般背景。

公开资料用于核对定义和模型边界；本文的软件快照计数、基率参数、零频案例及各步精确分数均为独立构造与核算。

## 系列阅读导航

机器学习基础系列可按以下顺序阅读，各篇也可独立查阅：

1. **概率与朴素贝叶斯（本文）**
2. [决策树、信息熵与 Gini 不纯度](/posts/decision-tree-entropy-gini/decision-tree-entropy-gini/)
3. [k 近邻、距离度量与泛化](/posts/knn-distance-and-generalisation/knn-distance-and-generalisation/)
4. [从感知机到多层前馈网络](/posts/perceptron-mlp-forward-propagation/perceptron-mlp-forward-propagation/)

也可以回看 AI 基础知识系列中的[状态空间与启发式搜索](/posts/ai-search-reasoning-notes/ai-search-reasoning-notes/)，比较“沿状态空间行动”和“从训练样本估计条件分布”这两类问题。
