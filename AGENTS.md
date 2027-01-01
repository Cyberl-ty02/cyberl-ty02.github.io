# Repository guidance

## Project principles

Cyberl Blog is a personal Hexo blog, not a large application platform. Keep its
build and maintenance workflow small, reviewable, and reproducible.

The CSTP 1.0 baseline for this repository is:

- Node-standard
- pnpm-managed
- TypeScript-standard
- Upstream-friendly
- Reproducible builds
- Secure-by-default
- Self-describing maintenance

Prefer the published Hexo and Kratos-Rebirth interfaces. Do not replace a small
compatibility layer with a private framework fork or unnecessary abstraction.

## Sources of truth

- `package.json` defines the supported project commands and direct dependencies.
- `package.json#packageManager`, `.node-version`, and `pnpm-lock.yaml` pin the
  Node.js/pnpm toolchain and dependency graph. `.npmrc` fixes the public registry;
  `pnpm-workspace.yaml` disables package install scripts and carries the
  reviewed dependency overrides. Treat overrides as audited compatibility or
  security controls and remove one when unconstrained resolution reaches the
  reviewed version and the frozen lockfile, tests, and audit remain clean.
- `frontend/` contains browser runtime source, including the comment dispatcher
  and providers.
- `plugins/` contains TypeScript source for local Hexo plugins.
- `tools/` contains build and validation tooling.
- `tests/` contains the main executable contracts.
- `source/_posts/` contains article source.
- `tools/runtime-artifacts.ts` is the manifest for generated and vendored runtime
  resources.
- `source/comments/` contains tracked browser runtime outputs and vendored Twikoo
  files.
- `scripts/date-from-git.js` is the generated CommonJS entry that Hexo loads.
- `public/` is ignored Hexo output and is not a source directory.

Do not treat generated JavaScript as the primary handwritten source. Conversely,
do not delete a tracked generated file merely because it is generated: some of
these files are required production interfaces. When generation logic changes,
use the normal build path to refresh tracked outputs and verify them with the
existing contracts.

## TypeScript contracts

- Keep TypeScript as the static-checking baseline for all blog-owned code and
  preserve the TypeScript 7.1.2 language semantics, CSTP 1.0, and strict
  compiler options in `tsconfig.json`. The formal checker is the pinned TSRS
  7.1.2 native CLI in full mode (`tsrs --noEmit`); never substitute `--fast` for
  a formal check. Do not trade away generics, discriminated unions, or
  structural types for casts.
- Treat external data from HTTP responses, front matter, files, or browser
  messages as `unknown` until a runtime boundary validates it. Do not introduce
  unjustified `any` or type escapes.
- Use type assertions and non-null assertions only when an invariant is
  documented or immediately proven by the surrounding code. There is no
  repository-wide goal of eliminating every assertion.
- Do not modify third-party, generated, or vendored files to silence
  diagnostics. Fix owned source or contain the dependency at an adapter
  boundary.

## Web security and runtime lifecycle

- Treat rendered content and URL values as untrusted. Prefer safe DOM APIs such
  as `textContent`, `createElement`, and validated attribute setters; validate
  URL protocols and numeric values against their business meaning before use.
- Handle Promise rejections and asynchronous lifetimes explicitly. Abort or
  supersede stale work on navigation, close, or disposal, and re-check the
  current operation before updating the DOM.
- Serialize non-cancellable third-party initialization. Use timeouts only when
  the underlying operation can be cancelled or made idempotent; avoid races
  that duplicate requests, double-count page views, or leave an initialization
  queue blocked.
- Build and maintenance tools must keep writes inside controlled directories,
  reject symlink escapes, and release child processes, servers, and temporary
  directories in `finally` paths.
- Never commit secrets, credentials, local user paths, retired endpoints, or
  private data. `pnpm run check:generated` scans first-party generated public
  text and excludes vendored resources by manifest ownership.

## Licensing and public notices

- Current first-party material is licensed under MIT + NO CLAUDE License
  (MITNC-1.0), with custom SPDX identifier `LicenseRef-MITNC-1.0`. `LICENSE`
  is the canonical text and must match upstream MITNC-1.0 except for lawful
  copyright-holder metadata. `package.json` must continue to reference
  `LICENSE`. Keep the repository-wide notice central rather than adding
  repeated SPDX headers to first-party TypeScript, CSS, Lean or SVG files.
