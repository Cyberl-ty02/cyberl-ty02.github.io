---
title: Neomacs 与 Doom 安装、同步和清理
comments: true
toc: true
donate: false
share: true
date: 2025-01-07 11:42:15
categories: 开发工具
tags:
- 开发工具
- 系统配置

---

这篇文章最初记录 Windows 下的 Doom Emacs 命令，后来因编辑器路线变化而多次调整。当前 Gentoo PC 与 Windows 都在 Neomacs 上运行完整的 Doom Emacs 框架，并共用 dotfiles 中的 `dot_config/doom/` 私人配置。Gentoo 使用原生 musl Neomacs 配方，Windows 使用官方用户安装器提供的 Neomacs；Gentoo WSL 仍未在当前机器安装，仓库中保留的 WSL 清单以 GNU Emacs 作为未来重建输入，尚未在 WSL 实机验证。

> **当前核验状态（2026-12-22）**
> Gentoo PC 通过 Portage 安装 `app-editors/neomacs`，框架位于 `~/.config/emacs`，私人配置位于 `~/.config/doom`。普通用户 GUI／TTY 开始页、SPC／Evil、Corfu／Vertico、Magit／Org 与 root 独立 TTY 已通过基础验收；这不等于全部可选语言模块或旧插件都兼容。Windows 使用 Neomacs，框架位于 `%APPDATA%\.emacs.d`，私人配置联接 `%APPDATA%\.config\doom` 到 dotfiles。框架、插件 checkout、字节码和生成状态按账户与平台隔离，不跨系统复制缓存。

早期的 2026-10-17 记录使用 GNU Emacs 31.1 与 Scoop Emacs 31.1；现在不再以它们作为默认入口。旧命令只有在处理未迁移环境时才需要参考。

## 目录边界

Gentoo 使用 XDG 路径：

```text
~/.config/emacs   Doom 框架、包、生成状态与 bin/doom
~/.config/doom    可审阅的私人配置
~/.local/share    可能存在的 Doom/Neomacs 用户数据
~/.local/state    可能存在的 Neomacs 运行状态
~/.cache/emacs    可重新生成的缓存
```

Windows 不设置全局 `EMACSDIR` 或 `DOOMDIR`，也不永久覆盖用户的 `HOME`。Neomacs 使用 AppData 默认布局，包装器只在自身进程内清除 Git Bash 传入的 `HOME`：

```text
%APPDATA%\.emacs.d       Doom 框架、包与生成状态
%APPDATA%\.config\doom   指向 dotfiles\dot_config\doom 的目录联接
%USERPROFILE%\.local\bin   Doom 与编辑器包装器
```

dotfiles 只维护 `~/.config/doom` 中的 `init.el`、`config.el`、`custom.el`、`packages.el` 和说明文件。普通用户与 root 使用同一份经过审阅的私人配置内容，但部署后分别由各自账户拥有；root 不会执行普通用户可改写的配置或目录。

早期快照中的私有配置约 20 KiB，而框架、插件与生成状态可达数百 MiB。前者适合进入 Git，后者属于可重建状态，不应连同字节码、编译缓存或环境快照一起同步。

## 在 Gentoo 中部署

