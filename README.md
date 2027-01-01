# Cyberl Blog

Cyberl Blog is a personal technical and knowledge notebook about artificial
intelligence, mathematics, operating systems, development tools, and maintaining
a modern Hexo site.

## Website

The published site is available at [kagaranakaki.top](https://kagaranakaki.top/).

## Technology stack

The site uses [Hexo](https://hexo.io/) with
[Kratos-Rebirth](https://github.com/Candinya/Kratos-Rebirth), Node.js LTS, pnpm,
[TSRS](https://github.com/oxc-project/tsrs) 7.1.2 for strict TypeScript checking,
Twikoo, and GitHub Pages.

The CSTP 1.0 maintenance baseline is Node-standard, pnpm-managed,
TypeScript-standard, upstream-friendly, reproducible, secure-by-default, and
self-describing. [`AGENTS.md`](AGENTS.md) defines the operational rules.
TSRS 7.1.2 provides the native implementation of the pinned TypeScript 7.1.2
language semantics while the source language, strict `tsconfig.json`, and CSTP
1.0 contracts remain unchanged.

The optional formal assurance layer under `proofs/` uses Lean 4 Core/Std for selected logic and uniform search-tree statements. It is offline verification only: the published site and normal build do not load Lean or add proof runtime assets.

## Architecture

- `frontend/` contains first-party browser runtime and styles, built as ESM into
  tracked `source/` outputs.
- `plugins/` contains TypeScript Hexo plugins, including the generated
  CommonJS `scripts/date-from-git.js` compatibility entry.
- `tools/` contains runtime builds, content and generated-output checks, and
  maintenance audits.
- `tests/` contains executable contracts for the build, content, comments,
  search, figures, and interactive models.
- `source/` contains articles, figures, and tracked runtime assets; `public/` is
  ignored Hexo output.

## Local development

[Node.js 26.15.1 LTS](https://nodejs.org/) and pnpm 12.30.1 are required. `.node-version` and
`package.json#packageManager` pin both versions. Install the locked dependencies
without install scripts and build the site with:

```bash
pnpm install --frozen-lockfile --ignore-scripts
pnpm run build
```

`package.json` remains the shared manifest for Node.js, Hexo, and upstream packages,
and `tsconfig.json` remains the TypeScript configuration. `pnpm-lock.yaml` is the
single npm-ecosystem lockfile; `.npmrc` fixes the public npm registry, while
`pnpm-workspace.yaml` disables install scripts and pins the reviewed dependency
overrides. Node.js runs project tools and tests directly through type stripping,
while Rolldown 1.6.0 builds the owned browser ESM and Hexo CommonJS bundles and
Lightning CSS 1.33.0 transforms the owned standalone CSS.

Preview locally with comments disabled to avoid contacting production:

```bash
pnpm run server:disabled
```

`pnpm run server` and `pnpm run server:twikoo` use production comments. Run
`pnpm run build` after previewing to restore the tracked default assets.

The standard TypeScript, test, and content gate runs with `pnpm run check`.
`pnpm run check:types` is the sole formal strict TypeScript check inside that
gate and runs `tsrs --noEmit` in full mode; rerun it explicitly when working on
types or tooling. Do not use `--fast` for release checks. The main tests use
Node.js native `node:test` and `node:assert/strict`. The former generic expect
compatibility layer has been removed, leaving only small domain helpers for
contains/not-contains checks and floating-point tolerance in
`tests/assertions.ts`. The 15 reviewed strict compiler diagnostic cases remain
available as `pnpm run test:typecheck-diagnostics`; they are not part of the
default `check` command or the current pull-request workflow. The normal and
detached linked-worktree build parity check runs with
`node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON tools/check-linked-worktree.ts`. Additional maintenance contracts are
documented in [`AGENTS.md`](AGENTS.md).

Optional Lean proofs are checked independently with `pnpm run check:proofs`. They require the official Lean 4.37.1 toolchain with `lean` and `lake` on `PATH` (for example through Elan); the unrelated LeanCloud `lean-cli` package is not Lean 4. On a musl host, run the upstream glibc-linked Lean binaries through an isolated glibc-compatible runtime or loader rather than changing the system libc. The command fails explicitly when the official toolchain is missing, rejects forbidden proof shortcuts and nonstandard axioms, and compares Lean reference output with the TypeScript teaching models. See [`proofs/README.md`](proofs/README.md) for scope, limits, and rollback.

Academic teaching diagrams use static SVGs under `source/figures/`. Rebuild the
generated game-theory figures with `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON tools/generate-academic-figures.ts`,
or verify them without writing using the same command with `--check`.
`tests/academic-figures.test.ts` checks the original examples and reproducibility.
Run `pnpm run check:svg-layout` with a locally installed Chromium or Edge browser
to render every figure and inspect actual `getBBox()` bounds for clipping, box
overflow, and unintended text overlap. This optional visual audit is not part of
the CI browser surface; set `CHROME_PATH` or `EDGE_PATH` if the browser is not in
a standard location.

Optional article explorers cover Bayes, binary impurity, k-NN, neural-network
forward propagation, logic truth tables, Alpha–Beta pruning, BFS/DFS/IDS graph
search, search complexity and resource budgets, auction matrices, sequential
auctions and social-choice rules. Their native `<details>` panels retain
static explanations when JavaScript is unavailable. `frontend/study-loader.ts`
loads the shared explorer module and stylesheet only when a panel is opened,
including after PJAX navigation. Models live in `frontend/study-models.ts` and
`frontend/ia-study-models.ts`, with search traces and exact `BigInt` resource
bounds in `frontend/search-study-models.ts`. The IA models are also shared by the
static auction and voting figures. DOM controls live in `frontend/study-explorers.ts`, and styles in
`frontend/study-explorers.css`. Rebuild the tracked `source/study/` outputs with
`pnpm run build:runtime`; `tests/study-visuals.test.ts` checks the examples, boundary
cases and controls. `tests/ia-study-visuals.test.ts` compares the IA examples
with the public article tables and enumerates deviations and two-round paths.
`tests/search-study-visuals.test.ts` pins traversal orders, Graph Search filtering,
IDS repetition counts, exact resource calculations and control behavior.
These components use no external service or runtime framework.

## Site search

Kratos-Rebirth generates the local index and `/search/` route.
`plugins/search-index.ts` replaces only the search view with `setView` and
filters the generated index to published posts, the knowledge index and the
friends page. `frontend/search-index.ts` validates the records.
`frontend/search-model.ts` handles matching and excerpts, while
`frontend/search.ts` and `frontend/search.css` provide the search page.
Run `pnpm run build:runtime` to regenerate the plugin and browser assets.

## Maintenance

This repository was created from
[`kratos-rebirth/quickstart`](https://github.com/kratos-rebirth/quickstart).
Upstream changes are reviewed and ported selectively so the blog can retain its
Node.js and TypeScript workflow without forking Hexo or the theme.

See [`AGENTS.md`](AGENTS.md) for source-of-truth boundaries, complete validation
entry points, generated-resource ownership, and release safety rules.

Keep weekly security reviews read-only. Group low-risk fixes monthly or as
needed, address high-risk issues promptly, and check documentation against the
implementation quarterly. Skip empty PRs. Use **Why / Changes / Verification /
Limitations / Documentation / Rollback** for maintenance PRs.

Twikoo hard timeouts remain deferred (C-05). The current client exposes no
public cancellation or teardown for `init`. A caller timeout leaves the
operation running. `initQueue` prevents overlapping mounts and retrying
`getVisitorsCount` could count a visit twice. Abort signals and view IDs
discard stale results, but a pending initialization can still block later
mounts. Revisit when the client supports cancellation or safe retries.

### Toolchain and dependency policy

The active toolchain is Node.js 26.15.1 LTS, pnpm 12.30.1, TSRS 7.1.2 (matching
Microsoft TypeScript 7.1.2 language semantics), Rolldown 1.6.0, and Lightning
CSS 1.33.0. `.node-version` and `package.json#packageManager` pin Node.js and
pnpm; `pnpm-lock.yaml` is the only
npm-ecosystem lockfile. `.npmrc` fixes the public npm registry, while
`pnpm-workspace.yaml` disables install scripts by default and pins the reviewed
dependency overrides. Keep install scripts disabled unless a package genuinely
needs a reviewed lifecycle script; do not re-enable scripts globally.

TSRS is published on the official npm registry under Apache-2.0 by the
`oxc-project/tsrs` project. Its release tarballs carry SHA-512 integrity and
npm provenance; the reviewed 7.1.2 build was installed without lifecycle
scripts and its supply chain metadata was audited before adoption. The Windows
native executable is not Authenticode-signed, and `pnpm audit` does not inspect
every Rust crate embedded in that binary. Treat every TSRS update as a compiler
change: review the release and integrity metadata, run the full diagnostic
contract, re-run semantic parity and lib-file comparisons, and keep TypeScript
language-version changes separate from implementation-only changes. Never use
the `--fast` preset for a formal check or publication gate.

The reviewed overrides are temporary compatibility and security controls, not
unconditional version pins. Keep an entry while an upstream range would
otherwise drift or resolve an audited state; remove it when the unconstrained
graph resolves to the same reviewed version, the frozen lockfile is refreshed,
and tests plus `pnpm audit` still pass. Record new security-driven overrides with
the affected advisory, compatibility reason, and exit condition.

During the Bun-to-pnpm migration, four graph-preservation overrides were added
to reproduce versions already reviewed in the former Bun lockfile:
`@isaacs/nonrecursive-glob-match@1.1.8` was originally pinned for `minimatch`;
`fast-xml-builder@1.3.2` and `is-unsafe@2.0.3` are used by the XML parser behind
feed generation; and `path-scurry@4.1.3` is used by `glob` and Stylus. These
entries are compatibility controls, not separate CVE claims. Remove each entry
after an unconstrained pnpm resolution selects the same reviewed version and the
frozen install, tests, signatures, and vulnerability audits pass.

The validation commit also aligned `htmlparser2` to 12.0.0 and `jsdom` to
31.3.0, resolving `domutils@4.1.2` and `parse5@8.1.1`. This avoids the affected
versions previously reached through `jsdom@25` and `htmlparser2@10`, including
`GHSA-42h4-gpjh-8xhf`, `GHSA-67qx-9g9r-35qr`, `GHSA-qx47-vpjg-465w`,
`GHSA-f3vc-4w2g-4762`, `GHSA-5pwf-qwq7-cwxj`, `GHSA-pvqx-4ghw-x6gp`, and
`GHSA-wp8c-jm64-5g84`. The `form-data` override was removed because the new
jsdom graph no longer uses it; `ws@8.23.3` remains a conservative guard for
transitive consumers. Keep the security overrides until upstream dependency
ranges naturally resolve patched versions and a refreshed frozen lockfile
passes the same checks without them.

On 2026-12-31, newly published npm advisories affected the then-current reviewed
versions. The direct `js-yaml` dependency and its override moved from 4.3.2 to
4.3.3; `minimatch` moved from 11.0.18 to 11.0.25; `glob` moved from 15.0.8 to
15.0.14; and `@isaacs/nonrecursive-glob-match` moved from 1.1.8 to 1.1.11. The
refresh addresses `GHSA-2xrw-5p2q-h55j`, `GHSA-p9q2-3w37-w9wr`,
`GHSA-69rp-mmxg-f33g`, and `GHSA-w4g8-mp59-hhc3`, and leaves `pnpm audit`
clean. Keep the same exit condition: remove each override once unconstrained
upstream resolution reaches the reviewed audited version.

Node.js executes project TypeScript through native type stripping, which only
erases types. `pnpm run check:types` (`tsrs --noEmit`) is still the authoritative
strict TypeScript check. Rolldown owns the browser ESM and Hexo CommonJS bundle
build, including external packages, defines, tree shaking, minification, dynamic
imports and CommonJS interop. Lightning CSS owns only standalone CSS transform
and minification: `tools/runtime-css.ts` enables dependency analysis and rejects
`@import`, `url()` and other file dependencies instead of treating a transform
as complete CSS bundling. Add CSS bundling only when a real repository input
requires it and the supported behavior is verified. Hexo and Kratos-Rebirth keep
their upstream JavaScript/EJS behavior. Do not retain `bun.lock`,
`bunfig.toml`, `@types/bun`, or Bun-only APIs alongside this toolchain; historical
articles may still describe the former Bun or esbuild setups.

Rolldown is published under MIT and Lightning CSS under MPL-2.0 on the official
npm registry. Their release integrity and optional platform packages must be
reviewed before upgrading. `pnpm audit` does not inspect every Rust crate
embedded in their native bindings, and the selected optional package is
host-specific; verify installation and module loading on each supported target
instead of copying `node_modules` or inferring Linux acceptance from Windows.

Owned runtime cache query strings use a shared `?v=YYYYMMDD-1` tag. When bundler
outputs change, update it consistently in `_config.kratos-rebirth.yml`,
`plugins/search-index.ts`, `frontend/study-loader.ts`,
`frontend/comments/runtime.ts`, the affected tests and
`tools/check-generated.ts`, then rerun `pnpm run build:runtime`,
`pnpm run check`, and `pnpm run check:generated`.

### Cross-platform handoff

The pinned toolchain is Node.js 26.15.1, pnpm 12.30.1, TSRS 7.1.2 (TypeScript
7.1.2 language semantics), Rolldown 1.6.0, and Lightning CSS 1.33.0.
`.node-version` and `package.json#packageManager` pin the runtime and package
manager; `pnpm-lock.yaml` is the only npm-ecosystem
lockfile. Always install with
`pnpm install --frozen-lockfile --ignore-scripts`, and run the security audits
with `pnpm audit`, `pnpm audit signatures`, and `pnpm audit engines`. Keep
install scripts disabled unless a package genuinely needs a reviewed lifecycle
script. The lockfile includes the reviewed TSRS, Rolldown and Lightning CSS
optional native packages for Windows, macOS, and Linux GNU/musl targets; pnpm
selects the one matching the host, so verify the resolved platform package on
each target rather than assuming a Windows result proves Linux execution.

For Windows handoff, install Node.js 26.15.1 and pnpm 12.30.1 from the official
release or a trusted package manager after checking the source and version.
Confirm that `node --version` and `pnpm --version` resolve to the intended
installation instead of an old shim or duplicate installation; fix `PATH` and
`PATHEXT` resolution before building. In a fresh PowerShell window, remove stale
project `node_modules`, install from the frozen lockfile, and run the standard
gates:

```powershell
node --version
pnpm --version
Remove-Item -Recurse -Force .\node_modules -ErrorAction SilentlyContinue
pnpm install --frozen-lockfile --ignore-scripts
pnpm run check
pnpm run test:typecheck-diagnostics
pnpm run check:proofs
pnpm run clean
pnpm run build
pnpm run check:generated
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON tools/check-linked-worktree.ts
pnpm exec rolldown --version
pnpm why lightningcss
node --input-type=module -e "await import('rolldown'); await import('lightningcss'); console.log('native build bindings loaded')"
pnpm exec tsrs --version
pnpm audit
pnpm audit signatures
pnpm audit engines
```

Set `EDGE_PATH` or `CHROME_PATH` to an installed Chromium-family browser before
running `pnpm run check:svg-layout`. Scoop's `lean-cli` is LeanCloud's deployment
CLI and is not Lean 4; install the pinned official Lean 4.37.1 release through
Elan or an equivalent official distribution, and check `lean --version`,
`lake --version`, and `lean --print-prefix`.

On Gentoo musl, Portage's `net-libs/nodejs` and `sys-apps/pnpm` packages used on
the maintenance PC are compiled against musl; confirm the active executables and
their libc rather than inferring linkage from the package name. By contrast,
official upstream Node.js Linux tarballs and official Lean Linux releases are
glibc-linked. Run those upstream builds through an isolated glibc-compatible
runtime or loader, or through a separately verified musl build, without changing
the system libc. Do not leak a glibc loader's `LD_LIBRARY_PATH` into system musl
tools such as Node, pnpm, or Git. Confirm `node --version`, `pnpm --version`,
`lean --print-prefix`, `pnpm exec rolldown --version`, and that both
`rolldown` and `lightningcss` load before trusting a build. Earlier Node.js/pnpm
handoff validation covered Gentoo musl; native TSRS, Rolldown and Lightning CSS
execution on Gentoo musl, Gentoo glibc, macOS, and OpenHarmony remains
`NOT TESTED` unless separately verified on those platforms. Windows 11 x64 is
the current local TSRS and native-bundler verification platform, and Ubuntu is
exercised by the repository CI workflows. Record cross-platform results for the
candidate commit instead of inferring one platform's result from another.

To roll back a TSRS-only change, restore `package.json`, `pnpm-lock.yaml`,
`tools/typecheck-diagnostics.test.ts`, the workflow version-report line, and
the related documentation from the pre-TSRS validation commit, or revert the
landed commit. Then run
`pnpm install --frozen-lockfile --ignore-scripts` and the complete gates
(`check`, `test:typecheck-diagnostics`, `check:proofs`, `clean`, `build`,
`check:generated`, `check:svg-layout`, linked-worktree parity, and audits).
Restore Microsoft TypeScript 7.1.2 with its `tsc --noEmit` entrypoint; do not
leave two permanent formal typecheck gates or a `tsc` compatibility shim.

The esbuild runtime-bundler pipeline is retired. Its final stable baseline is
commit `b84c632b6252892fa20177d3a8d50ab8afc16a31` (esbuild 0.28.2); the
migration landed in PR #106 as merge commit
`52a6f59cfb5ad4b862c94809251cb1a9fcc4983f` on 2027-01-01. To restore it, use
the revert operation matching the landed migration history (ordinary linear
commit, squash commit, or merge commit's first parent, for example
`git revert -m 1 52a6f59cfb5ad4b862c94809251cb1a9fcc4983f`) while preserving
later content and dependency changes, or restore the prior `package.json`,
`pnpm-lock.yaml`, build tooling, tests, cache identifiers and tracked runtime
outputs from that baseline. Do not maintain both bundlers as permanent active
paths. After restoring, reinstall and rerun the complete validation and audit
set listed above.

The Bun setup is retained only as a historical emergency rollback path, not
the current supported toolchain. Its last pre-migration baseline is commit
`5525a78031d4ec392d4899f96cdf73d6fa8673b2`. Choose the rollback operation that
matches the landed history rather than assuming every commit can be reverted
directly; preserve later content changes and restore the toolchain files from
that baseline when a direct revert is impractical:

```bash
# Ordinary linear migration commits:
git revert <migration-commit>

# Squash-merged pull request:
git revert <squash-merge-commit>

# Merge commit on main:
git revert -m 1 <merge-commit>

rm -rf node_modules
bun install --frozen-lockfile
bun run check
bun run build
```

For a merge commit, also record the candidate commits or a revert range so the
rollback can be audited without guessing which parent was retained.

Preserve later content changes and resolve any conflict in favour of the
current content while restoring the previous toolchain files. Record any
unresolved browser or CI differences before merging a rollback.

On the Gentoo maintenance PC, Bun was removed from the system on 2026-12-26
after the Node.js/pnpm production deployment and online checks passed. The
Portage removal was scoped to `dev-lang/bun-bin` and removed only that package.
Afterward, a clean checkout passed the frozen install, full checks, strict
TypeScript diagnostics, Lean proofs, build, generated-output, SVG-layout, and
linked-worktree gates with neither `bun` nor `bunx` on `PATH`. The baseline
commit above remains the documented recovery reference; restore Bun only
through a package-scoped Portage or installer path. Do not mix `bun.lock` with
`pnpm-lock.yaml` in the active checkout, and do not delete shared package stores
merely to retire an executable. The Windows Scoop package list, VSCodium
settings and extension manifest target Node.js/pnpm and exclude
`oven.bun-vscode`. On 2026-12-27 Windows 11 completed the native handoff with
Node.js 26.15.1 and Scoop pnpm 12.31.0; the project selected its pinned pnpm
12.30.1. The frozen install, strict type check, contract tests, content gate,
site build, generated-output check and 11 strict diagnostics passed. The
standalone Bun package, global CLI and dedicated caches were retired after
context-mode 2.2.25 and its Codex hooks passed doctor under pnpm. Gentoo glibc
remains a separate native acceptance environment.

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

## Article actions

All three `scaffolds/` templates default to `donate: false`; the theme-wide
`donate.enable` is also disabled, existing posts are checked, and no demo payment
codes are configured. Normal article creation needs no manual donation toggle.

Sharing uses the theme's modal and `additional_injections`, with a small
TypeScript adapter in `frontend/share.ts`. Keep `node_modules` unchanged. Platform
links in `_config.kratos-rebirth.yml` are URL-encoded from the current canonical
page when clicked, including after PJAX navigation.

- QQ, Weibo, Facebook and Bluesky open their web share composers.
- WeChat displays a local QR code; it does not pretend to post to a WeChat account.
- Misskey and compatible forks use the reader's HTTPS instance `/share` form.
- Bilibili offers copyable text and the dynamic feed link, because an arbitrary
  external-URL compose intent has not been verified. Publishing stays on Bilibili.
- Copy link and native system sharing cover other apps; unavailable clipboard
  access falls back to selectable text.

Endpoint references: [QQ](https://connect.qq.com/widget/shareqq/index.html),
[Weibo](https://service.weibo.com/share/share.php),
[Facebook](https://developers.facebook.com/documentation/plugins/share-button),
[Bluesky](https://docs.bsky.app/docs/advanced-guides/intent-links), and
[Misskey](https://misskey-hub.net/en/docs/for-users/features/share-form/).
Platform login, content preview policies and app installation can affect the
final platform page; tests validate the outgoing data and UI, not account posting.

Icons missing from the theme's Font Awesome set are pinned under
`vendor/share-icons/` with their upstream CC0 license and source commit. The runtime
manifest copies these local resources and license. Rebuild with `pnpm run
build:runtime` after changes; `tests/share.test.ts` checks encoding, instances,
PJAX, clipboard fallback and donation defaults.


## Publishing

GitHub Actions publishes pushes to `main` after the build and validation pass.
Pull requests run validation only. To pause publication during maintenance, open
**Settings → Secrets and variables → Actions → Variables** and set the repository
variable `PAGES_DEPLOY_DISABLED` to `true`. Builds continue. Cancel any ongoing
publishing run separately if it must stop.

To resume, delete the variable or set it to `false`. The next push to `main`
publishes after validation. To publish the current tip without another push,
run **Build** manually on `main` with **deploy** selected.

For rollback, pause publication and identify the last known good Pages deployment
and its commit. Revert the faulty change in a reviewed PR, including affected
lockfile and tracked runtime outputs. Run a clean build, the linked-worktree
check and affected browser checks. Obtain explicit authorization before merging
and republishing, then verify the affected live pages. Comment backend recovery
requires separate authorization.

Quarterly maintenance includes the license contract in `pnpm run check` and
`pnpm run check:generated`: verify the root `LICENSE`, explicit public templates,
footer and Atom `<rights>`, representative historical and new pages, and the
`/knowledge/` page. MITNC-1.0 already contains a machine-readable TDM reservation;
do not add `robots.txt` rules or claim that they provide access control without
a separate decision. The complete license text is linked at
<https://github.com/Cyberl-ty02/cyberl-ty02.github.io/blob/main/LICENSE>.
