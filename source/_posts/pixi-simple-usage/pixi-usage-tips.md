---
title: Python Pixi 简单使用
comments: true
toc: true
donate: false
share: true
date: 2025-08-24 13:20:01
updated: 2026-12-20 00:00:00
categories: 开发工具
tags:
- Python
- 开发工具

---
本篇文章简单记录 Pixi 环境的搭建过程。

# 安装 Pixi

官方网站详见[这里](https://pixi.prefix.dev/latest/)，也可以点击[安装指南](https://pixi.prefix.dev/latest/installation/)查看快速安装方式。

## 安装命令

以下仅列出部分安装命令，其他方法请点击安装指南进一步查看或者查阅搜索引擎

### Windows

这里主要介绍官方 MSI 安装包和 scoop，其他方式请以安装指南为准。

```powershell
# 使用 scoop（注意 pixi 已经存在于 main bucket 中）
scoop install pixi
```

Windows 官方安装指南当前提供 [MSI 安装包](https://github.com/prefix-dev/pixi/releases/latest/download/pixi-x86_64-pc-windows-msvc.msi)。

### Linux / macOS 等

注意，可以使用 apt、dnf、Homebrew、pacman、Portage 等方式安装，具体方式取决于所用系统。

```bash
# 使用curl
curl -fsSL https://pixi.sh/install.sh | sh

# 使用wget
wget -qO- https://pixi.sh/install.sh | sh
```

## 验证安装是否成功

```bash
# 执行以下命令，检查是否有输出
pixi --version
```

# 创建示例项目

以下文字说明主要针对笔者示例所用环境（**Windows 11**）进行说明，可能与 Linux / macOS 等其他环境有区别，请以最新官方文档为准。

## 使用 PyCharm 创建示例项目

### 生成并初始化项目

以下命令主要针对从零开始的环境搭建，如果你想引入已经配置好的文件进项目根目录，请[查阅这个链接](https://pixi.prefix.dev/latest/tutorials/import/)

```bash
# 在当前目录一键式生成子文件夹并在其中创建项目
pixi init my-pixi-project --format pyproject
```

操作完成后，启动 PyCharm，用它打开 `my-pixi-project` 这个项目文件夹。

### 安装附属包，使 PyCharm 将其处理为 Conda

本步操作安装 [pixi-pycharm](https://github.com/pavelzw/pixi-pycharm)，可以更方便地在 PyCharm 中使用 Pixi。

```bash
# 请注意，以下的操作命令可能会更新，请及时点击链接查阅文档
# PyCharm 环境中，在导入其他包之前优先安装 pixi-pycharm

# 请切换到项目文件夹内安装
cd my-pixi-project
# 安装附加组件
pixi add pixi-pycharm

# 在项目文件夹内生成与Conda命令兼容的可执行文件
# on Linux/macOS
pixi run 'echo $CONDA_PREFIX/libexec/conda'
# on Windows
pixi run 'echo $CONDA_PREFIX\\libexec\\conda.bat'

```

注意，由于[官方文档会持续更新](https://pixi.prefix.dev/latest/integration/editor/jetbrains/#pycharm)，关于如何把 PyCharm 当前解释器替换为 Pixi，请以官方文档的最新方法为准。

## 使用 VSCodium 创建项目

### 创建并进入项目目录

```bash
# 创建目录
mkdir my-pixi-project
# 进入指定目录
cd my-pixi-project
```

### 添加 Python 和 Pixi 环境

#### 初始化 Pixi

```bash
pixi init
```

#### 将 Python 添加到目录

```bash
# 默认已安装版本
pixi add python

# 某个特定版本
pixi add "python=3.11" # 在已初始化项目中添加指定版本的 Python
```

### 激活 Pixi 环境

#### sh的方式 (适用于类Unix和Windows的bash)

```bash
pixi shell
```

#### PowerShell

```powershell
# 确保你在项目根目录，即包含 pixi.toml 文件的目录
# 然后执行：
pixi shell-hook | Out-String | Invoke-Expression

# 简便版写法
Invoke-Expression -Command (pixi shell-hook)
```

你会注意到终端的提示符发生了变化，通常会在前面显示你的项目名（如 **my-pixi-project** ），这表示你现在正处在一个*由 pixi 管理的独立环境*中。

# 编写运行示例代码

## 编写 Python 代码

我们将创建一个简单的 Python 文件，可以在终端里用 VSCodium 打开当前项目，也可以直接在编辑器中创建。

创建一个名为***hello.py***的python文件(默认建在项目根目录)，写入如下代码:

```python
print("Hello, World from Pixi!")
```

随后，保存此文件。

## 运行 Python 代码

以下为可能的运行方式(方法不唯一)

### IDE（如 VSCodium、PyCharm）

* 在 hello.py 文件中，点击右上角“播放”按钮  (▶)
* 在编辑器内右键选择 "Run Python File in Terminal"

### 在命令行中运行

```bash
python hello.py
```

## 输出结果

你应该会看到终端输出形如:

```txt
Hello, World from Pixi!
```

## Pixi 国内镜像

当前 Linux 用户级配置位于 `~/.pixi/config.toml`：

```toml
[mirrors]
"https://conda.anaconda.org/" = ["https://mirrors.cernet.edu.cn/anaconda/cloud"]

[pypi-config]
index-url = "https://mirrors.cernet.edu.cn/pypi/web/simple"
```

`mirrors` 把 Conda channel 请求优先映射到 CERNET；`pypi-config.index-url` 只会在 `pixi init` 时写入新项目的 `pixi.toml` 或 `pyproject.toml`，并不是所有已有项目都会自动继承的全局 PyPI 索引。已有项目需要检查自己的 manifest，必要时显式写入项目级索引。Python 侧不再叠加 `extra-index-url`，避免同名包同时来自多个索引所带来的 dependency-confusion 风险。

若怀疑镜像同步延迟，可以在单次操作中忽略用户级配置：

```bash
PIXI_NO_CONFIG=1 pixi install
```

这不会覆盖项目自身的配置；如项目内也写了镜像，仍应先审阅 `pixi.toml`。CERNET 联合入口会动态调度后端节点，2026-09-01 的可达性实测不能替代长期监控，也不应因此关闭 TLS 或锁文件、repodata 的校验。可进一步参考 [Pixi 配置参考](https://pixi.prefix.dev/latest/reference/pixi_configuration/)、[MirrorZ Anaconda 帮助页](https://help.mirrors.cernet.edu.cn/anaconda/) 和 [MirrorZ PyPI 帮助页](https://help.mirrors.cernet.edu.cn/pypi/)。

## 如何把环境导出给他人

**假设**另一个人*使用 Conda 环境*

```bash
pixi workspace export conda-environment >> environment.yml
```

# 结尾

如果要上传到 GitHub 等代码托管平台，例如本文的样例，仓库只需包含**最精要的资产**（比如 `.gitignore`、`pixi.toml`、`pixi.lock`、源码等），并将所有依赖项交由 Pixi 管理。这样有助于保持仓库整洁，也能保障环境的可复现性。

未来，任何一位开发者克隆您的项目后，无需担忧环境配置的琐碎问题，只需简单的：

```bash
pixi install
pixi run python hello.py
```

一个与您完全一致的环境就已准备就绪，现在就开始您的高效开发之旅吧！