- Preserve historical grants. Versions before
  `f1697cf0f0c356ef37e957297fef6f3010f1a671` remain under MIT; the brief
  MITNC-1.1 text and prior public CC BY-SA 4.0 / clipboard CC BY-NC-SA 4.0
  notices are historical records and are not revoked. Do not mechanically
  replace old license names inside historical articles or Git history.
- Kratos-Rebirth theme defaults contain CC templates. `_config.kratos-rebirth.yml`
  must explicitly set `copyright_notice.in_page.template`,
  `copyright_notice.append_copy.template` and the footer license notice to
  MITNC-1.0 so the theme defaults cannot silently overwrite the site policy.
  `plugins/feed-rights.ts` (built to `scripts/feed-rights.js`) keeps Atom
  `<rights>` consistent. Never edit `node_modules` or upstream theme source to
  change notices.
- Third-party material keeps its own terms and is excluded from repository-level
  relicensing: Kratos-Rebirth (GPL-3.0), Twikoo and KaTeX (MIT), share icons
  (CC0), friend avatars (`source/images/friends/`), quotations and other
  externally sourced media. Preserve vendored license files and third-party
  attribution.
- On quarterly maintenance and before publication, verify root `LICENSE`,
  theme overrides, footer, representative new and historical pages, `/knowledge/`,
  generated `/config.json`, Atom `<rights>`, privacy scans and the linked
  worktree. Do not add crawler controls, `robots.txt` policies or access-control
  changes without a separate decision; MITNC-1.0 already reserves TDM rights and
  `robots.txt` is not enforcement.

## Validation

Use the commands defined in `package.json`:

```bash
pnpm install --frozen-lockfile --ignore-scripts
pnpm run check
pnpm run check:types
pnpm run test:typecheck-diagnostics
pnpm run check:proofs
pnpm run clean
pnpm run build
pnpm run check:generated
pnpm run check:svg-layout
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON tools/check-linked-worktree.ts
```

The main contract suite uses Node.js native `node:test` and
`node:assert/strict`. Keep domain-specific assertion helpers in
`tests/assertions.ts` minimal: the current helpers cover containment and
floating-point tolerance only. Do not recreate a general Jest/Bun expect
compatibility layer.

Formal proof verification is independent and requires official Lean 4.37.1:
`pnpm run check:proofs`. It is intentionally not part of `pnpm run check` or
`pnpm run build`.

The upstream Lean Linux binaries are glibc-linked. On a musl host, run them
through an isolated glibc-compatible runtime or loader instead of changing the
system libc; verify that `lean --print-prefix` points to the extracted Lean
distribution before running the proof gate. Official Node.js glibc builds on a
musl host have the same constraint: use an isolated glibc loader/runtime or a
separately verified musl build, and do not leak glibc loader paths into system
musl tools. Use the cross-platform handoff checklist in `docs/MAINTENANCE.md` when moving
between Gentoo musl, glibc, and Windows.

- `pnpm run check` runs the strict TypeScript check, the main Node test suite,
  and content validation.
- `pnpm run check:types` is the sole formal strict TypeScript check, using the
  pinned TSRS 7.1.2 full-mode checker against the strict `tsconfig.json`.
- `pnpm run test:typecheck-diagnostics` exercises the 15 reviewed strict
  TypeScript diagnostic cases against the pinned TSRS CLI. It is a compiler
  regression suite, not a Bun/TypeScript parity comparison.
- TSRS supply-chain checks belong to compiler maintenance: review npm integrity
  and provenance metadata, keep lifecycle scripts disabled, audit the
  dependency graph, and distinguish the unsigned Windows native binary from
  the verified package publication. `pnpm audit` does not cover every Rust
  crate embedded in the native executable. Before upgrading TSRS, confirm the
  TypeScript language version it implements, re-run semantic and lib-file
  parity, and do not fold an unrelated language-version change into the update.
- The diagnostic regression is not part of the default `check` command or the
  current pull-request workflow. Run it explicitly for type-system or
  toolchain changes.
- `pnpm run check:svg-layout` requires a local Chromium or Edge browser (or
  `CHROME_PATH`/`EDGE_PATH`) and is not part of the CI browser surface.
- `pnpm run build` builds tracked runtime resources, generates the Hexo site, and
  validates generated output. CI explicitly runs `pnpm run clean` before its site
  build.
