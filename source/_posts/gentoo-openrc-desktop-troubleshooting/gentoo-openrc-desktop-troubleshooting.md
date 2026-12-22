---
title: Gentoo OpenRC 桌面排错：中文字体、KDE 托盘与 PipeWire
comments: true
toc: true
donate: false
share: true
date: 2026-08-05 19:15:00
categories: Linux 与 BSD
tags:
- Linux
- Gentoo
- 系统维护

---

这篇文章记录 Gentoo OpenRC 桌面环境中的两组历史问题：中文界面全部落到旧文鼎字体，以及 KDE/SonicDE 中音量托盘缺失。字体问题已经完成修复和验证；2026-10-13 核验时，当时的系统已安装音量部件并迁移到 SonicDE 6.7.5。当前 PC 已升级到 SonicDE 6.8.2／Qt 6.12.1，现行入口见 [Gentoo musl 安装指南](/posts/gentoo-musl/gentoo-musl/)，旧现象保留用于诊断。

> **适用环境**
> Gentoo amd64、OpenRC、KDE Plasma 或 SonicDE、XLibre/X11、fontconfig 与 PipeWire。

> **历史范围（2026-12-22 标注）**
> 下文保留当时 glibc 环境中的 `doas` 命令与 SonicDE 6.7.5 排错现场。当前 PC 使用 sudo-rs、LLVM 23.1.6 和 Qt 6.12.1；复用命令时先核对现行权限工具与配置。

