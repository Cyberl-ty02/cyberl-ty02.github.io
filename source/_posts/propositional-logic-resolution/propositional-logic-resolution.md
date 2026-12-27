---
title: 从命题逻辑到归结反证：真值表、语义后承与知识库推理
comments: true
toc: true
donate: false
share: true
date: 2026-11-18 01:48:56
categories: 人工智能与数学
tags:
- 人工智能基础
- 逻辑推理

---

“输入满足约束就允许入队，允许入队就允许启动”，能推出输入满足约束时允许启动吗？反过来，看到允许启动，又能否断定输入一定满足约束？

这两个方向看起来相近，却需要不同的逻辑判断。本文独立构造一个三命题规则系统，用真值表、反模型、链式推理和归结反证交叉分析，并区分公式中的蕴含、基于模型的语义后承和推导系统中的可证明性。

<!-- more -->

## 从命题、公式与赋值说起

命题逻辑研究由陈述组成的公式。一个命题（proposition）会取真或假；原子命题（atomic proposition）不能再从当前语言内部拆成更小的命题；由联结词和括号组合出的公式称为复合公式（compound formula）。公式的字符串形状属于语法（syntax），公式在某个赋值下是否成立属于语义（semantics）。

| 概念 | 本文中的含义 |
| --- | --- |
| Proposition / 命题 | 能按当前模型判断真假的陈述 |
| Atomic proposition / 原子命题 | 当前语言中不再拆分的命题变元，例如 $P$ |
| Compound formula / 复合公式 | 用联结词连接公式所得的对象，例如 $P\Rightarrow Q$ |
| Truth value / 真值 | 经典二值逻辑中的真或假 |
| Valuation / 赋值或解释 | 给每个原子命题指定一个真值 |
| Model / 模型 | 使指定公式或知识库成立的赋值 |
| Logical connective / 逻辑联结词 | 从已有公式构造新公式的运算符 |

这里继续约定：

| 符号 | 含义 |
| --- | --- |
| $P$ | 某任务的输入满足约束 |
| $Q$ | 该任务允许进入待处理队列 |
| $R$ | 该任务允许启动 |

这些是同一次任务判定中的布尔状态，不是实际系统的测量，也不暗含时间、因果或概率。下面的规则是为讲解构造的模型假设；现实系统若还有资源、授权或时间条件，需要显式加入模型。

采用经典二值逻辑，用 1 表示真、0 表示假。给定一个赋值 $v$ 后，原子命题先取得真值，复合公式再按联结词的真值条件计算。公式“能否写得出来”和公式“在当前赋值下是否为真”因此是两个不同问题。

### 六个常用联结词

基本语言通常包含否定、合取、析取、蕴含和双条件。异或是常用的扩展联结词；不同教材也可能把 NAND 或 NOR 选作功能完备的基本集合，因此“基本五种”只是常见的教学约定，并不是所有形式语言必须采用的唯一签名。

| 名称与符号 | 何时为真 | 回到本文命题 | 常见误解 |
| --- | --- | --- | --- |
| NOT，否定，$\neg P$ | 当且仅当 $P$ 为假 | “输入不满足约束” | 不要把 $\neg$ 的优先级或作用范围交给自然语言猜测 |
| AND，合取，$P\land Q$ | $P,Q$ 同时为真 | “既满足约束又允许入队” | 日常“和”未必表达逻辑合取，仍以明确定义为准 |
| OR，析取，$P\lor Q$ | $P,Q$ 至少一个为真 | “满足约束或允许入队” | 默认析取是包容性的，双方都真时仍为真 |
| XOR，异或，$P\oplus Q$ | $P,Q$ 恰好一个为真 | “满足约束与允许入队恰好发生一个” | 不能把异或自动看作五种基本联结词之一 |
| Implication，蕴含，$P\Rightarrow Q$ | 只要 $P$ 为真，$Q$ 就必须为真；只有 $P=1,Q=0$ 时为假 | “只要满足约束，就允许入队” | 前件为假时公式为真，不代表现实中发生了因果机制 |
| Biconditional，双条件，$P\Leftrightarrow Q$ | $P,Q$ 真值相同 | “满足约束当且仅当允许入队” | 它同时表达两个方向，不能只保留其中一个方向 |

若把 NAND、NOR 作为延伸，可定义为：

$$
P\uparrow Q\equiv\neg(P\land Q)
$$

$$
P\downarrow Q\equiv\neg(P\lor Q).
$$

它们与数字电路中的门名称相连，但本文不展开电路综合问题。

### 四行真值表

两个原子 $P,Q$ 共有四种赋值。下面把结果拆成几张较窄的表，避免把全部列挤在同一行。

| $P$ | $Q$ | $\neg P$ | $\neg Q$ |
| --- | --- | --- | --- |
| 0 | 0 | 1 | 1 |
| 0 | 1 | 1 | 0 |
| 1 | 0 | 0 | 1 |
| 1 | 1 | 0 | 0 |

| $P$ | $Q$ | $P\land Q$ | $P\lor Q$ |
| --- | --- | --- | --- |
| 0 | 0 | 0 | 0 |
| 0 | 1 | 0 | 1 |
| 1 | 0 | 0 | 1 |
| 1 | 1 | 1 | 1 |

| $P$ | $Q$ | $P\oplus Q$ |
| --- | --- | --- |
| 0 | 0 | 0 |
| 0 | 1 | 1 |
| 1 | 0 | 1 |
| 1 | 1 | 0 |

| $P$ | $Q$ | $P\Rightarrow Q$ | $P\Leftrightarrow Q$ |
| --- | --- | --- | --- |
| 0 | 0 | 1 | 1 |
| 0 | 1 | 1 | 0 |
| 1 | 0 | 0 | 0 |
| 1 | 1 | 1 | 1 |