当前 PC world 选择 `app-editors/neomacs`，不是 `app-editors/emacs`；仓库中的 WSL world 与 `manifests/core.txt` 仍保留 GNU Emacs，只表示未来 WSL 重建输入。Neomacs 的 musl 补丁、SQLite、终端和引导修复见 [Neomacs 补丁组](https://github.com/Cyberl-ty02/dotfiles/tree/main/gentoo_setting/pc/patchsets/neomacs-aacf292)。

安装 Neomacs、Git 与所需工具后，在 dotfiles 根目录运行：

```bash
gentoo_setting/scripts/deploy-doom.sh
```

脚本会把已审核的私人配置部署到 `~/.config/doom`。如果 `~/.config/emacs` 尚不存在，它会从官方 `https://github.com/doomemacs/core` 浅克隆 Doom；如果路径已经存在但不是 Git checkout，或 origin 是无法识别的个人 fork，脚本会拒绝覆盖。旧的 `doomemacs/doomemacs` 与 `hlissner/doom-emacs` origin 会迁移到当前官方地址。脚本优先选择已安装的 `neomacs`，并按 Doom core 记录的提交初始化完整模块子模块，再运行 `doom sync --env`。

需要为 root 建立完全独立的框架、包和状态时，从受信且由 root 所有的仓库副本执行：

```bash
gentoo_setting/scripts/deploy-doom.sh --root
```

升级 Doom 自身及其管理的包后再同步：

```bash
gentoo_setting/scripts/deploy-doom.sh --upgrade
```

不要让 root 直接加载普通用户可写的 `~/.config/emacs` 或 `~/.config/doom`。root 初次恢复时曾因缺少 `custom.el` 或同步未完成而出现开始页差异；当前脚本会复制并逐一比较全部受管文件，再运行 `doom sync --env`，该问题已经通过重新部署解决。自定义行为只放在私人配置层，不直接修改 `~/.config/emacs` 中的上游框架。

## 日常命令与诊断

先确认解释器和框架入口：

```bash
neomacs --version
git -C ~/.config/emacs remote get-url origin
```

修改 `init.el` 或 `packages.el` 后运行：

```bash
doom sync
```

排查配置与外部工具：

```bash
doom doctor
```

跟随 Doom 上游并更新其管理的包：

```bash
doom upgrade
```

如果 `doom` 不在当前 `PATH`，可以直接调用 `~/.config/emacs/bin/doom`。当前共享配置使用 Doom One、Evil、Corfu、Vertico、Magit、Org、Markdown 与 shell 模块；终端编辑缓冲区继承终端背景，GUI frame 与 dashboard 保留主题背景。机器身份和本机私有路径不写进共享配置。

从 Neovim 保留下来的相对行号、分屏方向、回收站删除和少确认提示等习惯，已经以 Emacs Lisp 写在私人配置中。Linux 目标配置不再依靠 Neovim 中间层维持映射关系。

### 如何理解 `doom doctor` 提示

`doom doctor` 会同时检查 Doom、启用模块和外部命令。当前 PC 已安装 Discount 提供 Markdown 预览，并使用官方静态 ShellCheck，两者已经实际运行，不应再按“缺少可选编译器”处理；Symbola 字体仍是可选提示，现有 Noto／Nerd／中文字体回退保持。

真正判断框架是否加载成功，应先确认解释器为 Neomacs，再检查环境快照和模块：

```bash
neomacs --batch --eval \
  '(message "user-emacs-directory=%s" user-emacs-directory)'
git -C ~/.config/emacs status --short
doom sync --env
doom doctor
```

`doom doctor` 的可选工具、字体或 PATH 提示不自动等于框架安装失败；Magit／Org、Corfu／Vertico 和开始页能否在真实会话加载，需要分开验证。

## Windows 的 Neomacs 与 Doom 部署

Windows 先使用 Neomacs 官方用户安装器安装 Neomacs。dotfiles 的 [`windows_setting/install_doom.ps1`](https://github.com/Cyberl-ty02/dotfiles/blob/main/windows_setting/install_doom.ps1) 不下载替代编辑器，而是解析已安装的 `neomacs.exe`，验证 `neomacs --version` 以 `Neomacs` 开头，并把它所在目录加入当前用户 PATH；找不到 Neomacs 时明确停止，不会退回 GNU Emacs。

在 dotfiles 根目录运行：

```powershell
.\windows_setting\install_doom.ps1
```

脚本会核验 `dot_config\doom` 的受管文件，按需克隆官方 `doomemacs/core` 到 `%APPDATA%\.emacs.d`，迁移可识别的旧 checkout，初始化记录的模块子模块，并把 `%APPDATA%\.config\doom` 联接至 dotfiles。随后它直接以 Neomacs 批处理模式调用 Doom 的 Lisp 入口，运行环境初始化、`sync --env`、`doctor` 与 `early-init.el` 加载检查。`-SkipSync` 只适用于离线调整联接或 origin、明确不希望同步的场景；`-Upgrade` 用于主动跟随 Doom 框架及其管理的包。

chezmoi 部署三个位于 `%USERPROFILE%\.local\bin` 的包装器：

- `doom.cmd` 只在自身进程内清除 Git Bash 传入的 `HOME`，补足 Git PATH，定位 `neomacs.exe`，再以批处理模式加载 `%APPDATA%\.emacs.d\bin\doom`，保留 Doom CLI 的退出码；
- `doom-editor.cmd` 以 `neomacs.exe -nw --load "%APPDATA%\.emacs.d\early-init.el"` 启动终端编辑器；
- `doom-emacs.cmd` 通过 `runneomacs.exe --load "%APPDATA%\.emacs.d\early-init.el"` 启动 GUI。

PowerShell 和 Git Bash 把 `doom-editor.cmd` 用作 `EDITOR`、`VISUAL` 与 `GIT_EDITOR`；Git 的 `core.editor` 也指向它。Yazi 的 `edit` opener 使用终端包装器，PowerShell/Git Bash 中的 `e` 使用 GUI 包装器。这样既共享入口，也不会把 Linux 的框架、包 checkout 或缓存复制到 Windows。

### 为什么包装器要处理 `HOME` 并直接调用 Doom CLI

Git Bash 会设置 POSIX 风格的 `HOME`，而原生 Windows Neomacs 在未设置 `HOME` 时使用 AppData 布局。`doom.cmd` 因而使用 `setlocal`，只在包装器进程及其子进程中清除 `HOME`；不要在系统环境变量、PowerShell profile 或 Bash profile 中全局删除或永久覆盖用户的 `HOME`。

上游 PowerShell `doom.ps1` 在普通路径上可能丢失 Neomacs 的退出码。`doom.cmd` 与 Windows 安装器改为直接让 Neomacs 批处理加载 `%APPDATA%\.emacs.d\bin\doom`，并提供 Doom 期待的环境变量，使同步或安装失败能够被正确识别。编辑器包装器加载 `early-init.el`，避免误启动未加载 Doom 的编辑器欢迎页。

### 三类现象不要混在一起

Windows 上遇到启动或显示异常时，可以先按界面特征区分：

- 出现无关编辑器的默认欢迎页：实际启动的编辑器或包装器不对，而不是 Doom 插件缺失；
- Doom 已加载，但 Backtrace 报 `Could not run Git`：Doom 环境快照仍保存旧 `PATH`；
- modeline 出现 `0F0C`、`0F3E` 一类十六进制方块：当前字体缺少 Nerd Font 私用区 glyph，不是文本编码损坏。

这三类问题分别属于启动入口、环境快照和字体，不能用同一条“重装 Doom”结论代替排查。

### 刷新过期的 Doom 环境快照

Doom 生成的 `05-doom-env.load.el` 可能保存旧 `PATH`。从 Scoop Git 迁移到 winget 安装的 Git for Windows 后，即使系统 `PATH` 已经更新，旧进程中的 Magit 仍可能找不到 `git`。

先确认 Git 与相关路径：

```powershell
Get-Command git
$env:Path -split ';' | Where-Object { $_ -match 'Git|pnpm' }
```

当前快照应包含 `C:\Program Files\Git\cmd`，不再残留旧 Scoop Git 或退役的 pnpm 路径。确认后刷新环境：

```powershell
doom.cmd sync --env
doom.cmd doctor
```

包装器会在自己的进程中补充 `%ProgramFiles%\Git\cmd`，避免父进程尚未刷新机器 PATH 时立即失败；但持久环境仍应在当前机器上核验，不能长期依赖这一层兜底。

### 修复 modeline 字体方块

`0F0C`、`0F3E` 等方块对应 Nerd Font 私用区缺字。Windows 当前已安装 `IntoneMono NFM`，共享 Doom 配置通过 `doom-font` 在 GUI frame 中显式选择该字体；PC 则使用现有 Noto／HarmonyOS／Nerd 字体回退。

修改字体或启动配置后，应完全关闭旧 Neomacs 进程再重新启动；已经运行的进程不会自动重新执行启动配置。

### 日常核验

PowerShell 中可以检查：

```powershell
neomacs --version
doom.cmd --version
doom.cmd doctor
doom.cmd sync --env
Get-Command git
```

Git Bash 中确认函数与终端编辑器包装器已加载：

```bash
type doom
type doom-editor
doom --version
```

这里不依赖内部 Lisp 变量判断 Doom 版本；`neomacs --version`、`doom --version` 与实际启动结果更适合作为日常核验入口。

Windows Neovim 配置、数据和临时缓存已经清理，`dot_config/nvim` 与 `windows_setting/install_nvim.ps1` 也已从 dotfiles 删除。这只说明配置退役，不据此声称 Neovim 程序本体已经卸载。

## 完整清理

下面的步骤涉及永久删除。先关闭所有 Neomacs／Doom 进程，并确认没有未保存的 buffer。框架和缓存可以重建，`~/.config/doom` 或旧 `~/.doom.d` 却可能包含唯一的私人配置，不能在没有备份时删除。

### Gentoo 清理边界

先列出实际存在的目录：

```bash
ls -ld \
  ~/.config/emacs ~/.config/doom \
  ~/.emacs.d ~/.doom.d \
  ~/.cache/emacs \
  ~/.local/share/doom ~/.local/share/emacs \
  ~/.local/state/emacs \
  2>/dev/null
```

需要删除框架或缓存时，先对每个候选执行 `realpath -e`，确认它确实位于当前账户 home 内且没有未提交修改，再使用带交互确认的 `rm -rI -- <已核对的单一路径>`。不要把多个候选目录直接展开成一条不可撤销的删除命令。

私人配置若需要保留，先建立不与目标重名的备份：

```bash
test ! -e ~/doom-config-backup && \
  cp -a -- ~/.config/doom ~/doom-config-backup
```

确认备份可读后，再删除已经核对的 `~/.config/doom`。如果它是符号链接，先用 `readlink` 确认目标；删除链接与删除目标不是同一件事。旧环境的 `~/.doom.d` 只有在确认已有备份或不再需要时才清理。

删除配置目录不会从 Gentoo world 移除软件包。需要卸载 Neomacs 时，先调整显式选择并预览依赖清理，不要直接自动执行 `depclean`：

```bash
sudo emerge --deselect app-editors/neomacs
sudo emerge --pretend --depclean
```

### Windows 清理边界

Windows 的私人配置路径是目录联接。删除前先关闭 Neomacs，列出路径并检查联接目标：

```powershell
$paths = @(
  "$env:APPDATA\.emacs.d"
  "$env:APPDATA\.config\doom"
)
Get-Item -LiteralPath $paths -Force -ErrorAction SilentlyContinue |
  Format-List FullName, Attributes, LinkType, Target
```

只有 `%APPDATA%\.config\doom` 的 `Target` 明确指向当前 dotfiles 的 `dot_config\doom` 时，才能把它当作可重建联接处理；不要对联接目标执行递归删除。`%APPDATA%\.emacs.d` 可能包含尚未同步的框架修改，删除不可恢复，必须先检查 `git status` 并单独备份需要保留的内容。

## 参考

- [Neomacs](https://github.com/eval-exec/neomacs)
- [Doom Emacs Getting Started](https://github.com/doomemacs/core/blob/master/docs/getting_started.org)
- [Doom Emacs FAQ](https://github.com/doomemacs/core/blob/master/docs/faq.org)
- [dotfiles：Doom Emacs configuration](https://github.com/Cyberl-ty02/dotfiles/blob/main/dot_config/doom/README.md)
- [dotfiles：Neomacs 补丁组](https://github.com/Cyberl-ty02/dotfiles/tree/main/gentoo_setting/pc/patchsets/neomacs-aacf292)
- [dotfiles：deploy-doom.sh](https://github.com/Cyberl-ty02/dotfiles/blob/main/gentoo_setting/scripts/deploy-doom.sh)
- [dotfiles：Windows Doom installer](https://github.com/Cyberl-ty02/dotfiles/blob/main/windows_setting/install_doom.ps1)
