---
title: 从 Hexo 到 Bun + TypeScript：个人博客工程现代化与可复现构建实践
comments: true
toc: true
donate: false
share: true
date: 2026-10-27 00:00:00
updated: 2027-01-02 00:00:00
categories: 网站与博客
tags:
- 博客
- Bun
- TypeScript

---
个人博客很容易落入一种尴尬状态：页面还能生成，旧命令也似乎还能跑，但没人能快速说清楚哪份代码是源文件、哪份是构建产物，CI 为什么和本机不同，以及删掉一个“看起来多余”的 JavaScript 会不会让 Hexo 悄悄失去插件。

我对这个 Hexo 博客做 Phase 7 整理时，目标并不是把静态站点包装成复杂应用，而是反过来减少维护变量：统一依赖和命令入口，为自有逻辑建立类型边界，让生成资源可以追溯，让 PR 验证与生产发布明确分开，并让下一次维护不依赖某段私人聊天记录。

这篇文章记录其中真正值得复用的设计取舍。评论数据迁移本身已经单独写在[从 Gitalk、Waline 到 Twikoo](/posts/gitalk-waline-twikoo-migration/gitalk-waline-twikoo-migration/)一文；更早的 pnpm/Bun 与 Waline 排错过程，则保留在[Hexo 博客迁移 Waline 与 Bun 的踩坑记录](/posts/hexo-waline-bun-notes/hexo-waline-bun-notes/)中。

<!-- more -->

## 为什么需要现代化

最初的问题并不是 Hexo 无法工作，而是几个边界逐渐混在了一起：

- 仓库已经声明 Bun，旧工作流却还可能沿用其他包管理器；
- 浏览器脚本、Hexo 插件和构建工具都叫“JavaScript”，实际运行环境却不同；
- 有些文件由构建生成但必须提交，有些目录只是缓存，两者容易被一起清理；
- 本地完整仓库能读取全部 Git 历史，CI 的浅克隆和 linked worktree 却未必具备同样布局；
- 评论系统独立于静态站点，前端还要处理 PJAX、路径和第三方资源许可；
- PR 验证与 Pages 生产发布共用一份工作流，如果条件写得含糊，就可能把“试一下”变成上线。

因此，这轮工作的衡量标准不是“用了多少新技术”，而是一个改动能否回答三个问题：源头在哪里、由什么合同验证、失败后边界是否清楚。

## Bun-first，但不排斥 Node

仓库最终采用的原则可以概括为：Bun-first、TypeScript-standard、Node-compatible、Upstream-friendly。

Bun 负责冻结安装、执行自有工具、运行测试和打包资源；TypeScript 为 `frontend/`、`plugins/`、`tools/` 与测试提供统一的源码和静态检查基线。但 Hexo 及 Kratos-Rebirth 仍使用上游发布的 JavaScript/EJS 接口，没有为了“全 TypeScript”维护一个私有主题 fork。

这也解释了为什么仓库同时存在 ESM 和 CommonJS：

```text
frontend/*.ts        --Bun browser/ESM--> source/comments/*.js
plugins/*.ts         --Bun node/CJS-----> scripts/*.js
tools/*.ts           --Bun runtime------> 构建与验证过程
```

浏览器评论代码以 ESM 发布；Hexo 会自动加载根目录 `scripts/` 下的 JavaScript，所以日期插件必须保留 Node-compatible CommonJS 入口。`plugins/date-from-git.ts` 是手写源，`scripts/date-from-git.js` 是生成文件，却也是正式运行接口。把后者仅仅视作“编译垃圾”删除，构建可能仍启动，文章日期行为却已经改变。

这种兼容层比重写 Hexo 加载机制更小，也更容易跟随上游。最初把自有工具集中到 Bun 与 TypeScript 的变化可以从 [统一自有工具链的提交](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/commit/f702bcb62f3ebb91e6610ad6af94d46722988a56)追溯。

## 类型检查不只有一个“通过”

类型验证被拆成三种职责：

1. `bun x tsc --noEmit` 是正式 TypeScript CLI 门禁，使用仓库的严格 `tsconfig.json`；
2. `bun check --no-script --no-pretty` 提供 Bun-native 快速反馈；
3. 独立 parity 测试用合成错误样例比较 Bun 与 TypeScript 的诊断码和位置。

