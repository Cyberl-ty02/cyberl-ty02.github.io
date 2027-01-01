---
title: 把严格类型检查交给 Rust：Cyberl Blog 等语义迁移到 TSRS 7.1.2
comments: true
toc: true
donate: false
share: true
date: 2027-01-01 00:00:00
updated: 2027-01-02 00:00:00
categories: 网站与博客
tags:
- TypeScript
- Hexo
- 博客

---

Cyberl Blog 的 TypeScript 类型检查在 2027 年 1 月 1 日从 Microsoft TypeScript 7.1.2 迁移到了 TSRS 7.1.2。迁移只替换正式检查器的实现和必要工程入口：`tsconfig.json` 的严格选项、业务源码、Hexo 与主题、Lean 证明以及搜索、教学模拟器、评论和分享逻辑都没有改写。

这次不是一次“换语言版本”的升级。TSRS 7.1.2 对齐的仍是 Microsoft TypeScript 7.1.2 的语言语义；我们要求的是相同 `tsconfig.json` 下检查文件范围、诊断含义、退出状态和严格约束一致，同时观察原生实现能否减少类型检查实际耗时。

<!-- more -->

## 先划清迁移边界

博客的 CSTP 1.0 基线把 TypeScript 作为自有代码的源语言与静态检查基线。Node.js 26 通过原生类型剥离运行工具和测试，写作时由 esbuild 0.28.2 负责浏览器与 Hexo 插件打包（同日稍后完成的 Rolldown 1.6.0 与 Lightning CSS 1.33.0 迁移保留了同一职责划分）；正式发布门禁里，只有 `pnpm run check:types` 是权威的严格类型检查入口。

因此这次改动被限制在以下位置：

- `package.json`：将直接开发依赖 `typescript@7.1.2` 替换为固定版本 `tsrs@7.1.2`，保留 `check:types` 名称并改为 `tsrs --noEmit`。
- `pnpm-lock.yaml` 与 `pnpm-workspace.yaml`：更新锁定解析，并为 2027-01-01 发布的 TSRS 包记录精确的 `minimumReleaseAgeExclude` 例外；没有借机升级其他依赖。
- `tools/typecheck-diagnostics.test.ts`：诊断回归测试改为调用 TSRS 官方 CLI，并在原有 11 个合同场景上补充 4 个现有严格选项对应的场景。
- `.github/workflows/build.yml`：工具版本报告改为 `pnpm exec tsrs --version`，权限和发布触发条件不变。
- `README.md` 与 `AGENTS.md`：记录正式检查器、供应链要求、平台边界与回滚方式。

迁移前通过 `pnpm why typescript` 确认，Microsoft TypeScript 7.1.2 只有仓库根开发依赖这一个消费者，没有第三方工具依赖它的编译器 API、标准库或 peer dependency，所以可以移除，而不是为了保留它而同时维护两套正式门禁。

## TSRS 7.1.2 的来源与供应链事实

本次采用的 `tsrs@7.1.2` 来自 npm 官方 Registry，上游是 `oxc-project/tsrs`，许可证为 Apache-2.0，包内保留 `LICENSE` 与 `NOTICE.txt`。上游 v7.1.2 tag 指向提交 `415d8f793bf4a392cdc6dfee60f6e7f10f174159`，npm provenance 记录指向该仓库的正式发布工作流；安装使用 `--ignore-scripts`，没有执行生命周期脚本。

包元数据同时提供所有支持的平台可选依赖，Windows x64 对应的原生可执行文件是 `tsrs.exe`（26,255,360 字节，SHA-256 `3E42B26FB7B04C828DCF03A23403647C1D11B77E71019602F96256AF661848A2`）。需要明确的是：这个 Windows 二进制没有 Authenticode 签名。未签名不等于不可信，但维护者必须依靠官方 Registry、锁文件完整性、npm provenance 和发布记录来判断来源，而不能把 `pnpm audit` 当成对 Rust 内嵌全部依赖的漏洞审计。

