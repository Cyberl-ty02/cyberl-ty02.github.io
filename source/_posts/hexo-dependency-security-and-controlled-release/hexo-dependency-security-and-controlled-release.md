---
title: 从依赖审计到受控发布：个人博客供应链安全与长期维护实践
comments: true
toc: true
donate: false
share: true
date: 2026-12-07 00:00:00
updated: 2027-01-02 00:00:00
categories: 网站与博客
tags:
- Hexo
- Bun
- 博客

---
个人博客的生产端通常只是静态文件，但构建链、评论前端、部署平台和第三方验证码仍然构成一条真实的软件供应链。一次依赖公告可能只落在本地工具里，也可能穿过浏览器运行时；一次“部署成功”也可能只说明上传完成，没有说明新旧客户端与后端能否配合。

我在 2026 年 12 月对 Cyberl Blog 做了集中维护：更新安全依赖，把 Twikoo 从 2.0.15 协调升级到 2.0.19，建立隔离评论测试，并分阶段发布。本文不逐项列版本流水，而是记录这次维护中可复用的判断方法，以及哪些结论已经被实际验证、哪些仍然只是未完成的测试任务。

> **版本快照说明（2026-12-20）**：本文主体保留 2026-12-07 的 Twikoo 2.0.15 → 2.0.19 验收记录，不把后续结果倒写进当时的测试矩阵。Twikoo 客户端与 `twikoo-netlify` 后端已在 2026-12-18 进一步升级到 2.0.20；当前状态见文末“2026-12-18 后续更新”以及公开的 [TURNSTILE.md](https://github.com/Cyberl-ty02/twikoo-netlify/blob/main/TURNSTILE.md)。

<!-- more -->

## 先把“公告”变成“路径”

依赖审计给出的是一组受影响的包和版本范围，不是对整个系统的风险判决。一个公告位于仅用于本地文档生成的开发依赖中，与位于浏览器运行时或服务端评论函数中的同名依赖，暴露面并不相同；即便在危险路径上，还要继续检查实际调用形式和输入是否可控。

这次维护没有直接执行无差别的全量升级。流程是：

1. 用 `bun audit`、`npm audit` 和 `bun pm ls --all` 找到公告、已解析版本和父依赖路径。
2. 对照上游安全公告判断受影响函数与版本条件。
3. 搜索博客自有代码是否调用该函数，以及调用方能够传入什么数据。
4. 优先选择上游已兼容的补丁版本；只有父依赖尚未放宽范围时，才考虑最小 override。
5. 用冻结安装、完整测试、真实构建和生成资源比对证明替换没有破坏调用约定。

这里必须区分“扫描没有报告已知公告”和“系统没有漏洞”。前者只描述某次扫描使用的公告数据库和依赖图，不能覆盖零日漏洞、平台配置、业务逻辑或未执行的代码路径。

## 跨主版本依赖不能只看版本号

这次最典型的兼容问题是博客构建链中的 `glob`、`minimatch` 与 `brace-expansion`。受公告影响的旧链不能继续保留，但单独把最深层包调到新主版本也不会自动得到一个可工作的组合。

第一次尝试把 `brace-expansion` 固定在较旧的兼容版本时，`minimatch` 11 期望的 `expand` 接口并不存在，直接调用失败。在 **Release A 的历史快照** 中，由锁文件同时固定：

```json
{
  "overrides": {
    "brace-expansion": "5.0.12",
    "glob": "15.0.0",
    "minimatch": "11.0.10"
  }
}
```

这组数值只对应 2026-12-07 的维护记录；迁移前的 `bun.lock` 可在 [5525a780 历史基线](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/blob/5525a78031d4ec392d4899f96cdf73d6fa8673b2/bun.lock) 查看，当前覆盖项与传递依赖以 [`package.json`](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/blob/main/package.json) 和 [`pnpm-lock.yaml`](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/blob/main/pnpm-lock.yaml) 为准。

版本号只是入口。真正需要证明的是父依赖所调用的 CommonJS/ESM 接口、Stylus 与 EJS 的实际执行路径，以及 Hexo 构建仍能完成。跨主版本 override 会缩窄未来的依赖解析空间，因此它属于有理由、有验证、需要持续观察的技术债，不应被当成永久修复。

## 本地和 CI 必须从同一份锁开始

> 以下命令、Bun-first 原则和双层类型检查属于 2026-12-07 的历史快照；2026-12-26 的工具链迁移与当前入口见文末“2026-12-26 后续更新”。

当时的博客工程采用 Bun-first，但“运行环境是 Bun”不等于所有第三方代码都能跳过 Node 兼容性检查。构建阶段使用冻结安装：

```bash
bun install --frozen-lockfile
bun run check
bun run build
```

`--frozen-lockfile` 让本地安装和 CI 从相同解析结果开始；没有它，验证可能在无意中改写锁文件，随后测到的只是本机新解析出的依赖图。当时项目还保留两层不同的类型检查：

- TypeScript CLI 的 `tsc --noEmit` 属于标准门禁；
- Bun 原生 `bun check --no-script --no-pretty` 用于当时的快速检查；
- 当时的 parity 测试比较关键诊断，防止两种检查方式悄悄出现分歧。

这些命令回答的问题不同，不能让较快的检查替代标准门禁。项目仍把 Hexo、Kratos-Rebirth 与 Twikoo 当作上游 JavaScript 依赖，只为博客自有 TypeScript 建立模块和检查边界，没有为了“统一语言”去 fork 整条上游链。

## 生成资源需要来源和终止条件

浏览器评论代码、Hexo 实际加载的 CommonJS 日期插件、KaTeX 字体和 Twikoo locale 都不是“看起来像构建产物”就能删除的文件。它们承担明确的部署接口，因此运行资源被登记在 [`tools/runtime-artifacts.ts`](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/blob/main/tools/runtime-artifacts.ts) 中，由构建器生成并校验。

linked worktree 检查进一步在临时 detached worktree 中执行冻结安装和构建，然后比较普通 checkout 与 linked worktree 的文章路径、渲染日期和运行资源 SHA-256。它覆盖了普通 clone 很容易遗漏的 `.git` 文件与 `commondir` 场景。

这层验证仍有边界：合同比较资源和文章集合，不等同于对所有 JSON、XML 或浏览器行为的完整证明。新的差异仍要调查，不能为了让构建通过而放宽合同。

## Turnstile 为什么只使用 Twikoo 原生能力

历史评论验证码曾出现“没有看到交互按钮”的现象。阅读 Twikoo 2.0.15 的 `TkSubmit.vue` 后可以确认：Turnstile 并不在评论框加载时立刻显示，而是在用户点击“发送”后才调用 `turnstile.render()`；取得 token 后再提交评论。因此，页面初始状态没有按钮，与当时组件的行为一致。

在本次实际核查的 Twikoo 2.0.15 与 2.0.19 中，原生 provider 包括 Turnstile、Geetest v4 和 Cap；这两个版本的客户端与配置没有 hCaptcha provider。这个结论只覆盖核查过的版本，不能外推到 Twikoo 的全部历史或未来版本。若要给 hCaptcha 增加私有支持，就要同时修改客户端、服务端配置白名单、翻译、测试和文档。这会把一个可上游维护的依赖变成博客私有分叉，也容易让前后端验证逻辑失配。因此本次保留原生 Turnstile，没有自行拼接第二种验证码实现。

验证码也不应被当作万能防垃圾方案。Twikoo 自带的频率限制、长度约束、屏蔽词、人工审核和可选的垃圾评论隐藏仍应保留，并按真实滥用模式组合使用。

## 四组兼容矩阵比单点升级可靠

评论系统由浏览器客户端和服务端函数组成。两者分别部署，所以不能只测“新前端 + 新后端”：

| 客户端 | 后端 | CAPTCHA 关闭时的隔离交互结果 |
| --- | --- | --- |
| 2.0.15 | 2.0.15 | 通过 |
| 2.0.15 | 2.0.19 | 通过 |
| 2.0.19 | 2.0.15 | 通过 |
| 2.0.19 | 2.0.19 | 通过 |

这四个组合是在本地回环服务中完成的浏览器交互测试：每个后端都通过 Twikoo 官方 `createNetlifyFunc({ database })` 工厂注入内存数据库和合成评论，并未启动或连接 MongoDB。矩阵覆盖配置读取、合成评论读取、普通提交、回复、草稿保留、失败重试与页面路径重挂载，CAPTCHA 在这些检查中保持关闭。另有一组两版后端的管理员/API 测试，以及用官方 Turnstile 测试密钥分别验证的版本级成功与失败分支。页面路径重挂载、真实生产页面中的 Kratos-Rebirth PJAX，以及完整 CAPTCHA 生命周期是三类不同的证据，不能互相替代。

浏览器证据来自一个无头 Edge 环境，以及 1280、768、390、320 像素的 viewport 模拟；它们不是物理移动设备，也不构成多浏览器全面兼容证明。另有一个独立的远程 Netlify 测试项目，在 Node 24 上使用 `/tmp` 中的 LokiJS 存储运行 Twikoo 2.0.19：配置接口返回正确版本，`2.0.15` 与 `2.0.19` 形状的提交、回复创建与读取、评论计数，以及管理员搜索、更新和删除均通过，最终清理后评论数为零。这组远程检查确实包含测试数据写入和 CRUD，不只是函数部署或网络链路验证；但 LokiJS 与合成请求不能替代真实生产 MongoDB、真实评论迁移或 MongoDB 特有并发语义的验收。

这些证据支持前后端可以分阶段发布，却不支持夸大成完整的 CAPTCHA 验收。token 过期、重放、供应商故障、重试、中国大陆及其他网络路径并未全部测试；官方测试密钥通过也不代表生产密钥和真实挑战的所有失败路径已经覆盖。

## Release A 与 Release B 为什么分开

这次发布拆成两条独立边界：

- **Release A** 处理博客安全依赖和非评论运行的升级，先通过 [PR #65](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/pull/65) 与 [PR #66](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/pull/66) 进入 `main`，让普通 CI、CodeQL 和 Pages 发布先被单独验证。
- **Release B** 才同时处理评论前后端。后端先通过 [`twikoo-netlify` PR #1](https://github.com/Cyberl-ty02/twikoo-netlify/pull/1) 上线 2.0.19，再通过 [博客 PR #67](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/pull/67) 更新固定客户端资源。

拆分后，如果 Twikoo 或 Turnstile 出现问题，就不必在一组安全依赖、主题构建和评论发布混在一起的提交中猜测原因。前端和后端也保留各自可正常回退的版本，不通过改写历史掩盖故障。

## Netlify 预览不等于数据库隔离

后端使用 Modern Netlify Functions，生产运行在 Node 24。Netlify Deploy Preview 可以提供独立函数部署，却不会自动替换生产数据库连接和密钥；如果预览环境仍继承 `MONGODB_URI`，它仍然可能访问生产数据。

因此本次实际用于数据验收的条件分成两层：

- 本地四格浏览器矩阵使用回环后端，并通过 `createNetlifyFunc({ database })` 注入内存数据库与合成评论；
- 独立 Netlify 测试项目在 Node 24 上使用 `/tmp` 中的 LokiJS 存储，完成 `2.0.15`/`2.0.19` 形状请求、回复、计数和管理员 CRUD，结束后清空合成数据；
- 两种隔离环境都没有启动或连接生产 MongoDB，也没有使用真实评论或生产数据库凭据；
- 验证码使用测试 Site Key 和 Secret；
- 日志、脚本和报告不导出生产评论正文、访客 IP 或管理员凭据；
- 真实生产验收只读取公开配置和评论数量，不写入测试评论。

远程隔离站参与了合成数据写入、旧版形状请求兼容和管理员操作，不能概括成“只验证网络与部署”。不过 LokiJS 只是隔离测试存储，不能据此宣称已经在真实生产 MongoDB 上完成同等 CRUD 或数据迁移验证。生产 2.0.19 上线后，页面已加载新客户端，评论计数正常，真实 Kratos-Rebirth PJAX 完成页面切换，Turnstile 在提交入口出现。本次生产验收没有写入或删除评论。更早的 2.0.15 人工正常评论测试也不能自动证明 2.0.19 接收真实写入，所以这里明确保留“未执行生产写入”这一边界。

## 浏览器缓存会放大非原子发布

前端和后端无法在同一时刻切换，浏览器还可能继续持有旧客户端。对用户来说，最危险的组合不是发布过程本身，而是新旧版本重叠期间的缓存行为。

这次为客户端资源加入与版本绑定的查询参数，在真实页面中确认加载的是 `twikoo.min.js?v=2.0.19`，并使用清空缓存后的新会话再次验收。后端配置接口则通过只读请求确认返回 2.0.19。这组证据说明所测试的新会话没有继续请求旧客户端；它不能推断所有访客、代理缓存或既有标签页已经全部切换。

缓存参数不能替代协议兼容，只是让发布边界可观察。真正的兼容基础仍来自前面四组混合版本测试。

## UUID override 是当前修复，也是后续债务

Twikoo 后端通过腾讯云 SDK 间接引入 `uuid`。当时 Tencent SDK 对父依赖声明的是 `^9.0.1`；公开公告 `GHSA-w5hq-g745-h8pq` 则影响 `<11.1.1`。当前已知调用只使用 `uuid.v4()`，且没有传入调用方缓冲区。后端最终把解析结果 override 到 `uuid@11.1.1`，使当时的最终审计不再报告该公告；这个修复跨越了父依赖声明的主版本边界。

这解决了当前公告与当前代码路径，却没有消除未来兼容风险：父依赖声明仍停留在 9.x，下一版 SDK 或 `uuid` 也可能改变接口。长期策略应是复查上游依赖范围、重新运行冻结安装与评论集成测试，并在上游更新后删除不必要的 override。

## 保留证据，也清理可再生产物

一次维护结束后，真正需要长期保留的是：

- 发布提交、PR、CI 和部署之间的对应关系；
- 依赖公告、实际解析图和修复理由；
- 混合版本矩阵与验证码测试边界；
- 当前生产版本、回滚入口和尚未测试的场景；
- 评论数据的最小必要备份与隔离恢复方案。

`public/`、Hexo 的 `db.json`、临时浏览器 profile、失败下载和一次性测试脚本属于可再生产物或低价值中间文件，应先盘点、确认未被其他任务使用，再按精确路径清理。许可证、声明过的 locale、运行资源清单、生产配置和私人合法备份不能被“磁盘清理”一并处理。

## 这次维护留下的方法

我最后保留下来的原则是：

1. 公告只是线索，真实暴露面必须结合依赖路径与调用方式判断。
2. 安全版本必须由锁文件证明，跨主版本 override 需要接口级验证。
3. 生成资源是否提交取决于生产接口，不取决于扩展名。
4. 评论前后端升级要测试混合组合，不能只验证最新搭配。
5. Deploy Preview 不是数据库隔离，测试库和测试密钥应明确分离。
6. 部署成功、页面只读可用和真实写入验收是三件不同的事。
7. 审计清零是历史快照，不是永久安全声明。
8. 清理必须保留证据、回滚和可恢复边界。

这套方法没有把个人博客扩成平台。它只是把现有小系统的依赖入口、生成边界、评论兼容性和发布顺序说明白，使下一次维护可以从可复核的证据开始，而不是从“应该没问题”开始。

依赖版本锁定以后，自有代码如何判断一批评论计数能否使用、渲染后的公式是否还保留约束？这两个例子见后续的 [CSTP 1.0 工程复盘](/posts/arkts-inspired-typescript-hardening/arkts-inspired-typescript-hardening/)。

## 2026-12-18 后续更新

2026 年 12 月 18 日，Twikoo 客户端与 `twikoo-netlify` 后端进一步升级到 2.0.20，分别通过[博客 PR #81](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/pull/81) 与[后端 PR #3](https://github.com/Cyberl-ty02/twikoo-netlify/pull/3)进入各自 `main`。后端先发布，随后更新博客固定客户端和缓存版本；原生 Turnstile 继续保留，固定版本源码复核显示相关路径未变。Twikoo 2.0.20 的[发布记录](https://github.com/twikoojs/twikoo/releases/tag/2.0.20)主要涉及 Server 酱 Max 推送与内部依赖维护，运维边界继续记录在 [TURNSTILE.md](https://github.com/Cyberl-ty02/twikoo-netlify/blob/main/TURNSTILE.md)。本文的四组 2.0.15/2.0.19 矩阵保持为历史证据，不冒充 2.0.20 的测试结果；生产 2.0.20 同样没有进行真实评论写入、删除或完整 token 生命周期验收。

截至 2026 年 12 月 18 日的 Bun 历史快照中，博客侧管理进一步收敛：`package.json` 声明 `packageManager: bun@1.4.5`，脚本统一使用 `bun x`；`bunfig.toml` 指向 npm 官方 Registry，并启用 `saveTextLockfile = true` 维护文本 `bun.lock`。当时 TypeScript 为 7.1.2，`overrides` 已更新为 `brace-expansion 5.1.6`、`dompurify 3.5.1`、`fast-xml-parser 5.12.1`、`form-data 4.0.7`、`glob 15.0.8`、`minimatch 11.0.18`、`ws 8.23.3` 等兼容版本；完整集合和传递依赖以当时 [`package.json`](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/blob/5525a78031d4ec392d4899f96cdf73d6fa8673b2/package.json) 与 [`bun.lock`](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/blob/5525a78031d4ec392d4899f96cdf73d6fa8673b2/bun.lock) 为准。与 Hexo 当时依赖范围或日期语义不兼容的 `hexo-front-matter` 5.x、`cross-spawn` 8.x 和 `js-yaml` 5.x 没有强行升级。

## 2026-12-26 后续更新

博客构建当时迁移到原生 Node.js 26.15.1、pnpm 12.30.1、TypeScript 7.1.2 与 esbuild 0.28.2。当前唯一 npm 生态锁文件是 [`pnpm-lock.yaml`](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/blob/main/pnpm-lock.yaml)，冻结安装与审计入口为：

```bash
pnpm install --frozen-lockfile --ignore-scripts
pnpm run check
pnpm audit
pnpm audit signatures
pnpm audit engines
```

在 2026-12-26 的本地候选审计中，`pnpm audit` 未发现已知漏洞，`pnpm audit signatures` 核验了 295 个包的 registry 签名，`pnpm audit engines` 未发现不兼容包。这些结果是当时的审计快照，不代表未来不会出现新公告。旧的 Bun 检查、parity 结论与锁文件仅代表迁移前历史；测试已改用 `node:test` 与 `node:assert/strict`，类型检查只保留 `pnpm run check:types`，11 项严格编译器诊断作为 `pnpm run test:typecheck-diagnostics` 保留。更完整的演进说明见[Phase 7 工程的 2026-12-26 后续演进](/posts/hexo-bun-typescript-phase7-modernization/hexo-bun-typescript-phase7-modernization/)。

## 公开参考

- [博客依赖与运行资源清单](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/blob/main/package.json)
- [当前构建工作流](https://github.com/Cyberl-ty02/cyberl-ty02.github.io/blob/main/.github/workflows/build.yml)
- [Twikoo 2.0.19 发布记录](https://github.com/twikoojs/twikoo/releases/tag/2.0.19)
- [从 Twikoo 2.0.15 到 2.0.19 的变更](https://github.com/twikoojs/twikoo/compare/2.0.15...2.0.19)
- [Twikoo 2.0.20 发布记录](https://github.com/twikoojs/twikoo/releases/tag/2.0.20)
- [从 Twikoo 2.0.19 到 2.0.20 的变更](https://github.com/twikoojs/twikoo/compare/2.0.19...2.0.20)
- [Twikoo Netlify 的 Turnstile 运维说明](https://github.com/Cyberl-ty02/twikoo-netlify/blob/main/TURNSTILE.md)
- [Cloudflare Turnstile 服务端验证](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/)
- [Netlify Functions 文档](https://docs.netlify.com/build/functions/overview/)
- [历史参考：Bun 锁文件与冻结安装说明](https://bun.sh/docs/pm/lockfile)
- [Hexo 文档](https://hexo.io/docs/)
- [`GHSA-w5hq-g745-h8pq`](https://github.com/advisories/GHSA-w5hq-g745-h8pq)

文章中的版本、提交和 CI 结果都是 2026 年 12 月的维护快照；长期正确性以当前锁文件、可执行合同和最新上游安全公告为准。

2026-12-27 在 Windows 11 上完成 Bun 退役后，再以项目锁定的 pnpm 12.30.1 复核：完整构建通过，212 项合同测试与 11 项诊断回归均通过；三项 pnpm 审计通过，仍有 295 个包的 registry 签名得到验证。此处记录 Windows 当日的验收结果，后续以冻结锁文件和实际审计为准。

## 2027-01-01 后续更新：严格类型检查迁移到 TSRS

2027 年 1 月 1 日，博客正式类型检查器从 Microsoft TypeScript 7.1.2 迁移到 TSRS 7.1.2。`pnpm run check:types` 现在仍是对外唯一正式入口，但内部改为完整模式的 `tsrs --noEmit`；`tsconfig.json`、业务源码、Hexo 主题、搜索、评论、分享、教学模拟器和 Lean 证明均未改动。迁移前用同一基线源码对照了 299 个检查文件与 96 个 compiler lib 的内容哈希，原有 11 项严格诊断和额外 20 类语义场景全部一致；正式诊断合同补充到 15 项。Windows 11 上 20 轮直接原生调用实测，完整检查的 Wall 中位数从 147.408 ms 降到 72.381 ms，峰值 Working Set 中位数降低 28.9%。这次只替换 noEmit 类型检查器，不引入 Bun、Rust 业务代码、Cargo 工程或新的运行框架，也不使用 `--fast` 作为发布门禁；Gentoo musl 的 TSRS 原生执行仍待独立实机验证。完整记录与回滚方法见 [TSRS 7.1.2 等语义迁移实测](/posts/tsrs-native-typecheck-migration/tsrs-native-typecheck-migration/)。

## 2027-01-01 后续更新：Rolldown + Lightning CSS 与依赖收敛

2027 年 1 月 1 日，构建管线从 esbuild 0.28.2 迁移到 Rolldown 1.6.0 与 Lightning CSS 1.33.0（PR #106，合并提交 `52a6f59cfb5ad4b862c94809251cb1a9fcc4983f`；esbuild 回滚基线为 `b84c632b6252892fa20177d3a8d50ab8afc16a31`）。正式类型检查器仍为 TSRS 7.1.2，`tsconfig.json` 与 TypeScript 7.1.2 语义未变。迁移后的审计快照中，`pnpm audit` 未发现已知漏洞，`pnpm audit signatures` 核验了 287 个包的 registry 签名，`pnpm audit engines` 未发现不兼容包；这些数字只代表当日结果。

同一时期合并了 Dependabot 的 `isomorphic-git` 1.46.0 → 1.47.0 更新（PR #103，合并提交 `5d2e2c020223b4b9fcdcf6b22387d0c3fa4d773d`）。两条未合并分支按兼容性边界关闭：PR #102 将 `js-yaml` 从 4.3.3 提到 5.6.2，但 `pnpm-workspace.yaml` 仍将传递依赖 override 到 4.3.3，锁文件未更新，属于需要单独评估的大版本迁移；PR #101 将 `marked` 从 15.0.12 提到 18.4.5，而 `hexo-renderer-marked@7.0.1` 依赖 `marked ^15.0.4`，直接合并会形成双版本运行时。两者都未强行升级，对应的远端分支已清理。