这里最重要的不是让三个命令看起来整齐，而是承认它们不等价。快速检查适合缩短反馈时间，不能因为“更快”就替代标准编译器；parity 证明一组选定诊断当前一致，也不代表两个实现对所有 TypeScript 程序永久等价。当前 `bun run check` 会执行 TypeScript CLI、正式测试和内容检查，fast check 与 parity 则仍是独立入口，也没有被描述成 PR Workflow 自动完成的步骤。

[迁移到 TypeScript 7](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/commit/2cb50146f32b590608d41f7fa17474a8c7ee6cd8)与[增加 Bun 快速检查和诊断合同](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/commit/8e22b0a3f01b7ab245342f4d3d507cf8694fafb2)被拆成两个提交，也是为了先确认标准工具链，再单独验证加速路径。

自动测试保护的也不只是函数返回值。评论 Provider、路径规范化、PJAX 生命周期、Markdown 消毒、Git 日期、浅克隆、worktree 清理和运行资源清单都属于合同。测试数量会随功能增长，真正稳定的是它们保护的行为，而不是某次日志里的数字。

## 生成资源也是供应链的一部分

浏览器运行资源包含两类内容：本站维护的 TypeScript/CSS，以及从锁定依赖复制的客户端、样式、字体与许可证。`tools/runtime-artifacts.ts` 把它们放进同一份 manifest；后来加入的共享 KaTeX 与文章访问量仍沿用这条可追溯生成链，具体维护过程见[给 Hexo 博客补上数学公式、文章访问量与友链申请](/posts/hexo-katex-pageviews-friends-maintenance/hexo-katex-pageviews-friends-maintenance/)。

这份清单解决了几个容易被忽视的问题：

- 构建器不再各自硬编码输入输出；
- 检查器可以确认 ESM、CommonJS 与 CSS 的目标格式；
- vendored 文件必须与锁定依赖内容一致；
- locale 不能因“我当前不用这种语言”而随手删除；
- 客户端与许可证一起发布，避免只复制 minified 文件而遗失许可信息。

Twikoo 默认 Provider 和 `disabled` 本地预览共用同一套 dispatcher。普通构建采用源码默认值；预览覆盖只在对应构建进程中注入，不能改变下一次正式构建。页面运行时再按需加载本地 Twikoo 客户端，不从公共 CDN 临时取一个无法由锁文件证明的版本。

从 [Twikoo Provider 上线](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/commit/6376154c1b0cab895bd12c3400308fe961b3a340)到[退役 Waline 运行链](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/commit/cc7accd975a9e68f698c72e3b639464a0bc2eaee)分成两步，目的同样是让切换和清理具有不同的回退边界。

## Git 日期、浅克隆与 linked worktree

文章没有显式 `date` 或 `updated` 时，本地插件会从 Git 历史恢复时间。普通 checkout 的 `.git` 是目录，`isomorphic-git` 可以直接读取对象库，并按 blob 身份跟踪内容未变、目标唯一的改名。若浅克隆只记录父提交 OID、却没有对应对象，插件只能把最老的可见提交当作边界；正式 CI 因此仍使用 `fetch-depth: 0` 获取完整历史。

detached linked worktree 又是另一种布局：工作目录中的 `.git` 是指向私有 gitdir 的文本文件，对象和引用通过 `commondir` 共享。与其假设库函数能把这种布局当普通仓库处理，兼容分支明确使用参数数组调用只读 Git CLI，并设置 `GIT_OPTIONAL_LOCKS=0`。缺少 Git CLI 时直接报出原因，而不是悄悄把当前时间写成文章历史。

仅让这一分支单元测试通过仍不够。[worktree 与运行资源兼容提交](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/commit/6dbf0915bb738a2a05850ea006642750896909c2)建立了快照模型，随后 [Ubuntu CI 门禁](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/commit/17ca2967bdf7f64da97caa82ee8f2342dd29fe02)在同一 HEAD 上创建真实 detached worktree，重新冻结安装并完整构建，然后比较：

```text
全部文章的生成路径与渲染日期
manifest 中运行资源的 SHA-256
临时 worktree 构建后的 Git 状态
```