对应的完整字体配置保存在 dotfiles 仓库的 [`local.conf`](https://github.com/Cyberl-ty02/dotfiles/blob/main/gentoo_setting/pc/desktop/fontconfig/local.conf)，本文只解释关键判断和验证方式。

## 中文字体 fallback 排查

### 中文界面全部显示成楷体

最初的现象并不限于一个应用。当时使用的 SDDM、VSCodium、Firefox 和 Plasma/SonicDE 界面的中文都显示成文鼎楷体或宋体。

使用 `fc-match` 检查通用字体族时，结果类似：

```text
sans-serif            -> 文鼎 PL 简中楷
sans-serif:lang=zh-cn -> 文鼎 PL 简中楷
system-ui             -> 文鼎 PL 简中楷
serif                 -> 文鼎 PL 简报宋
monospace             -> 文鼎 PL 简中楷
```

这说明应用本身没有同时选择同一种字体，而是它们共同依赖的 fontconfig fallback 已经偏向旧文鼎字体。

### 原因：generic family fallback 被抢占

问题不是 Noto 或 HarmonyOS 字体没有安装，而是以下 generic family 的匹配顺序不合适：

```text
sans-serif
system-ui
serif
monospace
```

现代桌面应用通常请求 `system-ui` 或 `sans-serif`，并不直接写死某个中文字体。如果 fontconfig 把这些通用族优先映射到文鼎楷体，那么不同工具包的应用也会呈现相同问题。

先确认候选字体确实存在：

```bash
fc-list : family file |
  grep -Ei 'HarmonyOS|Noto Sans CJK|Noto Sans Mono CJK' |
  sort -u

fc-match "HarmonyOS Sans SC"
fc-match "Noto Sans CJK SC"
fc-match "Noto Sans"
fc-match "Noto Sans Mono CJK SC"
```

只有字体文件和 family 名称已经被 fontconfig 识别，调整 fallback 才有意义。

### 实际修复 fontconfig

我在 `/etc/fonts/local.conf` 中为四类 generic family 设置优先顺序，并为简体中文补充 HarmonyOS Sans SC 与 Noto Sans CJK SC。完整文件可直接查看仓库中的 [`desktop/fontconfig/local.conf`](https://github.com/Cyberl-ty02/dotfiles/blob/main/gentoo_setting/pc/desktop/fontconfig/local.conf)。

核心思路可以概括为：

```text
sans-serif：Noto Sans → HarmonyOS Sans SC → Noto Sans CJK SC
system-ui：Noto Sans → HarmonyOS Sans SC → Noto Sans CJK SC
serif：Noto Serif → Noto Serif CJK SC
monospace：Noto Sans Mono → Noto Sans Mono CJK SC
```

修改系统级配置前应先备份原文件：

```bash
doas cp -a /etc/fonts/local.conf /etc/fonts/local.conf.backup
```

更新缓存：

```bash
doas fc-cache -f -v
rm -rf ~/.cache/fontconfig
fc-cache -f
```

本次运行中出现过 `looped directory detected`。它表示缓存扫描遇到重复目录，并不自动等于更新失败；最后出现 `fc-cache: succeeded`，而且匹配结果正确，因此没有继续把它当作根因。

### 字体修复验证

重新检查：

```bash
fc-match sans-serif
fc-match 'sans-serif:lang=zh-cn'
fc-match system-ui
fc-match serif
fc-match monospace
```

实际恢复为：

```text
sans-serif            -> Noto Sans
sans-serif:lang=zh-cn -> Noto Sans
system-ui             -> Noto Sans
serif                 -> Noto Serif
monospace             -> Noto Sans Mono
```

显示管理器使用独立的 greeter 进程，需要重启显示管理器或系统后再观察。当时的 SDDM 已在后续迁移中由 Sonic Login Manager 替代；VSCodium 和 Firefox 也要完全退出所有进程后重开，单纯刷新页面不一定重新载入字体配置。

## KDE/SonicDE 音量托盘排查

### 音量图标缺失

另一个现象是网络托盘正常，但音量图标没有出现。这里容易把 `plasma-nm` 与音频组件混为一谈：

```text
plasma-nm：NetworkManager 网络托盘
plasma-pa：Plasma 音频音量部件
```

因此，网络图标存在只能说明 `plasma-nm` 正常，不能证明音频托盘组件已经安装。

先检查包与用户会话：

```bash
qlist -Iv | grep -E 'plasma-pa|pipewire|wireplumber|pulseaudio'
pgrep -a pipewire
pgrep -a wireplumber
pgrep -a pipewire-pulse
wpctl status
pactl info
```

OpenRC 管理系统服务，但 PipeWire 和 WirePlumber 在桌面环境中经常由用户会话启动。因此，只查看 `rc-service` 不能完整判断音频会话状态。

### 后续状态：已安装 plasma-pa

最初记录本文时，只确认音量部件来自 `kde-plasma/plasma-pa`，尚未完成安装后的反馈。2026-10-13 重新核验时，当时的系统已经安装 SonicDE 6.7.5 对应的 `plasma-pa`；因此“组件尚未安装”不再是当时的问题，但用户会话中的 PipeWire/WirePlumber 状态仍需按当次启动实际检查。

若另一台机器确实缺少此包，安装命令为：

```bash
doas emerge -av kde-plasma/plasma-pa
```

安装后仍应检查：

```text
PipeWire、WirePlumber 与 pipewire-pulse 是否处于同一用户会话
wpctl status 是否能看到输出设备与音频流
系统托盘设置中“音频音量”是否被设为隐藏
重新登录 Plasma 后部件是否加载
```

Portage 的桌面和 SonicDE 配置现统一维护在 [`package.use/desktop`](https://github.com/Cyberl-ty02/dotfiles/blob/main/gentoo_setting/pc/portage/package.use/desktop)；早期独立的 `package.use/sonicde` 已合并，只能从 Git 历史查看。这些文件反映本仓库维护环境，不应整份复制到另一台机器。

## SonicDE 迁移期的排查边界

迁移到 SonicDE 6.7.5 期间还出现过桌面卡死、Fcitx 状态异常和界面中英混杂。三种现象同时出现不等于具有同一个根因，建议分层保存证据：

```bash
# 桌面或显卡进程
ps -eo pid,stat,comm,args | grep -E 'sonic|kwin|Xorg'
dmesg | tail -n 100

# 输入法用户会话
pgrep -a fcitx5
fcitx5-diagnose

# locale 与翻译资源
locale
locale -a | grep -E 'C\.utf8|zh_CN\.utf8|en_US\.utf8'
```

若 `Ctrl+Alt+F3` 仍能进入 TTY，先保存日志再重启；若整机无响应，则继续检查 GPU reset、内存压力和磁盘 I/O。字体 fallback、输入法变量、翻译包与图形栈应分别验证，不能仅凭“画面卡住”相互归因。

完整的登录管理器、Portal、Flatpak 和桌面应用迁移现场保留在 [Gentoo OpenRC 迁移到 SonicDE 6.7.5（历史记录）](/posts/gentoo-sonicde-openrc-migration/gentoo-sonicde-openrc-migration/)。

## 小结

字体问题的关键是 fontconfig generic family 匹配，而不是逐个修改应用字体。音量图标问题则需要区分网络托盘、Plasma 音频部件和 PipeWire 用户会话。

```text
字体：已修复并通过 fc-match 与桌面应用验证
音频托盘：组件已安装；运行状态仍以当前用户会话核验为准
```

关于同一台 Gentoo 的启动链修复，参见：[Gentoo 在 Btrfs 与 rEFInd 环境下的启动修复记录](/posts/gentoo-refind-btrfs-rescue/gentoo-refind-btrfs-rescue/)。

如果遇到的不是运行期字体或音频问题，而是 SonicDE 在 XLibre 环境中编译 `kcm_mouse` 时找不到已经安装的 `libinput-properties.h`，参见：[Gentoo SonicDE + XLibre 编译失败：追踪 kcm_mouse 缺失的 xorg-libinput 依赖](/posts/gentoo-sonicde-xlibre-libinput-build-fix/gentoo-sonicde-xlibre-libinput-build-fix/)。


## musl 实验与桌面语言的边界

本文原有修复记录来自 glibc 系统。当前 musl 实机已完成桌面验收，新的 Fontconfig、Portal、PipeWire 和登录配置见[Gentoo musl 安装指南](/posts/gentoo-musl/gentoo-musl/)；glibc 新机见[Gentoo glibc 安装指南](/posts/gentoo-glibc/gentoo-glibc/)。实验边界见[Gentoo musl 迁移复盘](/posts/gentoo-musl-llvm-pc-migration/gentoo-musl-llvm-pc-migration/)。

检查中文问题时，分别确认登录环境、SonicDE 用户区域设置、字体/Fcitx 和应用运行时。`locale` 显示 zh_CN 并不能证明 musl 具备完整中文日期、货币、排序或旧编码转换。Flatpak 内的 glibc locale 也应单独运行 `locale -a` 核验；安装脚本只负责安装，不在 chroot 内启动桌面或 Portal。

软件源同步需要英文日志时，使用 `LC_ALL=C.UTF-8 emerge --sync` 等命令级设置，不把它写成所有桌面会话的全局 `LC_ALL`。修改系统 LANG 后还要重新登录；旧用户的 `~/.config/plasma-localerc` 可能继续覆盖系统默认值。