这里的 OR 是包容性析取，异或才要求二者恰好一真。蕴含只有前件真、后件假时为假；前件为假时公式为真，是材料蕴含（material implication）的定义，不表示前件实际发生，也不证明两件事存在因果关系。双条件只在真值相同时为真。

同一种记法也常写作 $P\to Q$ 和 $P\leftrightarrow Q$。本文沿用 $\Rightarrow$ 与 $\Leftrightarrow$，两者的逻辑含义相同。把五种结果放在同一张表里，便于快速核对一整行：

<div class="study-table-scroll" tabindex="0" role="region" aria-label="否定、合取、析取、蕴含和双条件的完整真值表">

| $P$ | $Q$ | $\neg P$ | $P\land Q$ | $P\lor Q$ | $P\Rightarrow Q$ | $P\Leftrightarrow Q$ |
| --- | --- | --- | --- | --- | --- | --- |
| 0 | 0 | 1 | 0 | 0 | 1 | 1 |
| 0 | 1 | 1 | 0 | 1 | 1 | 0 |
| 1 | 0 | 0 | 0 | 1 | 0 | 0 |
| 1 | 1 | 0 | 1 | 1 | 1 | 1 |

</div>

两条等价式是展开和化简的起点：

$$
P\Rightarrow Q\equiv\neg P\lor Q,
\qquad
P\Leftrightarrow Q\equiv(P\Rightarrow Q)\land(Q\Rightarrow P).
$$

中文速记可以写成：

- **前假恒真，前真看后**：只有 $P=1,Q=0$ 时 $P\Rightarrow Q$ 为假。
- **双条件相同为真，不同为假**：两侧真值相同才是真；它不能只保留单向蕴含。

下面可以切换 $P,Q$ 的取值，逐项检查同一行的结果。静态真值表仍保留在上方；JavaScript 未加载时不影响阅读。

<details data-study-visual="logic-connectives">
<summary>
<span class="study-summary-icon" aria-hidden="true">↔</span>
<span class="study-summary-copy"><span class="study-summary-eyebrow">可交互演示</span><span class="study-summary-title">切换 P、Q，检查六种逻辑联结词</span></span>
<span class="study-summary-action" aria-hidden="true"></span>
</summary>

静态摘要：$P=1,Q=0$ 时，$\neg P=0$，$P\land Q=0$，$P\lor Q=1$，$P\oplus Q=1$，$P\Rightarrow Q=0$，$P\Leftrightarrow Q=0$。

</details>