- `tools/check-linked-worktree.ts` may perform a frozen install and complete build
  in a temporary detached worktree, then safely remove that managed worktree.
  Start from a normal checkout with a fresh build of the committed candidate.
- The current runtime pipeline is Rolldown 1.6.0 for browser ESM and Hexo
  CommonJS bundles, plus Lightning CSS 1.33.0 for standalone CSS transform and
  minification. Both ship host-specific native bindings; verify frozen install,
  module loading and build output on each target platform. Do not copy
  `node_modules` between target operating systems or infer one platform's result
  from another. `pnpm audit` does not cover every embedded Rust crate.
- Do not rewrite behavior in `frontend/` or `plugins/` to accommodate a bundler.
  Adapt build tooling and executable contracts instead. `tools/runtime-css.ts`
  deliberately rejects CSS `@import`, `url()` and file dependencies until real
  repository inputs require a verified CSS bundling path.
- When bundled runtime outputs change, update the shared `?v=YYYYMMDD-1` cache
  tag in `_config.kratos-rebirth.yml`, `plugins/search-index.ts`,
  `frontend/study-loader.ts`, `frontend/comments/runtime.ts`, the affected tests
  and `tools/check-generated.ts`, then regenerate the tracked outputs and rerun
  `pnpm run check` plus `pnpm run check:generated`.
- Do not assume every pull request can be rolled back with an unqualified
  `git revert`. Use the ordinary commit, squash commit, or merge commit's first
  parent as appropriate, then restore the prior lockfile/package manager and
  re-run the affected checks while preserving later content changes. The last
  Bun toolchain baseline is commit
  `5525a78031d4ec392d4899f96cdf73d6fa8673b2`; Bun is a historical rollback
  path, not the current supported build route.
- The last esbuild runtime-bundler baseline is commit
  `b84c632b6252892fa20177d3a8d50ab8afc16a31` (esbuild 0.28.2). Rolldown and
  Lightning CSS are the only active supported build path; the migration landed
  in PR #106 as merge commit `52a6f59cfb5ad4b862c94809251cb1a9fcc4983f`
  (`git revert -m 1 52a6f59cfb5ad4b862c94809251cb1a9fcc4983f` restores the
  previous pipeline while preserving later changes). Restore the baseline
  tooling, lockfile, cache identifiers and generated outputs, or revert the
  landed migration commit while preserving later content, then run the full
  frozen-install validation and audit set; do not retain a permanent dual
  bundler path.
- For a TSRS rollback, restore the pre-TSRS `package.json`, `pnpm-lock.yaml`,
  `tools/typecheck-diagnostics.test.ts`, workflow version-report line, and
  related maintenance documentation, or revert the landed TSRS commit.
  Reinstall with `pnpm install --frozen-lockfile --ignore-scripts`, then rerun
  the full validation commands listed above and both audits. Keep Microsoft
  TypeScript 7.1.2 and its `tsc --noEmit` entrypoint as the rollback compiler;
  do not leave two permanent formal typecheck gates or a compatibility shim in
  the active tree.
- Before retiring a system Bun package after the Node/pnpm cutover, verify that
  no other project or tool configuration still needs `bun`/`bunx`, use only a
  package-scoped dependency-aware removal, and preserve the baseline commit as
  the documented recovery path. Do not mix `bun.lock` and `pnpm-lock.yaml` in an
  active checkout or delete shared caches merely to remove the Bun executable.

Do not encode current test counts, article counts, commit SHAs, or workflow run
IDs as permanent requirements. The executable contracts are authoritative.

## Compatibility boundaries

- Browser assets are built as ESM.
- Hexo loads `scripts/date-from-git.js` as Node-compatible CommonJS.
- TypeScript 7.1 is the source-language and static-checking baseline for
  blog-owned code; TSRS 7.1.2 is its formal native checker.
- Node.js runs project tools and tests through native type stripping; Rolldown
  builds owned browser ESM and Hexo CommonJS assets, while Lightning CSS
  performs standalone CSS transform and minification.
- Hexo and Kratos-Rebirth remain upstream JavaScript/EJS dependencies.
- The Git date plugin must work in a normal checkout and a detached linked
  worktree. The latter has a `.git` file and shared `commondir`, so its read-only
  Git CLI fallback is intentional.
- Theme classes containing `waline` can be compatibility markers. Their names
  alone do not prove that the retired Waline runtime is active.