锁文件现在包含 TSRS 的 Windows、macOS、Linux GNU 与 Linux musl 可选包；pnpm 只会安装当前平台对应的版本。本次实际运行验证的平台是 Windows 11，Linux 与 macOS 的目标包解析情况记录在锁文件中，但不会因此被声称为实机通过。

## 语义先过关，再看速度

在基线提交 `6ded8a28d4fd57f87191da42b9633534de818c5c` 的同一份博客源码上，分别运行完整 `--noEmit` 检查并比较 `--listFiles`：

- Microsoft `tsc.exe` 与 TSRS `tsrs.exe` 都返回退出码 0，诊断输出为空。
- 两边共检查 299 个文件：70 个博客自有 `.ts` 文件、83 个 `@types/node` 声明、96 个 compiler lib 与 50 个其他依赖声明。
- 将 compiler lib 路径按其文件名归并后，两边文件集合的对称差为 0；96 个标准 lib 文件的名称和 SHA-256 全部一致。
- 现有 11 项严格诊断合同全部通过；额外执行的 20 类语义场景覆盖泛型、联合收窄、`unknown`、异步、DOM、精确可选属性、未检查索引、`override`、`switch` fallthrough、不可达代码、未使用标签、verbatim import 与模块解析，退出状态、诊断代码、位置和消息全部一致。

正式诊断合同新增的 4 个场景不是凑数，而是让仓库已经启用但在基础合同中未单独覆盖的选项也有正反对照：`unknown` 收窄（TS18046）、缺少 `override`（TS4114）、`switch` fallthrough（TS7029）和未使用标签（TS7028）。诊断测试现在直接调用 `node_modules/tsrs/bin/tsrs`，没有伪造 `tsc` 文件或修改 `node_modules`。

## Windows 11 性能实测

以下是 2027-01-01 在 Windows 11 Pro Build 26300、Intel Core i9-14900HX（24 核 32 线程）、Node.js 26.15.1 上，对同一博客工作区、同一份 `tsconfig.json` 进行的直接原生可执行文件对照。两边都使用完整模式 `--noEmit --pretty false`，没有使用 `--fast`；预热后交替执行 20 轮，每轮都检查退出码为 0 且没有诊断输出。

| 指标（20 轮） | Microsoft tsc 7.1.2 | TSRS 7.1.2 | 变化 |
| --- | ---: | ---: | ---: |
| Wall 中位数 | 147.408 ms | 72.381 ms | 缩短 50.9%，约 2.04 倍速度 |
| Wall P95 | 150.836 ms | 76.637 ms | 缩短 49.2% |
| Wall 最小 / 最大 | 142.750 / 151.545 ms | 69.584 / 76.792 ms | — |
| 进程树 CPU 中位数 | 531 ms | 265 ms | 降低 50.1% |
| 峰值 Working Set 中位数 | 122,679,296 B（约 117.0 MiB） | 87,179,264 B（约 83.1 MiB） | 降低 28.9% |

通过项目脚本调用时，`pnpm run check:types` 在迁移前（tsc）的 10 轮中位数为 423.708 ms，迁移后（tsrs）为 327.066 ms，减少约 22.8%。这个差异包含 pnpm 启动、Node 入口包装和编译器进程，因此小于直接调用原生二进制的差距。

首次进程启动的观测值为：tsc 160.477 ms、TSRS 75.780 ms。这里必须说明测量条件：本次会话没有管理员权限清空 Windows 文件缓存，所以这表示“新的编译器进程启动”，不是严格意义上的全系统冷缓存测量；真正的磁盘冷启动仍应在独立条件下复测。

安装体积方面，TSRS 包加 Windows x64 原生包共约 57.96 MiB，而原 Microsoft TypeScript 包加原生包约 33.76 MiB，TSRS 侧多出约 24.2 MiB。性能收益来自完整检查模式本身，不是放宽 `skipLibCheck`、减少文件或启用 fast 模式换来的。

