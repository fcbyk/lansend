# LANSend

局域网文件分享工具。一条命令启动 Web 服务，同一网络下的设备通过浏览器即可浏览、上传、下载文件，支持在线聊天和网速测试。

## 功能

- **文件浏览** — 目录导航、文件列表展示
- **文件预览** — 文本（语法高亮，支持 Go/Python/JS/TS/JSON/CSS/CPP/Markdown 等）、图片、视频/音频在线预览
- **文件下载** — 单文件下载、多文件批量打包 ZIP 下载
- **文件上传** — 拖拽上传（支持文件夹拖入）、分片上传、进度显示、上传密码保护
- **在线聊天** — 局域网设备间实时文字聊天
- **网速测试** — Ping 延迟、上传/下载速率测试
- **响应式布局** — 桌面端左右分栏（可拖拽调整宽度），移动端 Tab 切换
- **剪贴板复制** — 自动复制局域网访问地址
- **跨平台** — 支持 macOS、Windows、Linux

## 安装

### 一键安装

macOS / Linux（CLI，默认装到 `~/.local/bin`）：

```bash
curl -fsSL https://raw.githubusercontent.com/fcbyk/lansend/main/scripts/install.sh | sh
```

Windows PowerShell（CLI，默认装到 `%LOCALAPPDATA%\LANSend` 并加入用户 PATH）：

```powershell
irm https://raw.githubusercontent.com/fcbyk/lansend/main/scripts/install.ps1 | iex
```

两个脚本都会从 Releases 下载对应架构的最新版本，并用 `checksums.txt` 校验 SHA-256。安装目录可用环境变量 `LANSEND_INSTALL_DIR` 覆盖；`install.sh` 也支持 `-d DIR`，`install.ps1` 以文件方式运行时也支持 `-InstallDir DIR`。桌面端不经过脚本，直接下载 Release 里的 zip 解压使用。

### 下载二进制

