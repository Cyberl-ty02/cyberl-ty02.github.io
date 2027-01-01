---
title: 受 ArkTS 启发的严格 TypeScript：从类型约束到 Web 安全纵深防御
comments: true
toc: true
donate: false
share: true
date: 2026-12-15 21:00:00
updated: 2027-01-02 00:00:00
categories: 网站与博客
tags:
- TypeScript
- Hexo
- 博客

---

假设你打开两篇文章，一篇显示「0 条评论」，另一篇显示「—」。关掉网络再刷新，两个位置应该显示什么？

我在整理博客的 TypeScript 代码时发现，以前的实现会把某些异常值改成零。这样至少能排出一个数字，代价却是读者再也分不清「还没人留言」和「我没能读懂这次响应」。

之前写过的[纳什议价公式](/posts/negotiation-fairness-bargaining/negotiation-fairness-bargaining/)给了我另一个教训。启用 HTML 净化后，公式在屏幕上看起来好好的，另一份供程序读取的数学结构里，最大化符号和下面的约束却一起消失了。

这两件事有个共同点。只检查页面上有没有数字、有没有公式，测试都会通过。真正要问的是，**从输入到输出，哪一条信息必须始终成立？**

<!-- more -->

## 从 ArkTS 借来的问题

读华为的[从 TypeScript 到 ArkTS 的适配规则（V5）](https://developer.huawei.com/consumer/cn/doc/harmonyos-guides-V5/typescript-to-arkts-migration-guide-V5/)时，我对两条规则印象很深。`arkts-no-any-unknown` 限制显式使用 `any` 和 `unknown`，`arkts-no-structural-typing` 限制仅凭公开成员的形状相同就把两种类型当作彼此兼容。类型之间的关系写得越明确，编译器越容易提前指出某个操作没有依据。

这些规定要连同版本阅读。比如华为[另一版适配指南](https://developer.huawei.com/consumer/cn/doc/HarmonyOS-Guides/typescript-to-arkts-migration-guide/)就把 `ESObject` 的部分用法按 API 18 前后分开说明。这里引用的是特定指南中的设计取舍，不能把一份迁移表推广到所有 ArkTS 版本和互操作场景。

回到这个博客，我想借用的是它提出的问题。一个接口写下的承诺，调用者能凭什么相信？

以评论插件为例。以前接收计数的函数把返回值声明成 `Promise<TwikooCount[]>`。编译器据此允许我直接遍历响应、读取每项的 `url` 和 `count`。可是远端服务根本没有读过这份接口声明。后来我把入口改成了 `Promise<unknown>`。只看签名，知道的东西变少了。再往下读，程序却必须拿出更多证据。

这也是我保留标准 TypeScript 的原因。[Phase 7 工程现代化](/posts/hexo-bun-typescript-phase7-modernization/hexo-bun-typescript-phase7-modernization/)已经把运行环境分清了。Phase 7 当时由 Bun 构建工具和资源，Hexo 加载兼容 Node 的 CommonJS 插件，浏览器加载 ES 模块；2026-12-26 与 2027-01-01 后续迁移后，构建改由 Node.js + pnpm 与 Rolldown、Lightning CSS 承担同样的分工。这里有 DOM、上游 JavaScript 和大量 JSON，迁移到 ArkTS 还得重新解决这些接口的适配问题。

在这套环境里，`unknown` 让外部输入先停下来，类型守卫把检查结果交给编译器。结构化类型让测试替身只需提供调用者用到的成员，泛型能保留一次异步任务的结果类型，判别联合则让调用者分清成功和失败。每一样都有实际用途。**CSTP 1.0 是我给本站维护约定起的名字**，没有定义新语言，也没有做 ArkTS 兼容性认证。

## 六个开关能检查到哪里

发布前的 [`tsconfig.json`](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/blob/6ac33cb7c3bb2cca8d988a30f1f093bccf311e8f/tsconfig.json) 已经打开 `strict`，还启用了 `noUncheckedIndexedAccess`、`noImplicitOverride` 和 `noFallthroughCasesInSwitch`。比如从普通数组读第一项时，程序得考虑空数组。即使知道元素都是整数，也不能据此推出第一项一定存在。

这次在[发布版本的配置](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/blob/a8637b9b412dbce5a915f289079ae052370b13d2/tsconfig.json)里加了六项。我习惯把它们分成三组来读。

**先看函数怎么走完。** `noImplicitReturns` 会检查有返回值的函数是否遗漏了应当返回的分支。`allowUnreachableCode` 设为 `false`，把语法上能确定不可达的代码报为错误。`allowUnusedLabels` 也设为 `false`，能发现误写成语句标签的名字。一个容易踩的坑是箭头函数里直接写 `{ count: 0 }`，这会被解析成带标签的语句块。要返回对象，可以写 `() => ({ count: 0 })`。

**再看留下的名字。** `noUnusedLocals` 和 `noUnusedParameters` 分别检查未使用的局部声明和参数。重构后如果一个回调还接收取消信号却完全没用到，我会先查有没有漏掉换页检查，再决定是否删参数。编译器能指出未使用的名字，判断这是不是缺陷还得读调用方。

**最后看对象里到底有没有这个键。** `exactOptionalPropertyTypes` 对我影响最大。下面是一个缩小的教学例子。

```ts
type Options = { banner?: string }

const defaults = { banner: "博客" }
const omitted: Options = {}
const explicit = { banner: undefined }

const first = {
  ...defaults, ...omitted
}
const second = {
  ...defaults, ...explicit
}
```

`first.banner` 仍是「博客」，`second.banner` 已经变成 `undefined`。单独读取 `omitted.banner` 和 `explicit.banner` 得到的都是 `undefined`，但 `Object.hasOwn` 能区分它们，对象展开也会区分。打开这项检查后，若把 `explicit` 赋给 `Options`，编译器会要求我明确是否真的允许写入 `undefined`。

生产代码里有个对应的改动。[构建脚本](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/blob/a8637b9b412dbce5a915f289079ae052370b13d2/tools/build-runtime.ts)在不需要 `banner`、`define` 或 `external` 时直接省略相应字段。这样写下来，读者也能看出哪些选项只属于评论入口。

### 为什么在这里停下

`as` 和非空断言 `!` 都不会在运行时替我检查数据。对于外部响应，拿断言代替验证会让错误一路传到使用处。对于刚检查过长度、期间没有修改的内部数组，局部断言有时可以准确表达编译器尚未推导出的事实。我更关心维护者能否在附近找到依据。

我还在发布提交上单独试开了 `noPropertyAccessFromIndexSignature`。TypeScript 7.0.2 报出 45 处 TS4111，包含 `element.dataset.countState` 这类访问。改成 `element.dataset["countState"]` 能提醒人这是动态键，但它仍然不能证明值存在或内容有效。这轮把精力放在真正消费这些值的地方。

工具也有版本条件。2026 年 12 月 15 日查到的 [`typescript-eslint` 8.76.0 包元数据](https://registry.npmjs.org/typescript-eslint/8.76.0)给出的 TypeScript 同伴依赖范围是 `>=4.8.4 <6.1.0`，本站锁定的 7.0.2 在范围之外。因此这次没有引入它。日后评估要重新查[官方支持范围](https://typescript-eslint.io/users/dependency-versions/)，这条判断有日期。

## 评论数为什么要检查整批

先只考虑一个数。设 $n$ 为解析后 JavaScript 拿到的评论数，本站要求它属于下面这个集合。

$$
\{n\in\mathbb Z\mid 0\le n\le 2^{53}-1\}.
$$

教学版类型守卫只需要几行。

```ts
function isCount(
  value: unknown
): value is number {
  return typeof value === "number"
    && Number.isSafeInteger(value)
    && value >= 0
}
```

`0` 合法，`-1` 和 `1.5` 虽然都是有限数，却不能表示评论条数。字符串 `"0"` 要不要转换是接口协议的决定，这里拒绝它。`Number.isSafeInteger` 检查的是已经解析出的数值，如果传输前就丢了精度，这个函数也还原不了原文。守卫返回的静态类型仍然只是 `number`，做过算术运算以后，原来的范围保证也可能失效。

现在一次查甲、乙两页。响应里甲的 `count` 为零，乙根本没有返回。要是把乙的情况换成「返回了负一」，页面应该有什么区别？

![甲为零、乙缺行时沿用零值。乙明确返回负数时整批报错，当前视图的两个计数都显示横线。](/figures/cstp-comment-count.svg)

[正式实现](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/blob/a8637b9b412dbce5a915f289079ae052370b13d2/frontend/twikoo.ts)先给请求路径去重并预填零，再检查响应是否为数组、每行是否为对象、URL 是否为非空字符串、计数是否合法。它还会把路径规范化，拒绝同一路径重复出现。符合格式但不在请求范围内的行不会添加到结果里。

因此，在其余记录均有效的前提下，缺行沿用零是客户端的约定。它不能单独证明数据库里确实没有留言。负数则代表收到了违反约定的记录，整批进入 `invalid-response`。请求本身失败走 `request`。两种错误在界面上都显示横线，代码仍能区分原因。开头那个断网问题也就有了答案，假设两处都需要重新请求且请求失败，两处都该显示横线。

### 另外两个入口，同样要问值代表什么

文章日期里，缺少 `date`、明确填了一个无效日期、提供了合法日期，对作者的含义各不相同。[日期检查](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/blob/a8637b9b412dbce5a915f289079ae052370b13d2/plugins/date-metadata.ts)分别记录字段是否存在和是否有效。它接受有效的 `Date` 或按 ISO 8601 严格解析的字符串，还要求时间戳有限且大于 1000 毫秒。这是本站沿用的时间下限。内容检查要求文章有合法的 `date`，可选的 `updated` 填了也得有效。Hexo 插件另有从 Git 回填的能力，不能用回填成功掩盖作者写错的日期。

SVG 检查器接收的是浏览器测量报告。假设有三张图，浏览器却交回了甲、甲、丙。即使 `checked` 写着 3，乙仍然没测。[响应解析器](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/blob/a8637b9b412dbce5a915f289079ae052370b13d2/tools/svg-layout-audit.ts)既检查坐标有限、宽高为正、计数合法，也核对预期文件名、重复项和遗漏项。浏览器可以明确报告失败，不能靠一张空白成绩单通过。

评论数验证单个值，路径去重约束一组记录，图名核对再引入一份来自文件系统的独立清单。后一层知道的事实，前一层没有。

## Markdown 在哪一步经过净化

显示评论数时，我可以用 `textContent` 把数字当文本写入。但一篇文章需要有标题、链接、表格、代码、折叠面板和公式。把整个片段当纯文本处理会连排版一起丢掉。这里要决定哪些结构可以保留，还得知道净化之后谁会继续改写内容。

下面摘自[发布时的站点配置](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/blob/a8637b9b412dbce5a915f289079ae052370b13d2/_config.yml)，仅列出相关字段。

```yaml
marked:
  sanitizeUrl: true
  dompurify:
    ADD_TAGS:
      - "#comment"
      - semantics
      - annotation
    FORCE_BODY: true
```

沿着一个伙伴页链接列表走一遍，就能看出各步的分工。

1. [Hexo 8.1.2](https://github.com/hexojs/hexo/blob/c3a7bef0d9adfe15b00b91cfd7c9f401953b25d7/lib/hexo/post.ts) 在启用标签处理的路径上暂存模板标签，留下形似 HTML 注释的 Swig 占位符。这样 Markdown 解析器可以先处理周围的文字。
2. [hexo-renderer-marked 7.0.1](https://github.com/hexojs/hexo-renderer-marked/blob/595814da89aaf7840c6e992250545fc5b5ed70ec/lib/renderer.js) 的链接渲染器用 `startsWith` 检查 `javascript:`、`vbscript:`、`data:` 三个小写前缀，命中就清空链接目标。`sanitizeUrl` 只解决这个位置的这几种写法，不能代替对原始 HTML 和其他 URL 上下文的检查。
3. Markdown 和 KaTeX 扩展产生 HTML 片段。[DOMPurify 3.5.0](https://github.com/cure53/DOMPurify/blob/dbed59119d6761e4fc321a4173355f77b2ee29db/src/purify.ts) 在这里按元素、属性和所在命名空间过滤。本站只增补了上面三项，没有额外放开属性或协议。
4. Hexo 拿回渲染结果，恢复占位符并在需要时执行标签渲染。到这里，[伙伴页](/friends/)的 `linklist` 才能变成读者看到的列表。主题随后还会拼出整页。

### 为什么允许注释还不够

一段占位注释夹在正文里，和它恰好出现在片段开头，结果可能不同。HTML 解析时，前导注释可能落在 `body` 之外。允许 `#comment` 只能让符合条件的注释通过过滤，不能把已经落在返回范围外的节点搬回来。

在这个版本里，`FORCE_BODY` 会临时在输入前面放一个元素，让正文解析提前开始，之后移除这个临时节点。这样摘要标记和开头的 Swig 占位符才有机会被保留。`#comment` 的许可范围也比这两种标记更宽，不能理解为只给两条特定注释开了例外。

[回归测试](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/blob/a8637b9b412dbce5a915f289079ae052370b13d2/tests/markdown-sanitization.test.ts)直接读取 `_config.yml`，把正式参数交给实际渲染器。它同时检查异常 HTML、危险链接、前导标记、脚注锚点、表格、代码块和教学面板。完整构建再核对伙伴列表是否真的出现。仅测净化器返回了一个占位符，还证明不了后面的模板能工作。

这里仍有一道信任边界。文章进入版本库要经过审阅，模板、标签插件和主题输出也要单独看。片段净化发生在标签恢复之前，无法给后续产生的所有 HTML 背书，更不能据此接受任意来源的模板。

## 公式还在，约束去了哪里

设 $S$ 是双方可达的效用对集合，$u_A,u_B$ 是达成协议后的效用，$d_A,d_B$ 是谈判破裂时各自的效用。只考虑双方都不比破裂时差的方案，记为

$$
F=\{(u_A,u_B)\in S\mid u_A\ge d_A,\ u_B\ge d_B\}.
$$

在这个范围内寻找纳什乘积最大的效用对。为方便窄屏阅读，下面用 $F$ 缩写约束。

$$
\operatorname*{arg\,max}_{(u_A,u_B)\in F}
\;(u_A-d_A)(u_B-d_B).
$$

`arg max` 问的是哪些效用对取得最大值。用一个有限菜单就能看出下方那行字的重要性。令破裂点为 $(3,3)$，菜单里只有 $(1,1)$ 和 $(4,4)$。前者两项增益都是 $-2$，乘积为 $4$，后者两项增益都是 $1$，乘积为 $1$。只比乘积会选前者，加上个体理性约束以后，唯一可选的是后者。

原文的两版 TeX 都把集合和不等式完整写在算子下方。下面只摘出算子部分，后面的乘积完全相同。

```tex
\underset{
  (u_A,u_B)\in S,
  \ u_A\ge d_A,\ u_B\ge d_B
}{\operatorname{arg\,max}}
```

修订后改用带星号的算子及其下标。

```tex
\operatorname*{arg\,max}_{
  (u_A,u_B)\in S,
  \ u_A\ge d_A,\ u_B\ge d_B
}
```

两个版本的可行域、目标函数和并列时的解集都相同。变化出现在 KaTeX 生成的树里。

![两种写法都保留了可见排版。相同的净化配置下，只有改写后的 MathML 保留了算子下方的约束。](/figures/cstp-mathml.svg)

我用 KaTeX 0.19.1 和发布时的净化配置重放了两版源码。旧写法把 `munder` 放在一个 `mi` 节点内，净化后这个 `mi` 空了。新写法的 `munder` 直接位于 `mrow` 下，内容保留下来。`munder` 本来就在这一版净化器支持的 MathML 元素中，所以看到节点消失，直接往允许列表里加名字也找错了方向。

这次核对分三层。

- **肉眼读到的公式。** KaTeX 的 HTML 分支有实际尺寸，能看到算子和约束。
- **程序读取的结构。** `semantics` 下的表示树保留了 `munder`、一个 $\in$ 和两个 $\ge$。另一个 `annotation` 节点保存原始 TeX。只在整段 HTML 里搜索原公式，会把注解里的原文误当成表示树完整的证据。
- **真正的阅读体验。** 浏览器无障碍树里能找到数学角色，说明有结构暴露出来。具体屏幕阅读器能否以正确顺序读出上下标、不等式和分组，还需要设备、软件和读者参与验证。这次没有完成那一层实测。

所以我改的是公式的等价写法。一个很小的源码改动保住了两份阅读结果，也不用为了一个例子让全站接受更多标记。

## 迟到的成功也会写错页面

点一次复制，马上切到另一个分享面板。前一次复制过了半秒才成功，此时弹出「已复制」，读者会以为复制了哪一份内容？

[分享组件](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/blob/a8637b9b412dbce5a915f289079ae052370b13d2/frontend/share.ts)给操作分配递增的 `operationId`。新复制开始、重置面板、关闭、PJAX 换页或销毁时都会使旧编号失效。异步回调要改文字或移动焦点，得同时满足两个条件，编号仍然匹配，面板仍处于打开状态。第二次复制即使发生在同一个面板里，也要让第一次失效。

这个办法能挡住过期提示，却不能撤销已经发生的剪贴板写入。[站内搜索实践](/posts/hexo-typescript-local-search/hexo-typescript-local-search/)里也有类似的区分。两个查询可以共用一次索引下载，只有当前查询有权把结果显示出来。

### 为什么一个地方用了 Promise.race，另一个地方暂缓

SVG 布局工具等三件事里的第一件发生，浏览器交回报告、浏览器提前退出，或者等待超过 15 秒。`Promise.race` 只决定外层 Promise 跟随哪个结果。真正在收尾的是 [`finally` 里的代码](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/blob/a8637b9b412dbce5a915f289079ae052370b13d2/tools/check-svg-layout.ts)，清掉定时器，必要时终止自己启动的浏览器并等它退出，停止本地服务器，再移除这次创建的浏览器配置目录。

[评论系统迁移](/posts/gitalk-waline-twikoo-migration/gitalk-waline-twikoo-migration/)留下的场景不同。在本轮发布时的 Twikoo 2.0.19 中，公开 `init` 接口没有给调用方一个可用的取消或销毁方法；2026 年 12 月 18 日复核 Twikoo 2.0.20 后，这一公开接口边界没有变化。本站用独立挂载节点和 `initQueue` 串行初始化，避免新旧实例同时操作挂载。中止信号、序号和视图 ID 负责让过期结果失效。`AbortSignal` 还需要底层操作配合，发出信号本身无法让任意第三方任务停下。

如果只让调用方在超时后放行队列，旧初始化可能仍在继续。访问量接口 `getVisitorsCount` 还可能产生计数副作用，没收到响应也不能推断服务端没有处理。贸然重试可能多记一次访问。

这就是维护记录中 **C-05 暂缓** 的理由。保留串行化有代价，底层初始化如果一直不返回，后续挂载仍可能被堵住。给等待者加一个倒计时，解决不了这个问题。

## 构建结束后，哪些文件属于我

临时工作树检查会再建一份检出目录，用同一个提交构建，然后删掉它。这个流程里最需要写清楚的一个词是「它」。

假设受控目录叫 `build`，同层还有一个 `build-old`。字符串前缀相同不能证明后者在前者里面。[工作树工具](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/blob/a8637b9b412dbce5a915f289079ae052370b13d2/tools/check-linked-worktree.ts)用路径相对关系要求目标严格位于受控根目录之下，根目录自身也不行。目标已存在时检查符号链接及真实路径，目标尚未建立时向上寻找已存在的祖先，检查它会把后续写入带到哪里。

POSIX 和 Windows 的分隔符、盘符与大小写处理不同。工具按宿主平台解析路径，Windows 上还会做大小写归一化。源码考虑到这个分支，和在 Windows 上跑过这套流程，是两种证据。

发布目录也有归属问题。本站写的评论适配器和随站分发的第三方客户端放得很近。[资源清单](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/blob/a8637b9b412dbce5a915f289079ae052370b13d2/tools/runtime-artifacts.ts)记录来源，[生成物检查](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/blob/a8637b9b412dbce5a915f289079ae052370b13d2/tools/generated-privacy.ts)结合清单和第三方目录前缀划定范围。自有 HTML、XML、JSON、JS、CSS、SVG 和 TXT 都可能把作者没打算公开的文字带出去。只看文章页会漏掉订阅源和搜索索引。

模式扫描能抓住已知格式，识别不了所有私人叙述或几个普通事实组合起来暴露的身份。第三方文件也仍然需要按来源、版本和许可证维护。这一部分和[依赖审计与受控发布](/posts/hexo-dependency-security-and-controlled-release/hexo-dependency-security-and-controlled-release/)处理的是相邻的两件事。

## 换一个没有聊天记录的维护者

Phase 7 文章最后留了一个还没做的实验。换一个没有此前聊天上下文的维护者，给出仓库和普通维护任务，能不能自己找出改哪里、怎么验证、何时必须停下来？

这次发布前做了一次独立只读接管检查。第一次检查暴露出一些文档缺口。比如只看净化配置，很难知道模板还会在后面执行。知道怎样暂停 Pages 发布，也未必能找到一次正常回滚要验证什么。随后补了渲染顺序、历史文章入口、维护节奏和回滚步骤。这里能确认的是做过一次检查并按反馈修订了文档，修订后没有第二次独立验收的记录。

Phase 7 写进仓库的七项原则，可以用七个日常问题记住；其中第一条的当前工具链表述已随 2026-12-26 的 Node.js + pnpm 迁移更新为 Node-standard 与 pnpm-managed，其余原则继续适用。

1. **Node-standard / pnpm-managed**。拿到仓库先用什么安装和构建？从 `package.json` 取版本，用 `pnpm-lock.yaml` 冻结安装。
2. **TypeScript-standard**。自有代码按什么规则检查？以标准 TypeScript 配置和可执行测试为准。
3. **Node-compatible**。谁加载插件？保留 Hexo 能直接加载的 CommonJS 入口。
4. **Upstream-friendly**。升级主题时要维护多大一份差异？优先使用公开接口，把适配留在本站。
5. **Reproducible builds**。换一份检出目录还能得到相同的文章路径、日期和运行资源吗？用独立工作树比较。
6. **Secure-by-default**。外部数据没有通过检查时，页面会不会给出貌似可信的结论？把失败留在界面和测试里。
7. **Self-describing maintenance**。下一个人怎样知道这些决定？让仓库自己给出查证入口。

遇到疑问时，先用源码、配置和测试判断现在会发生什么。再读 [README](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/blob/a8637b9b412dbce5a915f289079ae052370b13d2/README.md) 与 [AGENTS](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/blob/a8637b9b412dbce5a915f289079ae052370b13d2/AGENTS.md) 找维护约定。Git、PR 和 CI 可以追到当时的修改及回滚点，文章解释可复用的推理。私人记录只留必要的本机运维证据。读者不需要拿到这些记录才能维护公开项目。

## 这次发布实际验证了什么

以下数字固定在 [PR #76](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/pull/76) 的发布时点。[从发布前到合并提交的差异](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/compare/6ac33cb7c3bb2cca8d988a30f1f093bccf311e8f...a8637b9b412dbce5a915f289079ae052370b13d2)包含 16 个普通提交、34 个变更文件和六项新增编译约束。没有新增依赖，也没有改锁文件。

- **本地构建。** Bun 1.4.5 下运行了标准检查、快速类型检查及 11 项类型诊断对照。主测试集通过 171 项，调用 `expect()` 共 18,348 次。比较加固前后的完整构建时，还单独看了公式、折叠面板、伙伴页和索引。独立工作树核对了 51 篇正式文章的路径与日期、89 个运行资源的哈希。
- **隔离浏览器。** 布局审计覆盖 43 张 SVG，也检查了异常退出、超时和资源清理。评论计数用隔离模拟覆盖零、负数、小数、异常响应和恢复，没有拿生产评论做实验。
- **GitHub。** [PR Build](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/actions/runs/49537696483) 和 [PR CodeQL](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/actions/runs/49537688852) 通过，PR 阶段跳过 Pages 上传及部署。合并后另有[主线构建与 Pages 部署](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/actions/runs/49538182117)和[主线 CodeQL](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/actions/runs/49538180329)记录。快速类型检查和诊断对照属于本地额外验证。
- **正式站点。** 一轮完整矩阵用六条路径、四个模拟宽度和深浅主题做了 48 次页面加载。另验了 12 个教学面板、分享与 PJAX。正式评论入口在验收浏览器中隔离。Atom 和 Sitemap 按条目标识比对，发现的是同时间戳条目的顺序差异，逐条内容一致。

有一次补测在 1280 像素浅色主题下等不到 `BFS` 的结果。保留原等待时间，补录请求和界面状态后，12 次查询都返回了三条结果，其中四次覆盖原场景。第一次为什么超时，证据仍然不够。谈判文章在 320 和 390 像素下的宽表溢出也仍然存在，发布前的页面已有同样现象。本轮专项验证使用 Chromium，没有覆盖其他浏览器、Windows 和真实移动设备。

## 写到这里，回到那个零

如果后来有人为了让界面整齐，想把所有横线换成零，我希望他能先找到一条会失败的测试，再从文档里读到当初为什么保留这个区别。这样他就能判断，究竟是上游协议变了，还是界面不小心作出了一个数据无法支持的承诺。

这个博客后续保持每周只读安全研究，每月或按需集中处理低风险维护，每季度或遇到重大变化时核对文档和实现。明确的高风险问题及时单独处理，没有实质变化就不开空 PR。

这篇给当前这轮工程建设收尾。以后再打开仓库，我更希望花时间写下一篇文章。能把时间留给写作，同时让下一位维护者知道一个零从哪里来、一个约束怎样才算保住了，就是这些规则值得留下的理由。

## 延伸阅读

- [TypeScript 编译选项参考](https://www.typescriptlang.org/tsconfig/)与[类型收窄](https://www.typescriptlang.org/docs/handbook/2/narrowing.html)
- OWASP 的 [JavaScript 与 TypeScript 安全指南](https://cheatsheetseries.owasp.org/cheatsheets/JavaScript_and_TypeScript_Security_Cheat_Sheet.html)和[跨站脚本防护指南](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html)
- [DOMPurify 配置说明](https://github.com/cure53/DOMPurify)与 [Hexo 标签插件](https://hexo.io/docs/tag-plugins)
- [KaTeX 输出选项](https://katex.org/docs/options.html)与 [W3C MathML Core](https://www.w3.org/TR/mathml-core/)
- MDN 的 [Promise.race](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/race) 与 [AbortSignal](https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal)