Preserve the TypeScript source to browser ESM and Hexo CommonJS split. Do not move
raw TypeScript into `scripts/` or rewrite stable upstream integration without an
independent compatibility reason.

## Markdown rendering

`_config.yml` enables `sanitizeUrl` for lowercase `javascript:`, `vbscript:`
and `data:` prefixes on Markdown links. DOMPurify filters the rendered fragment
before Hexo restores Swig placeholders and renders tags. Review template and
plugin output separately. `FORCE_BODY` and `#comment` retain leading excerpt
and template markers. `semantics` and `annotation` preserve KaTeX metadata.
Check both the visible formula and the presentation MathML when changing this
policy. See `tests/markdown-sanitization.test.ts`.

## Mathematics

Posts use Markdown with the repository's KaTeX extension. Prefer `$...$` for
inline math and `$$...$$` on separate lines for display math. Escape an ordinary
dollar as `\$` when it could be mistaken for a delimiter. Inline code and fenced
code retain normal Markdown semantics. The blog also accepts `\(...\)` and
`\[...\]`, but they are compatibility aliases rather than the preferred
cross-editor form. KaTeX is not a complete LaTeX engine; check its supported
functions when using uncommon commands. Source remains plain UTF-8 and readable
offline, while accurate visual output requires a Markdown/KaTeX renderer.

## Formal proofs (Lean)

`proofs/` is an optional offline mathematical assurance layer. Lean 4 proves
general mathematical statements and emits exact reference data; TypeScript and
Node.js remain the source of truth for the website runtime, teaching models, Hexo
plugins, tools, and builds. LFVP 1.0 does not add mathlib, Rust, Wasm, Node-API,
FFI, a browser Lean runtime, or a remote proof service.

- `proofs/lean-toolchain` pins Lean 4.37.1. `pnpm run check:proofs` requires the
  official `lean` and `lake` executables on `PATH` and fails explicitly when
  they are missing; never skip it silently. Scoop `lean-cli` is LeanCloud's
  deployment CLI and is unrelated to Lean 4.
- Normal `pnpm run check`, `pnpm run build`, Hexo generation, and deployment must
  not depend on Lean. Keep `proofs/`, `.lake/`, compiled artifacts, and proof
  executables outside `source/` and the published `public/` tree.
- Formal sources use Lean Core/Std and no external Lake packages. The standard
  kernel axioms `propext`, `Classical.choice`, and `Quot.sound` are allowed
  after review. Do not use `sorry`, `admit`, `native_decide`, `unsafe`,
  `implemented_by`, `extern`, custom `axiom` declarations, or kernel-skipping
  options.
- Keep three claims separate: general theorems proved in Lean, finite reference
  calculations, and TypeScript-versus-Lean model comparisons. Matching finite
  output does not prove the TypeScript implementation equivalent for all inputs.
- When an article uses formal verification, name the exact proposition or finite
  check, link to its Lean source under `proofs/`, and leave unrelated claims
  unmarked. Do not add a site-wide verification badge or runtime proof viewer.
- Intentional reference changes are regenerated with
  `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON tools/check-proofs.ts --refresh-reference`, followed by review of
  `proofs/reference.json` and a passing `pnpm run check:proofs`.
- Advanced game-theory or graph-search proofs may remain deferred. Do not
  weaken a definition merely to finish a proof.
- Rollback removes `proofs/`, `tools/check-proofs.ts`, the independent proof
  workflow, and the two article verification paragraphs; it does not require a
  runtime or deployment change.

## Comments and runtime resources

The production comment provider is Twikoo. The `disabled` provider is a local
no-backend preview mode. Provider selection and endpoint validation live in
`frontend/comments/config.ts` and `tools/comment-provider-build.ts`.

`pnpm run server:disabled` previews without a comment backend. `pnpm run
server:twikoo` explicitly selects Twikoo but still uses the public production
Netlify endpoint, so it is not an isolated backend mode. Only a runtime build
with both `--comments=twikoo` and
`--twikoo-endpoint=http://127.0.0.1:8081` points the generated client at the
validated loopback test backend. This is a build-time override: a later `pnpm run
server` rebuilds the default runtime and must not be assumed to retain it. Do not
add an automatic local database or comment-backend launcher without a separate
demonstrated need.

The production backend is maintained outside this static-site repository. Never
commit database credentials, backend secrets, admin tokens, raw comment exports,
or private backup data. Do not operate on historical comments or private backups
as part of routine blog maintenance.