从 [Releases](https://github.com/fcbyk/lansend/releases) 页面下载最新版本。CLI 覆盖 macOS（Apple Silicon / Intel）、Windows (x64) 和 Linux（x86_64 / ARM64）；桌面端（GUI）只发布 macOS 与 Windows。

### 从源码构建

#### 环境要求

- Go 1.26+
- Node.js 22+
- pnpm

#### 构建步骤

项目包含两个独立的可执行程序，同属一个 Go module（`server/`）：

- **壳 A**：CLI（纯控制台）→ `lansend`
- **壳 B**：桌面端（Wails）→ `lansend-desktop`

> 命令行名一律全小写 `lansend`（在 Linux/macOS 上 `LANSend` 这种大小写混杂的名字既难敲也容易出错）。`LANSend` 只是桌面端的显示名，出现在窗口标题、托盘、`LANSend.app` 和 exe 属性里，不要混用。

```bash
# 安装前端依赖
pnpm install

# 构建壳 A（CLI）：先构建前端并内嵌，再编译 CLI
pnpm build:cli

# 只构建前端（输出到 server/embeddist/dist）
pnpm build:web

# 构建壳 B（桌面端，独立构建，不包含在 CLI 构建内）
pnpm build:desktop

# 构建 macOS .app 包（在 macOS 上执行）
pnpm build:desktop:mac
```

桌面端界面源码在 `desktop-web/`（React + TypeScript），由 `vite.desktop.config.ts` 构建到 `server/desktop/frontend/dist`，再用 `//go:embed` 打进二进制。因此：

- `pnpm build:desktop` 已包含前端构建（类型检查 → vite → go build），一步到位
- 单独执行 `go build ./desktop` 之前必须先跑过一次 `pnpm build:web:desktop`，否则编译期报 `no matching files found`（产物不进 git，这是刻意为之）

所有 Go 二进制产物统一输出到 `build/`：

| 壳 | Windows | Linux / macOS |
|---|---|---|
| A | `build/lansend.exe` | `build/lansend` |
| B | `build/lansend-desktop.exe` | `build/lansend-desktop`（macOS 另打包为 `build/LANSend.app`） |

> 构建脚本一律使用显式包路径（`./cmd/lansend` 与 `./desktop`）。**不要使用 `go build ./...`**：它会同时编译桌面端，在缺少 GTK/webkit2gtk 的 Linux 环境会失败。

#### 版本号

版本号没有手写字段，唯一来源是**当前 HEAD 的提交时间**（committer date），与构建时间无关：

- 时间固定按北京时间（UTC+8）换算，与构建机器的时区无关；
- 格式 `YYYY.M.D`：年、月、日，各段去前导零；
- 例：`2026.1.1` = 2026 年 1 月 1 日，`2026.11.20` = 2026 年 11 月 20 日；
- 同一个 commit 永远得到同一个版本，切回旧 commit 重建得到旧版本；
- 当前 HEAD 没有 git 信息（源码 zip 等）时回退 `0.0.0`，构建不会中断；
- 同一天的所有提交版本相同，用短哈希区分；同日重发请先删除旧 tag 和 Release，再重新 `pnpm tag`；
- 时区是永久约定：改成别的时区等于改掉所有历史 commit 的版本号，已发布的标签会对不上。

| 位置 | 形态 |
|---|---|
| CLI | `lansend -v` → `lansend 2026.11.20 (d38a20d)` |
| 桌面端 | 窗口页脚底部的小字，点一下复制 |
| Windows exe | 属性 → 详细信息：文件版本 / 产品版本 |
| macOS `.app` | `Info.plist` 的 `CFBundleShortVersionString`，哈希在 `LANSendCommit` 键 |

发布流程（tag 只作触发器，不参与版本计算）：

```bash
# 1. 提交代码
git commit -am "..."

# 2. 按当前 HEAD 的提交日期（北京时间）计算版本号并打标签
pnpm tag

# 3. 推送标签，触发 CI 发布
pnpm release
```

CI 用同一个 `scripts/lib/version.mjs` 从 commit 时间计算版本，并断言结果与标签名一致；不一致说明标签不是 `pnpm tag` 生成的，构建会直接失败。

#### 图标资源

图标只有一个源文件 `server/desktop/assets/icon.png`：

| 产物 | 进仓库 | 用途 |
|---|---|---|
| `server/desktop/assets/icon.ico` | 是 | 多尺寸 ICO，桌面端托盘与窗口图标 |
| `server/desktop/assets/icon.icns` | 是 | macOS `.app` 的 Finder / Dock 图标（按 824/1024 网格留白） |
| `server/desktop/rsrc_windows_*.syso` | 否 | Windows exe 的 PE 资源：图标 + 版本信息 |
| `website/assets/*.png` | 否 | 主页的 favicon / apple-touch-icon / 社交分享卡片 |

除主页那几份派生资源外，图标是桌面端独有资产，CLI 不引用，因此不会进入 `lansend` 二进制。

更新图标源后重新生成前两个：

```bash
cd server/tools/iconres && go run .
```

syso 不进仓库，有两个原因：Go 的链接器只接受一个 `.rsrc` 段（图标和版本信息没法拆成两个文件分别提交），而版本号和哈希每天都不同。`pnpm build:desktop` 会在 `go build` 之前自动现生成，`-skip-assets` 保证已提交的 ico / icns 不被重写：

```bash
cd server/tools/iconres
go run . -version v2026.11.20 -commit d38a20d -skip-assets
```

代价是：Windows 上直接 `go build ./desktop`（不经过构建脚本）得到的 exe 没有文件图标和版本信息，运行时窗口与托盘图标不受影响（它们走 `//go:embed` 的 icon.ico）。

该工具是独立的 Go module，不会被主模块导入，也不影响 `go build`。

## 使用方式

### 快速开始

```bash
# 共享当前目录，端口 80
lansend
```

无参数时默认共享当前工作目录，等价于 `lansend -d .`。启动后终端会打印本机与局域网访问地址，并自动复制到剪贴板。

### 命令行模式

```bash
# 共享指定目录 + 下载 + 打开浏览器
lansend -d /path/to/share -1b

# 共享当前目录，指定端口，开启下载/上传/聊天并设置上传密码
lansend -p 8080 -1234

# 查看帮助
lansend --help
```

> 布尔短参数可以合并书写：`-1234` 等同于 `-1 -2 -3 -4`，`-1b` 等同于 `-1 -b`。带值的参数（`-p`、`-d`）不要混进合并组，单独写即可。

### 参数列表

| 参数 | 简写 | 默认值 | 说明 |
|------|------|--------|------|
| `--directory` | `-d` | 当前工作目录 | 指定共享目录路径 |
| `--port` | `-p` | `80` | 服务端口 |
| `--download` | `-1` | `false` | 启用下载功能 |
| `--upload` | `-2` | `false` | 启用上传功能 |
| `--chat` | `-3` | `false` | 启用聊天功能 |
| `--password` | `-4` | `false` | 提示设置上传密码 |
| `--browser` | `-b` | `false` | 启动后自动打开浏览器 |

## 开发

```bash
# 先构建 CLI，再同时启动 Vite 开发服务器和 Go 后端
pnpm dev
```

Vite 开发服务器会代理 API 请求到 Go 后端（默认 80 端口）。修改前端代码时自动热更新；修改 Go 代码后需要重新构建（`pnpm build:cli`）并重启。

### 目录结构

| 目录 | 内容 | 去向 |
|---|---|---|
| `src/` | 网页版分享界面（React） | `pnpm build:web` 后内嵌进 Go 二进制 |
| `desktop-web/` | 桌面端壳的界面（Wails） | 内嵌进桌面端二进制 |
| `server/` | Go 后端、CLI、桌面端入口 | 编译为 `lansend` |
| `website/` | 对外主页，纯静态站（无构建） | GitHub Pages，与二进制无关 |

### 主页

`website/` 是独立于产品的主页，发布在 <https://fcbyk.github.io/lansend/>。

三份源文件，没有构建步骤，也没有前端依赖：

| 文件 | 内容 |
|---|---|
| `index.html` | 结构，以及顶部那张图标精灵（正文图标全是 `<use href="#i-xxx">`） |
| `site.css` | 全部样式；设计令牌在文件最上面的 `:root`，换配色 / 圆角 / 节奏只动那一段 |
| `site.js` | 平台识别、复制命令、Hero 场景的数据包动画 |

```bash
pnpm serve:website   # 本地预览 http://localhost:5174
```

`website/assets/` 不进仓库，全部由图标源文件派生（见上一节的图标资源）：

```bash
pnpm sync:website   # 生成 icon-512.png / icon-180.png / og.png
```

脚本会比对时间戳，产物比源图新就跳过；改 HTML 时不必重复执行，源图换了才需要（或加 `--force` 强制重建）。

推送到 `main` 且改动了 `website/` 时，`.github/workflows/pages.yml` 会自动重新发布。首次启用需要在仓库 **Settings → Pages → Source** 选择 **GitHub Actions**。

## 技术栈

- **后端**：Go 标准库 `net/http`（Go 1.22+ 增强路由）、[cobra](https://github.com/spf13/cobra)（CLI）
- **前端**：React 19、TypeScript、Vite 8、Tailwind CSS 4、Lucide Icons
- **代码高亮**：[highlight.js](https://highlightjs.org/)
- **部署**：前端 SPA 通过 Go `embed.FS` 内嵌到二进制，单一文件部署

## License

[MIT](LICENSE)