它没有对整个 `public/` 做盲目的字节镜像。重复 clean build 中，`search/index.html`、`search-index.json` 与 `sitemap.xml` 可能出现已知的字节差异。仓库自动合同关注文章 URL、渲染日期与受控运行资源；搜索索引 JSON 和 Sitemap XML 的可解析性是在独立生产验收中额外检查的，不是现有自动门禁。三个文件的已知字节差异本身不直接构成回归，但新出现或无法解释的差异仍须调查，不能为了绿灯放宽合同。

## CI 安全与发布隔离

可复现构建不仅是 `bun install --frozen-lockfile`。依赖从哪里解析、CI 拿到多少权限、哪种事件能部署，也属于同一个问题。

当前仓库级 `bunfig.toml` 使用 npm 官方 Registry，锁文件承担完整依赖图与完整性信息。这样 CI 不依赖维护者机器上的用户级镜像设置。第三方 GitHub Actions 则固定到完整 Commit SHA；普通 build job 只有 `contents: read`，checkout 不保留凭据。仅在 `push` 到 `main` 时，artifact 上传和 deploy job 才会启用 `pages: write` 与 `id-token: write`。

因此，临时分支的 Draft PR 可以真实运行 Ubuntu 安装、检查、构建和 linked-worktree 门禁，同时 artifact 与 deploy 必须保持 skipped。验证分支在 PR 关闭后删除，正式 `main` 是否发布则是另一份明确授权。

[Actions 固定与权限收敛](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/commit/96f29de4f542d9079ad4fd6d4935b17a0baee33f)和[仓库 Registry 统一](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/commit/43fd59466c1c863159444d1f120333e4144840d7)都经过独立验证。它们降低了供应链和误部署风险，但“当前检查通过”从不等于所有漏洞已经消失；依赖公告、上游修复和权限变化仍需持续审查。

## 从重构走向精简

现代化完成后，下一步不是继续堆工具，而是辨认哪些东西真的可以删。Hexo 旧 `deploy` script、空 deploy 配置和没有读取方的旧 plugin 列表，在调用关系和构建结果确认后才由[独立配置清理提交](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/commit/cd624595a7e0b1bf7cd505f2d83ea63feb87a475)移除。

相反，下面这些项目虽然容易被误判为历史包袱，却仍承担正式职责：

- `scripts/date-from-git.js` 是 Hexo 能加载的 CJS 接口；
- `source/comments/` 是 Pages 实际发布的浏览器资源；
- Twikoo locale 与 LICENSE 是 vendored 客户端的一部分；
- 主题里的 `waline-comment-count` 等名字只是上游兼容 class，不能据此删除；
- lockfile、内容合同和历史文章分别承担复现、回归与背景说明。

维护知识也采用同样的分工：README 面向访客，根 `AGENTS.md` 给维护者提供 Source of Truth 和安全边界，测试表达可执行行为，Git 历史记录具体变化，博客文章解释为什么这样设计。这样做的目标不是建立文档体系，而是让新维护线程无需私人记忆也能找到入口。

## 经验、限制与下一步

这轮整理留下的经验并不局限于 Hexo：

1. 先画清运行环境，再决定模块格式；“统一语言”不等于“统一加载器”。
2. 快速检查、标准门禁和 parity 各自回答不同问题，不应互相冒充。
3. 生成文件是否提交，取决于部署接口与复现策略，而不是文件扩展名。
4. 处理 Git 历史时必须真实覆盖浅克隆和 worktree，不能只在日常 clone 中验证。
5. 删除配置前先找读取方；没有证据的“清爽”通常只是把故障推迟到发布时。
6. PR 构建和生产部署应由可审查的事件条件隔开，而不是依赖操作者记得不要点某个按钮。

它也仍有明确限制。现有合同能验证 Provider 选择、DOM 更新条件、PJAX 事件处理和生成资源，但没有取代真实浏览器中的长期交互测试；评论提交、登录和管理后台更不属于静态仓库验收。Quickstart 监测已经有自然 schedule 的成功记录，但尚未出现需要创建 `upstream-sync` Issue 的真实 `changed=true` 场景。Dependabot 有历史更新记录，不过切换到 Bun ecosystem 和统一 Registry 之后，仍需等待新的自然更新 PR 才能证明整条新路径。

下一步计划是从完全没有此前对话的维护线程出发，只读取仓库、Git 历史、README、`AGENTS.md` 和合同，观察它能否准确恢复边界并提出小而安全的修改。这个恢复测试在本文发布时尚未执行，因此不能写成已经完成的成果。

