# Cyberl Blog

Cyberl Blog is a personal technical and knowledge notebook about artificial
intelligence, mathematics, operating systems, development tools, and maintaining
a modern Hexo site. The published site is
[kagaranakaki.top](https://kagaranakaki.top/).

## Stack

- [Hexo](https://hexo.io/) 8.1.2 with [Kratos-Rebirth](https://github.com/Candinya/Kratos-Rebirth) 3.0.1
- Node.js 26.15.1 and pnpm 12.30.1, pinned by `.node-version` and `package.json#packageManager`
- TypeScript 7.1.2 language semantics checked by [TSRS](https://github.com/oxc-project/tsrs) 7.1.2 (`tsrs --noEmit`)
- Rolldown 1.6.0 for browser ESM and Hexo CommonJS bundles; Lightning CSS 1.33.0 for standalone CSS
- Twikoo 2.0.23 comments, KaTeX 0.19.4 math, and GitHub Pages publishing
- Optional offline Lean 4.37.1 proofs under `proofs/`

## Repository layout

- `frontend/` — browser runtime and styles, built into tracked `source/` outputs
- `plugins/` — TypeScript Hexo plugins, including generated `scripts/date-from-git.js`
- `tools/` — runtime builds, content and generated-output checks, maintenance audits
- `tests/` — executable contracts for the build, content, comments, search, figures, and teaching models
- `source/` — articles, figures, and tracked runtime assets; `public/` is ignored Hexo output
- `docs/MAINTENANCE.md` — detailed toolchain policy, cross-platform handoff, rollback, article actions, and publishing

## Quick start

```bash
pnpm install --frozen-lockfile --ignore-scripts
pnpm run build
pnpm run server:disabled
```

`pnpm run check` runs strict TypeScript checking, the contract tests, and content
validation; `pnpm run check:generated` verifies the built output. Optional Lean
proofs are checked independently with `pnpm run check:proofs`. See
[`AGENTS.md`](AGENTS.md) for operational rules and
[`docs/MAINTENANCE.md`](docs/MAINTENANCE.md) for toolchain, rollback, and
publishing details; proof scope and limits are in
[`proofs/README.md`](proofs/README.md).

## Related articles

- [Hexo 博客迁移 Waline 与 Bun 的踩坑记录](https://kagaranakaki.top/posts/hexo-waline-bun-notes/hexo-waline-bun-notes/)
- [从 Gitalk、Waline 到 Twikoo：Hexo 博客评论迁移与数据修复实践](https://kagaranakaki.top/posts/gitalk-waline-twikoo-migration/gitalk-waline-twikoo-migration/)
- [Bun and TypeScript architecture](source/_posts/hexo-bun-typescript-phase7-modernization/hexo-bun-typescript-phase7-modernization.md)
- [KaTeX, page views and friends](source/_posts/hexo-katex-pageviews-friends-maintenance/hexo-katex-pageviews-friends-maintenance.md)
- [Dependency review and controlled releases](source/_posts/hexo-dependency-security-and-controlled-release/hexo-dependency-security-and-controlled-release.md)
- [Local search and PJAX](source/_posts/hexo-typescript-local-search/hexo-typescript-local-search.md)
- [CSTP 1.0 retrospective on strict TypeScript and web security](source/_posts/arkts-inspired-typescript-hardening/arkts-inspired-typescript-hardening.md)
- [TSRS native TypeScript checker migration](https://kagaranakaki.top/posts/tsrs-native-typecheck-migration/tsrs-native-typecheck-migration/)

Some historical commit links predate the current Git baseline. Use
`git log -- <path>` to trace the implementation in this checkout.

The site's two reader paths are indexed at
[`https://kagaranakaki.top/knowledge/`](https://kagaranakaki.top/knowledge/):
artificial-intelligence foundations and game theory / multi-agent decision
making. Article metadata uses the shared categories and tags in
`tools/taxonomy.ts`.

## License

[![License: LicenseRef-MITNC-1.0 (source-available)](https://img.shields.io/badge/license-LicenseRef--MITNC--1.0-blue.svg)](LICENSE)

Original code, articles, original figures, and other original material authored
by Cyberl-ty02 are available under the [MIT + NO CLAUDE License (MITNC-1.0)](https://github.com/the-shop/mitnc/blob/main/versions/MITNC-1.0/LICENSE)
published by The Shop. This is a source-available custom license, not
OSI-approved open source. Commercial use is permitted for every party other
than the Excluded Parties defined by the license. Use the custom SPDX
identifier `LicenseRef-MITNC-1.0` where one is required. The repository-wide
notice is maintained centrally in `LICENSE`; first-party TypeScript, CSS, Lean,
SVG and generated source files do not carry repeated SPDX headers by default.

### Historical grants

Changing the current notice does not revoke rights already granted:

- Versions committed before `f1697cf0f0c356ef37e957297fef6f3010f1a671`
  distributed first-party repository content under the MIT License.
- `f1697cf0f0c356ef37e957297fef6f3010f1a671` briefly introduced
  MITNC-1.1, and `dd46963dae25d8caead361a6287dcff275dda161` replaced it with
  the upstream MITNC-1.0 text. Rights granted under that short-lived historical
  text remain valid.
- Public pages generated before this notice update inherited Kratos-Rebirth's
  default CC BY-SA 4.0 in-page notice, while clipboard copies used its
  CC BY-NC-SA 4.0 template. Those historical notices and grants are preserved
  for previously published copies and are not revoked here. New and regenerated
  pages now display MITNC-1.0.

### Third-party boundaries

Third-party dependencies, embedded quotations and externally sourced media keep
their own licenses or permissions and are not relicensed by this repository.
This includes friend avatars under `source/images/friends/`, the Twikoo client
under `source/comments/twikoo/` (MIT), KaTeX under `source/katex/` (MIT), share
icons under `vendor/share-icons/` and `source/share/icons/` (CC0), and
Kratos-Rebirth (GPL-3.0), which remains an upstream dependency. Do not remove
the vendored third-party license files or rewrite third-party notices.
