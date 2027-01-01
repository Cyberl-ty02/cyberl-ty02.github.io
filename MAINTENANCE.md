# Maintenance and platform handoff

This document collects the maintenance, toolchain, cross-platform handoff,
article-action, and publishing guidance moved out of `README.md`. Operational
rules and validation entry points remain in [`AGENTS.md`](AGENTS.md).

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
`rolldown` and `lightningcss` load before trusting a build. On 2027-01-02 the
Gentoo musl maintenance PC completed the frozen install, strict TypeScript,
contract, diagnostic, proof, clean/build, generated-output, SVG-layout,
linked-worktree, and audit gates. The resolved TSRS, Rolldown, and Lightning CSS
Linux x64 musl packages loaded and ran natively there. Do not infer those
results for Gentoo glibc, macOS, FreeBSD, or OpenHarmony, which remain
`NOT TESTED` unless separately verified. Windows 11 x64 has verified TSRS and
native-bundler execution for the corresponding toolchain sources, Ubuntu
exercises the repository CI workflows, and Gentoo musl has the additional
verification above. Record cross-platform results for the candidate commit
instead of inferring one platform's result from another.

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

## Gentoo musl helper setup

The maintenance PC keeps the musl host and application runtimes separate.
User-level launchers are maintained in the adjacent dotfiles repository under
`private_dot_local/bin/` and deploy to `~/.local/bin` through
`gentoo_setting/scripts/bootstrap-user.sh`. Toolchains, Flatpak runtimes,
temporary browser profiles, and Lean build caches stay outside git.

### Lean glibc isolation

Lean's official Linux release is glibc-linked and is not claimed to be native
musl. The verified Gentoo setup installs the pinned official 4.37.1 archive
outside the system libc and launches it through the existing user-level
`org.gnome.Sdk//50` Flatpak runtime (glibc). The `executable_lean` launcher
resets other host filesystem access, mounts only the toolchain read-only and the
current project, disables networking, uses `--die-with-parent`, and provides
`lake` through a symlink to the same launcher. See
[`proofs/README.md`](proofs/README.md#toolchain) for the exact download URL,
checksum, extraction path, and deployment commands. After deploying, verify
`lean --version`, `lake --version`, `lean --print-prefix`, and
`pnpm run check:proofs`.

### Chromium SVG layout audit

The Gentoo maintenance PC uses user-level Chromium from Flathub for the SVG
audit without changing the default browser or adding a persistent Flatpak
override:

```bash
flatpak install --user flathub org.chromium.Chromium
CHROME_PATH="$HOME/.local/bin/chromium-svg-audit" \
  pnpm run check:svg-layout
```

The `chromium-svg-audit` launcher deployed by dotfiles accepts only the
temporary `cyberl-svg-layout-*` profile created by the audit, resets host
filesystem access, mounts only that profile, keeps the Chromium sandbox, avoids
background networking and QUIC, routes non-loopback traffic to an unavailable
local proxy, and cleans up the Flatpak monitor process after the audit exits.
This browser gate remains a local check and is not part of the CI browser
surface.

### Hexo CLI version report on Gentoo

On Gentoo, `pnpm exec hexo --version` prints the Hexo 8.1.2 and hexo-cli 4.3.2
versions and then exits 2. The upstream hexo-cli parser expects a double-quoted
`NAME` field in `/etc/os-release`, while Gentoo writes a single-quoted value,
so the distribution lookup yields `null`. The issue is limited to that version
report: `pnpm run clean`, `pnpm run build`, and the formal gates use Hexo's
generation entrypoint and pass on Gentoo musl. Do not patch `/etc/os-release` or
vendor-patch `node_modules` for this display issue; keep the Ubuntu CI
version-report step unchanged and track the parser fix upstream.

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