最终，这个博客并没有因为 Phase 7 变成一套平台。它仍是 Hexo、一个上游主题和一组静态文件；变化在于每层现在有了更清楚的来源、验证方法和停止边界。对个人项目来说，这种“足够可复现、足够可解释，但不过度建设”的状态，才是现代化真正要达到的结果。

## 2026-12 后续：工程边界进入真实维护

2026 年 12 月的集中维护实际使用了这套工程边界：安全依赖先通过独立 PR 更新，Twikoo 评论前后端随后分阶段发布；冻结安装、完整测试、生产构建、linked worktree、GitHub Actions 和 Pages 验收都产生了新的真实证据。它说明 TypeScript 与运行资源合同不仅描述一次重构，也能约束后续维护。

这次集中维护结束时，没有执行完全脱离此前对话的 clean-context recovery，因此当时该项仍未完成。更完整的供应链判断、混合版本评论测试和证据边界，见[从依赖审计到受控发布](/posts/hexo-dependency-security-and-controlled-release/hexo-dependency-security-and-controlled-release/)。

后来在 [CSTP 1.0 的工程复盘](/posts/arkts-inspired-typescript-hardening/arkts-inspired-typescript-hardening/)里做了一次独立只读接管检查：新维护线程只依据公开仓库和规范恢复入口，检查暴露的文档缺口随后得到修订。这次验收只覆盖一次只读接管，修订后没有第二次独立验收记录，因此不能写成 clean-context recovery 已完全闭环。