Runtime resources are declared by `tools/runtime-artifacts.ts`. Keep the vendored
Twikoo client, its declared locale files, and its LICENSE together. Relevant
contracts include `tests/comments.test.ts`,
`tests/comment-provider-build.test.ts`, and
`tests/runtime-artifacts.test.ts`.

## CI, releases, and upstream maintenance

`.github/workflows/build.yml` validates pull requests and publishes pushes to
`main` after the build checks pass. Manual runs on `main` can also publish with
the `deploy` input. Set the repository Actions variable `PAGES_DEPLOY_DISABLED`
to `true` during maintenance to pause publishing while builds continue. See the
`docs/MAINTENANCE.md` for resuming publication.

Keep third-party Actions pinned to full commit SHAs. Do not push `main`, rewrite
history, merge a pull request, or start a production deployment without explicit
authorization.

This repository originated from `kratos-rebirth/quickstart`. The scheduled
upstream check compares its reviewed baseline with upstream. Review upstream
changes file by file and port only compatible changes; never merge unrelated
template history wholesale. Dependency updates must retain the lockfile and pass
frozen installation plus the existing contracts.

## Academic content

Teaching articles define terms and variables before using them, retain the
important derivation steps, state formula assumptions and boundaries, and keep
original examples computationally verified. Prefer a concise link between a
foundation article and an advanced topic over repeating the same derivation.
Use categories and 1–3 tags from `tools/taxonomy.ts`; add a tag only when a
formal article gives it long-term reuse value.

Foundation and advanced study articles may include a Knowledge Quick Reference
that combines core terms, conditional mnemonics, a small formula sheet, an
execution or self-check checklist, common misconceptions, and links to the
corresponding diagram or interactive model. Keep each shortcut next to its
assumptions; do not turn a shorthand into a general theorem.

When a result is finite or exact, prefer integer or rational verification and
enumerate boundary, tie, and support cases where relevant. Keep prose, SVG
figures, generated teaching data, and interactive components on the same model.
A single example is evidence for that model, not automatically a general claim.

## Research reflection content

Dissertation and research retrospectives must keep measured results,
descriptive observations, statistical inference, and causal claims separate.
Do not publish grades, reviewer identities or verbatim feedback, thesis PDFs,
private research code or data, or private acceptance records. When the article,
GitHub profile, public repositories, and author identity can be connected,
describe the content as de-identified rather than promising non-linkable
anonymity. Public teaching data must be independently constructed or clearly
marked as fictional; real bibliography entries can remain real and must remain
accurately identified.

## Navigation and safety

Start with these files when investigating a change:

- Commands and dependencies: `package.json`
- Runtime build: `tools/build-runtime.ts` and `tools/runtime-artifacts.ts`
- Content and output checks: `tools/check-content.ts`,
  `tools/check-generated.ts`, and `tools/generated-privacy.ts`
- SVG layout audit: `tools/check-svg-layout.ts`, `tools/svg-layout-audit.ts`,
  and `tests/svg-layout-audit.test.ts`
- Git/date compatibility: `plugins/date-from-git.ts` and
  `tests/date-from-git.test.ts`
- Worktree parity: `tools/check-linked-worktree.ts` and
  `tests/linked-worktree-contract.test.ts`
- CI and release boundary: `.github/workflows/build.yml`
- Upstream monitoring: `.github/workflows/check-quickstart-upstream.yml`
- Engineering history: the articles linked from `README.md` and `docs/MAINTENANCE.md` and the Git
  history for the affected paths

Do not delete licenses, declared locales, the Hexo date compatibility entry, or
required tracked runtime outputs. Do not casually alter the production comment
system, clean ignored historical backups, or publish private paths and sensitive
data. The linked-worktree contract compares article paths, rendered dates and
runtime-resource hashes. It checks the static guide redirect separately.

Keep the Kratos search provider `local` so the theme generates the index.
After upstream changes, verify that `plugins/search-index.ts` still sets
`_pages/search.ejs` before generation, filters the native route after generation
and loads only the blog client on direct visits and PJAX navigation.
`pnpm run check:generated` runs `tools/search-contract.ts` to check the form,
index schema, public URL coverage, privacy rules and redirect destination.
It checks the guide URLs in the sitemap without parsing the full XML. Compare
normalized index records across builds instead of relying on raw file hashes.
Continue to investigate new or unexplained differences instead of weakening
the existing contracts.