基本语言和模型概念可对照[命题逻辑公开资料](https://inst.eecs.berkeley.edu/~cs188/textbook/logic/propositional.html)。

### 优先级与括号

一种常见约定按“否定 → 合取 → 析取 → 蕴含 → 双条件”的顺序绑定，但教材、形式语言和编程语言可能采用不同规则。混合使用联结词时，优先写括号；这比依赖记忆中的默认优先级更可靠。

- $\neg(P\land Q)$ 表示“并非二者同时为真”；$(\neg P)\land Q$ 表示“$P$ 为假且 $Q$ 为真”，两者在 $P=0,Q=0$ 时就不同。
- $P\lor Q$ 与 $P\oplus Q$ 在 $P=Q=1$ 时不同，前者为真，后者为假。
- $P\Rightarrow Q$ 与 $Q\Rightarrow P$ 的方向不同；只有双条件 $P\Leftrightarrow Q$ 才同时断言两个方向。
- 连续出现多个蕴含时，例如 $P\Rightarrow Q\Rightarrow R$，不同语法规则可能采用不同结合方式，应写成 $P\Rightarrow(Q\Rightarrow R)$ 或 $(P\Rightarrow Q)\Rightarrow R$。

编程语言中的运算符优先级不能直接充当命题逻辑的统一语法标准。

### 三变量复杂公式：先拆列再合并

独立构造一个同时含否定、合取、析取、嵌套蕴含和双条件的公式：

$$
F=\bigl(P\Rightarrow(\neg Q\lor R)\bigr)
\land\bigl((P\land R)\Leftrightarrow Q\bigr).
$$

不要一口气读完整行。按“括号最内层 → 否定 → 析取/合取 → 主联结词”的顺序拆出中间列，再把最后两列取合取：

<div class="study-table-scroll" tabindex="0" role="region" aria-label="三变量复杂公式的八行真值表和中间列">

| $P$ | $Q$ | $R$ | $\neg Q$ | $\neg Q\lor R$ | $P\Rightarrow(\neg Q\lor R)$ | $P\land R$ | $(P\land R)\Leftrightarrow Q$ | $F$ |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 1 | 1 | 1 | 0 | 1 | 1 |
| 0 | 0 | 1 | 1 | 1 | 1 | 0 | 1 | 1 |
| 0 | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 0 |
| 0 | 1 | 1 | 0 | 1 | 1 | 0 | 0 | 0 |
| 1 | 0 | 0 | 1 | 1 | 1 | 0 | 1 | 1 |
| 1 | 0 | 1 | 1 | 1 | 1 | 1 | 0 | 0 |
| 1 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 1 | 1 | 1 | 0 | 1 | 1 | 1 | 1 | 1 |

</div>

用两个容易出错的赋值复算：

- **101**：$P=1,Q=0,R=1$。$\neg Q=1$，所以 $P\Rightarrow(\neg Q\lor R)=1$；但 $P\land R=1$，与 $Q=0$ 不同，双条件为 0，故整式为 0。
- **110**：$P=1,Q=1,R=0$。$\neg Q=0$ 且 $R=0$，所以 $P\Rightarrow(0)=0$；整式已经为 0，不必因为 $Q=1$ 就猜它为真。

常见错误及检查办法：

- 把 $0\Rightarrow0$ 或 $0\Rightarrow1$ 误判为 0：前件为 0 时蕴含为真。
- 否定只作用于紧邻的文字：先确认括号，再决定 $\neg$ 的作用范围。
- 把双条件当作单向蕴含：只在两侧真值相同时才判真。
- 只凭直觉填结果：先写出中间列，再按固定行序逐行核对。
- 八行上下错位：先列全 000 到 111，再填每个中间列。

## “只要”和“只有”为什么容易写反

“只要输入满足约束，就允许入队”写成 $P\Rightarrow Q$：$P$ 是 $Q$ 的充分条件，$Q$ 是 $P$ 的必要条件。

“只有输入满足约束，才允许入队”则写成 $Q\Rightarrow P$。如果希望两个方向同时成立，才写 $P\Leftrightarrow Q$。不能因为中文叙述听起来合理，就擅自给单向规则补上逆命题。

英文表达也需要逐字转换，而不能只根据“if”所在的位置猜方向：

| 英文表达 | 公式 | 阅读要点 |
| --- | --- | --- |
| If $P$, then $Q$ | $P\Rightarrow Q$ | $P$ 足以触发 $Q$ |
| $Q$ if $P$ | $P\Rightarrow Q$ | if 后面给出的是前件 |
| $P$ only if $Q$ | $P\Rightarrow Q$ | $Q$ 是 $P$ 的必要条件，不是充分条件 |
| $P$ is sufficient for $Q$ | $P\Rightarrow Q$ | 有 $P$ 就保证 $Q$ |
| $P$ is necessary for $Q$ | $Q\Rightarrow P$ | 要发生 $Q$，必须有 $P$ |
| $P$ if and only if $Q$ | $P\Leftrightarrow Q$ | 两个方向都成立 |

围绕原命题 $P\Rightarrow Q$，常见变形如下：

| 名称 | 公式 | 与原命题的关系 |
| --- | --- | --- |
| 原命题 | $P\Rightarrow Q$ | 起点 |
| 逆命题（converse） | $Q\Rightarrow P$ | 一般不与原命题等价 |
| 否命题（inverse） | $\neg P\Rightarrow\neg Q$ | 一般不与原命题等价 |
| 逆否命题（contrapositive） | $\neg Q\Rightarrow\neg P$ | 与原命题等价 |

逆命题与否命题彼此是逆否关系，所以它们彼此等价；但两者不必和原命题等价。把一个方向的理解直接搬到另一个方向，是常见推理错误。

| 推理形式 | 前提 | 结论 | 是否有效 |
| --- | --- | --- | --- |
| Modus ponens / 肯定前件 | $P$，$P\Rightarrow Q$ | $Q$ | 有效 |
| Modus tollens / 否定后件 | $\neg Q$，$P\Rightarrow Q$ | $\neg P$ | 有效 |
| Affirming the consequent / 肯定后件 | $Q$，$P\Rightarrow Q$ | $P$ | 无效：$Q$ 未保证它只能由 $P$ 产生 |
| Denying the antecedent / 否定前件 | $\neg P$，$P\Rightarrow Q$ | $\neg Q$ | 无效：材料蕴含不禁止前件为假时后件为真 |

以本文含义为例，看到“允许入队”并不能反推出“输入满足约束”，因为规则没有排除其他入队途径；看到“输入不满足约束”也不能反推出“不允许入队”。这两种结论都需要额外的规则或事实。

## 逻辑等价、等价变换与 CNF

逻辑等价（logical equivalence）的两个公式在每个赋值下都有相同真值，记作 $F\equiv G$。下面的定律是公式模式；把 $F,G,H$ 替换为具体公式时，应先补足括号。

| 名称 | 等价式 |
| --- | --- |
| 双重否定 | $\neg\neg F\equiv F$ |
| 德摩根律 | $\neg(F\land G)\equiv\neg F\lor\neg G$<br>$\neg(F\lor G)\equiv\neg F\land\neg G$ |
| 交换律 | $F\land G\equiv G\land F$<br>$F\lor G\equiv G\lor F$ |
| 结合律 | $(F\land G)\land H\equiv F\land(G\land H)$<br>$(F\lor G)\lor H\equiv F\lor(G\lor H)$ |
| 分配律 | $F\land(G\lor H)$<br>$\equiv(F\land G)\lor(F\land H)$<br>$F\lor(G\land H)$<br>$\equiv(F\lor G)\land(F\lor H)$ |
| 幂等律 | $F\land F\equiv F$<br>$F\lor F\equiv F$ |
| 吸收律 | $F\lor(F\land G)\equiv F$<br>$F\land(F\lor G)\equiv F$ |
| 排中律 | $F\lor\neg F\equiv\top$ |
| 矛盾律 | $F\land\neg F\equiv\bot$ |
| 蕴含消除 | $F\Rightarrow G\equiv\neg F\lor G$ |
| 双条件消除 | $F\Leftrightarrow G$<br>$\equiv(F\Rightarrow G)$<br>$\land(G\Rightarrow F)$ |
| 逆否等价 | $F\Rightarrow G\equiv\neg G\Rightarrow\neg F$ |
| 异或展开 | $F\oplus G\equiv(F\lor G)$<br>$\land\neg(F\land G)$<br>$\equiv(F\land\neg G)$<br>$\lor(\neg F\land G)$ |

例如，对蕴含式取否定并不是简单地把每个原子都取反：

$$
\neg(P\Rightarrow Q)
$$

$$
\equiv\neg(\neg P\lor Q)
$$

$$
\equiv\neg\neg P\land\neg Q
$$

$$
\equiv P\land\neg Q.
$$

结果说明：一个蕴含式为假，当且仅当前件为真而后件为假。

合取范式（conjunctive normal form，CNF）是子句的合取，每个子句是若干文字的析取；文字则是原子命题或其否定。以

$$
F=P\Rightarrow(Q\land R)
$$

为例，转换步骤是：

1. 蕴含消除：$F\equiv\neg P\lor(Q\land R)$。
2. 否定已经在原子命题上，无需再使用德摩根律。
3. 使用析取对合取的分配律：$F\equiv(\neg P\lor Q)\land(\neg P\lor R)$。
4. 把每个析取子句写成集合，得到 $\{\{\neg P,Q\},\{\neg P,R\}\}$。
5. 枚举全部八个赋值，核对原式与 CNF 的真值。

为便于逐行核对，下面把原式记为 $F$，把所得 CNF 记为 $G$：

$$
F=P\Rightarrow(Q\land R),\qquad
G=(\neg P\lor Q)\land(\neg P\lor R).
$$

| $P$ | $Q$ | $R$ | $F$ | $G$ |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 1 | 1 |
| 0 | 0 | 1 | 1 | 1 |
| 0 | 1 | 0 | 1 | 1 |
| 0 | 1 | 1 | 1 | 1 |
| 1 | 0 | 0 | 0 | 0 |
| 1 | 0 | 1 | 0 | 0 |
| 1 | 1 | 0 | 0 | 0 |
| 1 | 1 | 1 | 1 | 1 |

本推导中的每一步都保持逻辑等价，因此最终 CNF 与原式在所有 $P,Q,R$ 赋值下真值相同。Tseitin 转换可以使用辅助变量并保持等可满足性，但它不再是在原变量空间逐点保持真值的同一个公式，也不应和这里的等价变换混写。

| 概念 | 核心问题 | 不等同于什么 |
| --- | --- | --- |
| Logical equivalence / 逻辑等价 | 两个公式是否在每个赋值下同真同假 | 不只是某一个模型里结果相同 |
| Semantic entailment / 语义后承 | 每个满足前提的模型是否也满足结论 | 不等于语法上已经写出证明 |
| Syntactic derivability / 语法可推导 | 选定的证明系统能否从前提产生结论 | 可靠性、完备性都需要单独说明 |
| Equisatisfiability / 等可满足 | 两个公式是否同为可满足或同为不可满足 | 不保证拥有相同模型或相同原变量上的等价式 |

## 可满足、永真与矛盾是不同问题

一个赋值（valuation）给每个原子指定真值。使公式成立的赋值是该公式的模型（model）。对于公式 $F$：

- **可满足（satisfiable）**：至少有一个模型。
- **永真（tautology / valid）**：每个赋值都使它为真。
- **矛盾（contradiction / unsatisfiable）**：没有模型。

例如，$P\land\neg Q$ 在 $P=1,Q=0$ 时为真，所以可满足；在 $P=0,Q=0$ 时为假，所以不是永真式。这样既有模型又有反例的公式称为偶然式（contingent formula）。它不约束 $R$，因此若把三个原子都计入赋值，共有两个模型。

$P\lor\neg P$ 是永真式，$P\land\neg P$ 则不可满足。这些判断都在枚举同一个范围内的赋值；不要把“找到一次成立”当作“总是成立”。

## 一个知识库及其全部模型

构造知识库（knowledge base）：

$$
\mathrm{KB}=\{P\Rightarrow Q,\;Q\Rightarrow R\}.
$$

KB 是公式集合。一个赋值必须使其中每条公式都为真，才是 KB 的模型。若把它合写为单个公式，就是：

$$
K=(P\Rightarrow Q)\land(Q\Rightarrow R).
$$

分别检查两个查询：

$$
\begin{aligned}
\alpha&=P\Rightarrow R,\\
\beta&=R\Rightarrow P.
\end{aligned}
$$

完整真值表如下。$K$ 列表示知识库整体是否成立，后两列是查询的真值：

| $P$ | $Q$ | $R$ | $K$ | $\alpha$ | $\beta$ |
| --- | --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 1 | 1 | 1 |
| 0 | 0 | 1 | 1 | 1 | 0 |
| 0 | 1 | 0 | 0 | 1 | 1 |
| 0 | 1 | 1 | 1 | 1 | 0 |
| 1 | 0 | 0 | 0 | 0 | 1 |
| 1 | 0 | 1 | 0 | 1 | 1 |
| 1 | 1 | 0 | 0 | 0 | 1 |
| 1 | 1 | 1 | 1 | 1 | 1 |

因此，KB 的模型恰为 $000,001,011,111$，位顺序始终是 $P,Q,R$。这里有规则，但还没有加入事实 $P$；不能直接断言任务已经满足输入约束。

## 后承需要所有模型，反例只要一个

语义后承（semantic entailment）$\mathrm{KB}\models\alpha$ 的意思是：每个 KB 的模型也使 $\alpha$ 为真，即模型集合满足包含关系 $M(\mathrm{KB})\subseteq M(\alpha)$。

表中四个 $K=1$ 的行全部满足 $\alpha=1$，所以 $\mathrm{KB}\models(P\Rightarrow R)$。但 $\alpha$ 本身并非永真式，例如 $P=1,R=0$ 就使它为假。知识库只是排除了这些反例，并没有改变联结词的真值定义。

查询 $\beta$ 不同：赋值 $(P,Q,R)=(0,0,1)$ 满足 KB，却使 $R\Rightarrow P$ 为假。这是反模型（countermodel），因此：

$$
\mathrm{KB}\not\models(R\Rightarrow P).
$$

反模型没有违反规则：输入条件不满足时，规则并没有禁止允许启动。模型里可以存在其他未被单向规则排除的情况。

“不后承 $\beta$”也不等于“后承 $\neg\beta$”。赋值 $111$ 同样满足 KB，而 $\beta$ 为真。因此，这个 KB 对 $\beta$ 的真假没有给出确定结论。一个反模型足以推翻后承；一个支持查询的模型却不足以建立后承。定义和反证形式可参见[命题逻辑推理公开资料](https://inst.eecs.berkeley.edu/~cs188/textbook/logic/inference.html)。

### 三规则知识库：先找模型，再区分后承与可满足

再取一个独立构造的知识库：

$$
\begin{aligned}
K_1&=A\lor B,\\
K_2&=A\Rightarrow C,\\
K_3&=C\Rightarrow\neg B.
\end{aligned}
$$

同时查询三个公式：

$$
\alpha=A\Leftrightarrow\neg B,\qquad
\beta=A\Rightarrow B,\qquad
\gamma=B\Rightarrow C.
$$

先枚举全部八个赋值，再只保留使整个 KB 为真的行：

<div class="study-table-scroll" tabindex="0" role="region" aria-label="三规则知识库、三个查询和后承反模型的八行真值表">

| $A$ | $B$ | $C$ | $K_1$ | $K_2$ | $K_3$ | $\mathrm{KB}$ | $\alpha$ | $\beta$ | $\gamma$ |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 0 | 1 | 1 | 0 | 0 | 1 | 1 |
| 0 | 0 | 1 | 0 | 1 | 1 | 0 | 0 | 1 | 1 |
| 0 | 1 | 0 | 1 | 1 | 1 | 1 | 1 | 1 | 0 |
| 0 | 1 | 1 | 1 | 1 | 0 | 0 | 1 | 1 | 1 |
| 1 | 0 | 0 | 1 | 0 | 1 | 0 | 1 | 0 | 1 |
| 1 | 0 | 1 | 1 | 1 | 1 | 1 | 1 | 0 | 1 |
| 1 | 1 | 0 | 1 | 0 | 1 | 0 | 0 | 1 | 0 |
| 1 | 1 | 1 | 1 | 1 | 0 | 0 | 0 | 1 | 1 |

</div>

KB 恰有两个模型：$010$ 与 $101$。

- $\alpha$ 在两个 KB 模型中都为真，所以 $\mathrm{KB}\models\alpha$。这并不表示 $\alpha$ 本身永真：赋值 $000$ 就使它为假，只是 $000$ 不满足 KB。
- $\beta$ 在模型 $101$ 中为假，所以 $\mathrm{KB}\not\models\beta$；$101$ 是反模型。
- $\gamma$ 在模型 $010$ 中为假，所以 $\mathrm{KB}\not\models\gamma$；$010$ 是反模型。

![模型筛选图：八个赋值先筛到 KB 模型 010 与 101，再分别检查 α、β、γ 的模型或反模型](/figures/logic-model-filter.svg)

同一个赋值可以在不同查询上扮演不同角色：一个反模型只推翻“所有 KB 模型都满足该结论”，不会自动推翻其他查询。检查反模型时，必须同时核对两件事：它确实满足 KB，并且它确实使目标查询为假。

### 模型、有效式与后承的对照

| 概念 | 判定对象 | 证人方向 | 常见误判 |
| --- | --- | --- | --- |
| 可满足 / satisfiable | 一个公式或 KB | 找到一个模型即可 | 一个模型不能证明永真 |
| 不可满足 / unsatisfiable | 一个公式或 KB | 没有任何模型 | 不能只凭尝试失败宣布不可满足 |
| 永真 / valid 或 tautology | 单个公式 | 每个赋值都满足 | 某一组前提满足它不等于它永真 |
| 矛盾 / contradiction | 单个公式 | 所有赋值都使它为假 | 矛盾公式与空子句集不是同一层次 |
| 语义后承 / semantic consequence | KB 与查询 | 每个 KB 模型都满足查询 | 一个支持模型不足以证明后承 |
| 反模型 / countermodel | 被检查的后承关系 | 满足 KB 但使查询为假 | 不满足 KB 的赋值不能充当反模型 |

这里的可行推理以古典命题语义和一致的知识库为背景。若 KB 本身不可满足，它会真空地后承任意公式；这是“模型集合包含关系”的定义推论，不代表从不一致前提获得了有意义的知识。实际推理前应先检查 KB 是否可满足。

## 三种箭头不能互相替代

| 写法 | 所在层次 | 表达什么 |
| --- | --- | --- |
| $P\Rightarrow Q$ | 公式内部 | 一个有真值的复合命题 |
| $\mathrm{KB}\models\alpha$ | 语义 | 所有 KB 模型都满足查询 |
| $\mathrm{KB}\vdash_{\mathcal R}\alpha$ | 证明系统 | 规则系统 $\mathcal R$ 能从 KB 推导查询 |

$\Rightarrow$ 是对象语言中的联结词；$\models$ 和 $\vdash$ 则在元语言中分别描述语义关系与可推导关系。$\vdash$ 必须结合所使用的推理规则理解。可靠性（soundness）要求推导出的结论确实被语义后承；完备性（completeness）要求相应范围内被后承的结论能够得到证明。不能只因画了一串箭头，就默认这两项性质都已具备。这里的完备性关心证明能力，与[状态空间搜索](/posts/ai-search-reasoning-notes/ai-search-reasoning-notes/)中“有解就能找到”的算法性质应结合各自范围区分。

这也解释了“算法暂时没有找到证明”为什么不自动等于“不后承”。可能还没搜索完，也可能所选规则或搜索策略不适合这个问题。

## 加入一个事实，再比较正向与反向链

令 $\mathrm{KB}^{+}=\mathrm{KB}\cup\{P\}$。现在可以使用肯定前件（modus ponens）：从 $P$ 与 $P\Rightarrow Q$ 推出 $Q$，再从 $Q$ 与 $Q\Rightarrow R$ 推出 $R$。

$$
\begin{gathered}
\frac{P\qquad P\Rightarrow Q}{Q}\\[6pt]
\frac{Q\qquad Q\Rightarrow R}{R}
\end{gathered}
$$

正向链从已知事实出发，扩展可推出的事实；反向链（backward chaining）从查询出发，寻找足以支持它的规则前提。对这个例子，查询 $R$ 的目标依次化为 $Q$、$P$，最后由已知事实 $P$ 完成。

这里的规则属于确定子句（definite clauses）：可写成若干正原子的合取蕴含一个正原子，前提为空时就是事实。这个范围内的链推理很自然；任意含析取、否定和复合查询的命题知识库，则不能不经处理直接套用同一个过程。规则有循环时，朴素深度优先反向链还可能不断重复子目标，需要合适的搜索和循环处理。可参照[确定子句的正向与反向证明方法](https://artint.info/3e/html/ArtInt3e.Ch5.S3.html)。

如果没有补入事实 $P$，上面的链就缺少起点。原 KB 的模型 $000$ 也直接表明它不后承 $R$。但“未证明 $P$”不等于“证明了 $\neg P$”；这里并未采用把未知一律当假的封闭世界约定。

## 归结：每次只消去一对互补文字

在命题逻辑中，**文字**（literal）是原子命题或其否定。$P$ 是正文字，$\neg P$ 是负文字；同一原子的正负文字互为互补文字（complementary literals）。一个**子句**（clause）是若干文字的析取，例如 $\neg P\lor Q$。只含一个文字的叫**单位子句**（unit clause），不含任何文字的空析取叫**空子句**（empty clause）。

对子句 $C\lor L$ 与 $D\lor\neg L$，选定互补文字 $L$ 与 $\neg L$ 后，一次归结得到：

$$
\frac{C\lor L\qquad D\lor\neg L}{C\lor D}.
$$

也可以写成子句集合运算：从两个子句中删去这一对互补文字，再把剩余文字取并集，仍以析取连接。例如：

$$
(P\lor Q),\quad(\neg P\lor R)
\quad\vdash\quad
Q\lor R.
$$

这次只消去 $P$ 与 $\neg P$；$Q$ 和 $R$ 都保留下来。若从同一对子句同时划掉两对互补文字，就超出了这一步规则。归结推理还有三个操作要点：

1. **一次只选一对**互补文字；其余文字不能“顺便”删除。
2. **原子句仍可复用**；新得到的归结式作为额外子句加入，不需要删掉来源。
3. 若归结式含一对互补文字，它是永真子句，虽然由规则得到，却不会进一步约束赋值；若归结式为空，则得到 $\square$。

单位子句往往让下一步更短：$(P\lor Q)$ 与 $\neg P$ 归结得到单位子句 $Q$。但“优先试单位子句”只是常见策略，不改变一次只消去一对文字的规则。

## 从否定目标开始做归结反证

对有限的经典命题公式，后承可转成不可满足性检查：

$$
\begin{gathered}
\mathrm{KB}\models\alpha\\
\Updownarrow\\
\mathrm{KB}\cup\{\neg\alpha\}\text{ 不可满足}.
\end{gathered}
$$

我们仍然使用原 KB，不额外假定事实 $P$。这次要证明 $\alpha=P\Rightarrow R$，所以暂时加入它的否定：

$$
\neg(P\Rightarrow R)\equiv P\land\neg R.
$$

也就是说，“这条条件关系有反例”必须同时满足前件真、后件假。这里的 $P$ 是反证假设的一部分，不是偷偷给原 KB 加入一项长期事实。

将所有公式转为合取范式（conjunctive normal form，CNF）：整体是子句的合取，每个子句是文字的析取。文字（literal）是原子或它的否定，例如 $Q$、$\neg P$。用集合记录子句中的文字后，四个初始子句为：

| 编号 | 子句 | 来源 |
| --- | --- | --- |
| $C_1$ | $\{\neg P,Q\}$ | $P\Rightarrow Q$ |
| $C_2$ | $\{\neg Q,R\}$ | $Q\Rightarrow R$ |
| $C_3$ | $\{P\}$ | 否定目标 |
| $C_4$ | $\{\neg R\}$ | 否定目标 |

归结（resolution）选择两个子句中的一对互补文字，保留其他文字。例如，从 $C\lor L$ 与 $D\lor\neg L$ 得到 $C\lor D$；这里 $L$ 是选定文字，$C,D$ 分别是两侧剩余文字的析取，剩余为空时表示假。这条规则是可靠的：任取同时满足两个前提的赋值，若结论 $C\lor D$ 为假，则 $C,D$ 都为假，两个前提便分别要求 $L$ 与 $\neg L$ 为真，产生矛盾。因此每个同时满足前提的赋值都必须满足结论。

具体推导为：

| 步骤 | 得到的子句 | 选定互补文字 |
| --- | --- | --- |
| $C_1$ 与 $C_3$ | $C_5=\{Q\}$ | $\neg P,P$ |
| $C_2$ 与 $C_5$ | $C_6=\{R\}$ | $\neg Q,Q$ |
| $C_4$ 与 $C_6$ | $C_7=\square$ | $\neg R,R$ |

$\square$ 是空子句：没有任何文字能够使这个析取为真。因此四个初始子句不可能被同时满足，反证假设被排除，原 KB 后承 $P\Rightarrow R$。不可满足的是加入否定目标后的集合，不是原 KB；后者仍有上表的四个模型。

反向链与归结反证不是同一个算法：前一节在加入事实 $P$ 的确定子句系统里，把目标 $R$ 分解为前提；本节则在原 KB 中加入查询的否定，转为子句并寻求空子句。二者可以证明相关结论，但输入、表示和成功条件不同。

这里用的是**归结反证**。命题归结的反驳完备性保证：不可满足的有限子句集存在这样的空子句推导；这不等于每一条随意选择的归结路线都会很快找到它，也不等于必须直接推导出查询原来的公式形式。更一般的证明可阅读 [Gallier 关于命题归结完备性的论文](https://arxiv.org/html/cs/0606084v3)。

![归结关系图：先得到 Q，再得到 R，最终与非 R 归结得到空子句](/figures/resolution-empty-clause.svg)

### 复用单位子句与两个分支

考虑另一个独立的归结任务：知识库为

$$
\mathrm{KB}=\{P\lor Q,\;P\lor R,\;\neg Q\lor S,\;\neg R\lor\neg S\},
$$

查询为 $P$。加入它的否定 $\neg P$ 后，按统一编号记录初始子句和每一步归结式：

| 编号 | 子句 | 来源 | 消去的互补文字 |
| --- | --- | --- | --- |
| $C_1$ | $\{\neg P\}$ | 目标否定 | — |
| $C_2$ | $\{P,Q\}$ | KB | — |
| $C_3$ | $\{P,R\}$ | KB | — |
| $C_4$ | $\{\neg Q,S\}$ | KB | — |
| $C_5$ | $\{\neg R,\neg S\}$ | KB | — |
| $C_6$ | $\{Q\}$ | $C_1$ 与 $C_2$ | $\neg P,P$ |
| $C_7$ | $\{R\}$ | $C_1$ 与 $C_3$ | $\neg P,P$ |
| $C_8$ | $\{S\}$ | $C_6$ 与 $C_4$ | $Q,\neg Q$ |
| $C_9$ | $\{\neg S\}$ | $C_7$ 与 $C_5$ | $R,\neg R$ |
| $C_{10}$ | $\square$ | $C_8$ 与 $C_9$ | $S,\neg S$ |

这里有两个容易漏掉的细节。第一，$C_1$ 可以同时用于 $C_6$ 与 $C_7$，因为归结不会消耗原子句。第二，$C_8$ 与 $C_9$ 分别得到 $S$ 和 $\neg S$，最后一步才汇合为空子句；不能把两条分支中间得到的单位子句合并成一个随意的子句。

![归结关系图：同一个否定目标子句分成 Q 与 R 两支，最后汇合到空子句](/figures/resolution-reused-unit-branches.svg)

## 空子句、空子句集，以及错误的“抵消”

空子句表示假；空子句集则是没有任何约束的合取，表示真。二者的“空”发生在不同层次，不能混为一谈。

一次归结还不能同时消去任意多对互补文字。例如，从 $\{P,Q\}$ 与 $\{\neg P,\neg Q\}$ 按 $P$ 归结，得到的是 $\{Q,\neg Q\}$，这是永真子句，不是空子句。若把两对文字同时全部删掉，就会错误地把一个可满足的集合判成矛盾；赋值 $P=1,Q=0$ 已经能同时满足原来的两个子句。

最后还要先检查 KB 自身是否一致。在经典语义下，没有模型的知识库会真空地后承任意查询；这不是可靠知识的标志。本文 KB 有四个模型，因此归结反证的结论不依赖这种情况。

### 错误的“同时抵消”与正确的单步归结

取可满足的两个子句：

$$
(P\lor Q),\qquad(\neg P\lor\neg Q).
$$

按 $P$ 与 $\neg P$ 归结，剩余文字是 $Q$ 与 $\neg Q$，所以结果是永真子句 $Q\lor\neg Q$。若改按 $Q$ 与 $\neg Q$ 归结，则得到 $P\lor\neg P$。这两个结果都为真，都不是空子句。

错误做法是把两对互补文字在一步中全部删掉，凭空得到 $\square$。原集合其实可满足：$(P,Q)=(1,0)$ 或 $(0,1)$ 都能同时使两条子句为真。正确做法每次只选一对互补文字，不能为了更快得到空子句而越过规则。

![正确与错误归结对照：只消去一对互补文字得到永真子句，同时划掉两对则会错误得到空子句](/figures/resolution-wrong-vs-correct.svg)

同样要区分“子句内部”和“子句集合”的析取与合取。从两个独立前提分别推出的 $\{P\}$ 与 $\{\neg Q\}$，表示 $P$ 和 $\neg Q$ 都必须成立；不能把它们改写成单个析取子句 $P\lor\neg Q$，否则会改变原来的约束。

### 非后承：饱和后仍无空子句

归结不仅用于证明后承，也可用来观察“证不出来”的结构。考虑：

$$
\mathrm{KB}=\{A\lor B,\;\neg A\lor C,\;\neg C\lor\neg B\},
$$

查询为 $B\Rightarrow C$。其否定等价于 $B\land\neg C$，因此加入否定后，初始子句为：

$$
\{A,B\},\quad\{\neg A,C\},\quad\{\neg C,\neg B\},\quad\{B\},\quad\{\neg C\}.
$$

继续对所有可归结的文字对闭合，新增的非永真归结式包括：

$$
\{B,C\},\quad\{A,\neg C\},\quad\{\neg A,\neg B\},\quad\{\neg A\}.
$$

再继续归结，只会得到已有子句或含 $X$ 与 $\neg X$ 的永真式，不会再产生新的非永真子句，也不会得到 $\square$。这表示子句集已经饱和但没有矛盾；直接给出赋值 $(A,B,C)=(0,1,0)$ 更能核对结论：它使三条 KB 公式全为真，却使 $B\Rightarrow C$ 为假。因此查询不是语义后承，而 $010$ 是反模型。

### 永真式查询与空子句推导

查询 $P\lor\neg P$ 在所有赋值下都为真。把它的否定写成 CNF：

$$
\neg(P\lor\neg P)\equiv\neg P\land P,
$$

得到两个单位子句 $\{\neg P\}$ 与 $\{P\}$。一次归结便得到 $\square$。因此对任何一致或矛盾的经典命题知识库，这个永真式都被后承；在后承定义中这与 KB 本身是否可满足无关，但一致 KB 的检查仍应始终先行。

## 如何复查，以及方法能保证什么

本文案例用两条独立路线核验：一条枚举全部八个赋值，检查模型集合、查询与反模型；另一条按子句集合执行归结，逐步核对子句中的互补文字和剩余文字，并检查是否得到空子句。还单独核对了否定目标的 CNF 等价式。

真值表在少量原子时直观，但 $n$ 个原子有 $2^n$ 个赋值；不能把小例子的可枚举性当成大知识库的效率保证。链推理利用了规则形状，归结反证利用了子句表示，而反模型直接展示后承失败的原因。它们解决的是相关但不同的检查任务。

能复查的逻辑论证，应当留下命题含义、知识库假设、查询、模型或证明链，以及方法适用的范围。公式写得成立，还需要确认它忠实表达了原本想问的问题。

形式化验证边界：[`Logic.lean`](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/blob/main/proofs/CyberlProofs/Logic.lean)
在 Lean 4.37.1 的 Core/Std 中证明了肯定前件、否定后件、蕴含传递、逆否命题、合取与析取交换、$\neg(P\lor Q)\leftrightarrow(\neg P\land\neg Q)$、归结规则可靠性，以及六种布尔联结词对全部四种输入的真值对应。逆否命题的反向和完整的 $\neg(P\land Q)\leftrightarrow(\neg P\lor\neg Q)$ 使用经典逻辑的标准内核公理（`propext`、`Classical.choice`、`Quot.sound`），其余列出的命题不依赖额外公理。`pnpm run check:proofs` 还把 Lean 生成的四行真值表与 `frontend/study-models.ts` 的 `logicTruthRow()` 对照，但这只是有限参考模型对照，不是对 TypeScript 实现所有输入的完整形式化验证，也没有把归结结论扩展到其前提之外。

## 快速复习

<details>
<summary>OR 与 XOR 在什么赋值下结果不同？</summary>

二者只在两个命题同时为真时不同：包容性 OR 的 $P\lor Q$ 为真，而 XOR 的 $P\oplus Q$ 为假。其余三种输入下，两者结果相同。

</details>

<details>
<summary>“输入满足约束，only if 允许入队”应怎样写？</summary>

写成 $P\Rightarrow Q$。这里“允许入队”是“输入满足约束”的必要条件；only if 后面给出的是后件，不能改写成 $Q\Rightarrow P$。

</details>

<details>
<summary>¬(P ⇒ Q) 等价于什么？</summary>

等价于 $P\land\neg Q$：前提真且结论假，正是条件关系被反例推翻的唯一情形。

</details>

<details>
<summary>把 P ⇒ (Q ∧ R) 转成 CNF 的关键步骤是什么？</summary>

先用蕴含消除得到 $\neg P\lor(Q\land R)$，再使用分配律得到 $(\neg P\lor Q)\land(\neg P\lor R)$，最后可写成子句集 $\{\{\neg P,Q\},\{\neg P,R\}\}$。

</details>

<details>
<summary>逻辑等价、语义后承和语法可推导有什么区别？</summary>

逻辑等价比较两个公式的全部真值；语义后承要求前提的每个模型都满足结论；语法可推导则指某个证明系统能否按规则产生结论。证明系统的可靠性和完备性决定了后两者在各范围内如何连接。

</details>

<details>
<summary>检查 KB 的可满足性与检查 KB 后承查询有什么区别？</summary>

可满足性寻找使 KB 为真的一个或多个模型；后承要求所有满足 KB 的模型都满足查询。归结反证检查的是“KB 加上查询否定”是否不可满足。

</details>

<details>
<summary>空子句与空子句集为什么不同？</summary>

空子句没有任何文字，表示假；空子句集没有任何子句约束，表示真。把二者混同会颠倒矛盾证明与平凡可满足性的含义。

</details>

<details>
<summary>怎样用一个赋值同时检查后承和反模型？</summary>

先核对它是否满足 KB 的每条公式，再计算查询的真值。满足 KB 且使查询为假，才是后承关系的反模型；仅使查询为假但违反 KB，不能用来否定后承。

</details>

<details>
<summary>归结时为什么不能一次删掉两对互补文字？</summary>

归结规则一次只允许从两条子句中选一对互补文字。对 $(P\lor Q)$ 与 $(\neg P\lor\neg Q)$，正确结果是永真子句 $Q\lor\neg Q$ 或 $P\lor\neg P$，不是空子句；同时消去两对会错误地把可满足集合判成矛盾。

</details>

<details>
<summary>归结饱和后仍没有空子句，说明什么？</summary>

对有限子句集，把所有可归结式加入后仍无法得到空子句，说明该子句集可满足；若能再找到一个同时满足 KB 而否定查询的赋值，就得到了直接的反模型。不要只凭“试了几步没找到”下结论，应看是否达到饱和或给出反模型。

</details>

## 延伸阅读

- [命题逻辑的语言与模型](https://inst.eecs.berkeley.edu/~cs188/textbook/logic/propositional.html)。
- [语义后承与模型检查](https://inst.eecs.berkeley.edu/~cs188/textbook/logic/inference.html)。
- [Definite clauses 与链式证明](https://artint.info/3e/html/ArtInt3e.Ch5.S3.html)。
- [命题归结完备性的构造性证明](https://arxiv.org/html/cs/0606084v3)。

公开资料用于核对一般定义与定理；本文任务规则、真值表及具体推导均为独立构造。

## 系列阅读导航

AI 基础知识系列可按以下顺序阅读，各篇也可独立查阅：

1. [状态空间与搜索](/posts/ai-search-reasoning-notes/ai-search-reasoning-notes/)
2. [局部搜索与遗传算法](/posts/local-search-optimization-notes/local-search-optimization-notes/)
3. [策略式博弈与纳什均衡](/posts/strategic-games-nash-equilibrium/strategic-games-nash-equilibrium/)
4. [Minimax 与剪枝](/posts/minimax-alpha-beta-bounds/minimax-alpha-beta-bounds/)
5. **命题逻辑与归结反证（本文）**

概率、分类与机器学习的后续依赖，以及博弈论与多智能体决策的另一条路径，统一整理在[知识索引](/knowledge/)中；本页顺序只表示一个可选的入门路线。