2026 年 12 月 18 日，Bun-native 管理进一步收敛：`package.json` 增加 `packageManager: bun@1.4.5`，项目脚本统一使用 `bun x`，`bunfig.toml` 设置 `saveTextLockfile = true`，并由文本 `bun.lock` 承担可审查的依赖锁定；Registry 继续指向 npm 官方源。`package.json` 仍保留作生态兼容入口，相关改动见 [PR #81](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/pull/81)。

## 2026-12-26 后续演进：Node.js + pnpm 原生化

2026 年 12 月 26 日，博客在保留此前 Bun 历史记录的基础上完成工具链收敛：当时构建与检查由 Node.js 26.15.1、pnpm 12.30.1、TypeScript 7.1.2 和 esbuild 0.28.2 负责，Hexo 8.1.2 与 Kratos-Rebirth 3.0.1 继续沿用上游接口。迁移主要是工程治理决定：测试回到标准的 `node:test` 与 `node:assert/strict`，移除仅为模拟旧 API 的通用 expect 层，减少双检查器与高变动工具链的维护面。这与具体 CVE 的修补是不同问题；已知依赖公告仍通过版本更新、锁文件、签名与引擎审计单独处理。

原业务测试的行为合同保持不变，断言迁移到 `node:assert/strict`，只保留 `tests/assertions.ts` 中的 `assertContains`、`assertNotContains` 与 `assertCloseTo` 三个最小领域辅助函数。浮点比较明确保留容差、`NaN` 失败以及 `+Infinity` / `-Infinity` 等价规则。`tests/expect.ts` 与 `tests/expect.test.ts` 已删除；默认测试数因此从 217 变为 212：移除 7 项只验证旧兼容层的测试，新增 2 项最小领域断言测试，其余业务测试函数数量不减少。测试数量只是本次迁移快照，不写成永久合同。

类型检查只保留 `pnpm run check:types` 作为正式严格 TypeScript 门禁。11 项严格编译器诊断案例继续作为 `pnpm run test:typecheck-diagnostics` 保留，用于类型系统或工具链改动的回归，不再声称是 Bun 与 TypeScript 的 parity。Deno 候选在本轮没有完成 Gentoo musl 实机验收，Go 原型也没有形成经过验证并正式采用的博客工具链方案；因此本轮没有引入未经验证的替代路线，也没有新增自有的 Rust、Go 或 Wasm 业务代码。pnpm 继续管理 Node 生态与唯一锁文件，当时 esbuild 使用其成熟的分平台 Go 二进制完成打包，项目只消费经过审计的上游产物。

Lean 验证层保持不变：LFVP 1.0 仍使用 Core/Std，不引入 mathlib、FFI 或 Wasm，69 项受审定理通过独立离线门禁验证，普通检查与构建不依赖 Lean。供应链方面，候选使用 Node.js 26.15.1、jsdom 31.3.0 与审查过的 `pnpm-lock.yaml`；`pnpm audit` 未发现已知漏洞，`pnpm audit signatures` 核验 295 个包的 registry 签名，`pnpm audit engines` 未发现不兼容包。这些只是 2026-12-26 的审计快照，不代表永久安全保证。

跨平台接续与历史回滚路径记录在仓库的 [`docs/MAINTENANCE.md`](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/blob/main/docs/MAINTENANCE.md)。生产部署与线上核对已于 2026-12-26 完成（主线 `7aaa85b` 经 Build、Proofs 与 Pages 部署成功），Gentoo 系统 Bun 已退役；Ubuntu CI 已在本候选上通过。2026 年 12 月 27 日，Windows 11 使用 Node.js 26.15.1 和 Scoop pnpm 12.31.0 完成原生迁移，进入项目后选择锁定的 pnpm 12.30.1；冻结安装、严格类型检查、合同测试、内容检查、Hexo 构建、生成结果检查及 11 项独立诊断回归通过；本轮共 212 项合同测试通过，`pnpm audit` 未发现已知漏洞，295 个包的 registry 签名核验与引擎审计通过。Windows 全局 context-mode 2.2.25 改由 pnpm 管理，Codex hooks 检查通过，独立 Bun 及其专属残留已清理。Gentoo glibc 仍待实机验收。

2027 年 1 月 1 日，正式严格类型检查器在保持 TypeScript 7.1.2 语言语义与 `tsconfig.json` 不变的前提下迁移到 TSRS 7.1.2。`pnpm run check:types` 改为调用完整模式 `tsrs --noEmit`，原 Microsoft TypeScript 直接依赖已被替换，诊断合同扩充至 15 项。基线源码上 299 个检查文件与 96 个 compiler lib 哈希对照一致，Windows 11 实测完整检查 wall 中位数由 147.408 ms 降至 72.381 ms，峰值 Working Set 中位数降低 28.9%；Gentoo musl 仍为未实机验证状态。详见 [TSRS 7.1.2 等语义迁移实测](/posts/tsrs-native-typecheck-migration/tsrs-native-typecheck-migration/)。

## 2027-01-01 后续：Rolldown + Lightning CSS 接管构建

2027 年 1 月 1 日，浏览器 ESM 与 Hexo CommonJS 仍由同一入口构建，但打包与独立 CSS 处理迁移到 Rolldown 1.6.0 与 Lightning CSS 1.33.0，esbuild 0.28.2 从 `package.json` 与锁文件退役；最后的 esbuild 稳定基线是提交 `b84c632b6252892fa20177d3a8d50ab8afc16a31`。迁移通过 PR #106 合并为 `52a6f59cfb5ad4b862c94809251cb1a9fcc4983f`，没有改动业务 `frontend/`、`plugins/`、Hexo 或主题源码。`tools/runtime-css.ts` 只处理独立 CSS 的转换与压缩，并明确拒绝 `@import`、`url()` 与文件依赖，避免把局部转换误当成完整 CSS 打包。TSRS 7.1.2 与 TypeScript 7.1.2 语义保持不变。

验证基线：`pnpm run check` 的 225 项合同测试、15 项严格诊断、72 项 Lean 审计定理与生成结果检查全部通过；clean build 生成 333 个输出文件；`pnpm audit` 未发现已知漏洞，287 个包签名与引擎审计通过；3 次独立构建均生成 90 个运行资源并得到相同 manifest 哈希。自有 bundle 原始体积从 383,575 字节降到 363,331 字节（-5.28%），gzip 从 118,666 字节降到 115,605 字节（-2.58%）；本机运行资源构建中位数约 197 ms，完整 clean build 约 14,341 ms，仅作当日快照。Windows 11 x64 与 Ubuntu CI 已通过，Gentoo musl 仍为 `NOT TESTED`。

## 参考实现与记录

- [项目维护入口 AGENTS.md](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/blob/main/AGENTS.md)
- [当前构建工作流](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/blob/main/.github/workflows/build.yml)
- [运行资源清单](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/blob/main/tools/runtime-artifacts.ts)
- [Git 日期插件源码](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/blob/main/plugins/date-from-git.ts)
- [linked-worktree 合同](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/blob/main/tools/check-linked-worktree.ts)
- [2026-10-27 生产构建记录](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/actions/runs/40380298550)