## 必须留下的限制与回滚

- 正式门禁永远使用完整模式 `tsrs --noEmit`；`--fast` 不是发布检查的替代品。
- Windows 11 x64 本轮已通过语义、诊断与性能验证；Gentoo musl、Gentoo glibc、macOS 与 OpenHarmony 的 TSRS 原生执行仍标记为 `NOT TESTED`，Ubuntu 结果以实际 CI 为准。
- TSRS 仍是快速演进的新实现，Windows 二进制未签名，`pnpm audit` 不覆盖其内嵌 Rust 依赖。后续升级 TSRS 时必须重新核对官方发布来源、锁文件完整性、诊断合同、语义与 compiler lib 对照，并且不要把无关的 TypeScript 语言版本变化混入同一次维护。
- 需要回滚时，恢复迁移前的 `package.json`、`pnpm-lock.yaml`、诊断测试、工作流和文档，或普通 `git revert` 已合并提交；重新执行 `pnpm install --frozen-lockfile --ignore-scripts`，确认恢复 Microsoft TypeScript 7.1.2 的 `tsc --noEmit` 入口，然后重跑 `check`、诊断、Lean、构建、生成检查、SVG、linked-worktree 与三项 pnpm 审计。不要同时留下两套永久性的正式类型检查门禁。

## 合并、CI 与部署核验

迁移通过 Pull Request #104 完成评审，Build、Proofs、CodeQL 的 Actions 与 JavaScript/TypeScript 分析全部通过，Ubuntu 构建任务中的 linked-worktree 契约也通过；合并提交为 `ef429f733e214515053ca7cfe2e2e05f2174cbf1`，GitHub Pages 随后完成部署。

上线后的只读核验发现了一个与类型检查器无关、但必须修掉的构建可复现性问题：新文章页面、首页、搜索索引与 sitemap 均已更新，`/archives/` 也链接了 `/archives/2027/`，但该年度归档目录在 Pages 产物里缺失。检查部署 artifact 后确认，GitHub Actions 的 Ubuntu runner 使用 UTC，而这篇按 `Asia/Shanghai` 时区在 2027-01-01 00:00 发布的文章，在 UTC 下对应 2026-12-31 16:00；Hexo 归档生成器按进程本地时区分桶，于是 CI 把它生成为 `/archives/2026/12/`，而本地东八区构建生成为 `/archives/2027/01/`。

修复将 Build 任务的进程时区固定为 `TZ=Asia/Shanghai`，与 `_config.yml` 的站点时区一致，使 Ubuntu CI 与本地维护环境生成相同的年度、月度归档路径；同时让 `pnpm run check:generated` 检查归档索引中的年度链接确实有对应生成页面。修复经 CI 与 Pages 部署后，文章页、首页、`/archives/2027/`、搜索索引和 sitemap 均返回 200 且包含本次迁移内容。

这条迁移路径保留了 CSTP 1.0 的约束，也保留了 Node.js、Hexo、构建工具与 Lean 的既有职责。性能数字只是支持性证据；真正让替换成立的，是先证明相同源码和严格配置下它在语义与诊断上等价，再让锁文件、CI 与回滚路径可复核。

## 2027-01-01 后续：构建器迁移到 Rolldown 与 Lightning CSS

同一天稍后，PR #106 把构建管线从 esbuild 0.28.2 迁移到 Rolldown 1.6.0 与 Lightning CSS 1.33.0，合并提交为 `52a6f59cfb5ad4b862c94809251cb1a9fcc4983f`，esbuild 最后的稳定基线为 `b84c632b6252892fa20177d3a8d50ab8afc16a31`。本次迁移不改变 TSRS 7.1.2 与 TypeScript 7.1.2 语言语义，也不改动业务 `frontend/`、`plugins/`、Hexo 或主题源码；详细验证结果与回滚方式见[Phase 7 的后续章节](/posts/hexo-bun-typescript-phase7-modernization/hexo-bun-typescript-phase7-modernization/)。
