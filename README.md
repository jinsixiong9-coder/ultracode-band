# ultracode-band

桌面挂件的安装、使用、美术素材和测试见[中文说明书](说明书.md)与[依赖说明](deps/README.md)。

## 安装

在终端里的 Claude Code 会话中输入：

```
/plugin marketplace add jinsixiong9-coder/ultracode-band
/plugin install ultracode-band@ultracode-band
```

或者在 shell 里：

```bash
claude plugin marketplace add jinsixiong9-coder/ultracode-band
claude plugin install ultracode-band@ultracode-band
```

桌面 App 里 `/plugin` 用不了：点输入框旁边的 +，选 Plugins，Add marketplace 填 `jinsixiong9-coder/ultracode-band`，再 Add plugin。

装在用户范围后，之后新开的每个会话都会加载它。

这是私有仓库：只有被邀请的 GitHub 账号能安装，而且安装的电脑上要先有 github.com 的 git 凭据（例如先运行 `gh auth login`，再运行 `gh auth setup-git`），安装过程不会弹出登录。

一个**纯桌面挂件**：Clawd 常驻在 macOS 桌面上，按时间、CPU、构建状态和点击播放动画。
插件只负责把 Claude Code 当前在做什么写进状态文件，不在输入框、工具行或侧边面板里渲染任何 UI。

## 核心特性

- **桌面浮窗**：macOS 独立程序，半透明悬浮，实时显示当前角色
- 应用内不渲染横幅、乐手舞台、侧边面板或任务提示，输入框保持干净

## 场景动画与设置（2026-11-24）

浮窗现在有十三组 Clawd 像素动画。待机场景会跟随时间、CPU、构建状态和睡眠模式切换：

| 场景 | 触发规则 |
| --- | --- |
| 普通 Clawd | 默认待机，偶尔眨眼 |
| 犯困 | 本地时间 13:00–17:00，被点醒前一直犯困 |
| 睡眠（睡帽） | 打开睡眠模式，且 Claude 桌面端没开、也没有任务在跑 |
| ☕️ 喝咖啡 | 手动点击（早上时段）或测试播放 |
| 🌙 月光撸猫 | 本地时间 21:00–06:00 |
| 🔥 好热 | CPU 最高温 ≥ 阈值（默认 85°C，滞回 5°C） |
| ⌨️ 敲代码 | Claude 正在构建/安装项目 |
| 🎼 乐队 | 设置里打开「乐队模式」后，按当前乐手显示 |

点击 Clawd 会按系统时间挑动画：

| 本地时间 | 点击结果 |
| --- | --- |
| 06:00–12:00 工作日 | 喝咖啡 / 招手，各 50% |
| 06:00–12:00 周六日 | 欢呼雀跃 / 喝咖啡 / 招手，各 1/3 |
| 12:00–13:00 | 招手 / 吃披萨 / 吃汉堡 / 吃炒饭，各 1/4 |
| 13:00–17:00 | 点犯困的 Clawd → 揉眼睛 → 正常；之后点击是招手 |
| 其余时间 | 招手 |

优先级：点击动画 > CPU 过热 > 乐队优先 > 构建 > 乐队 > 睡眠模式 > 下午犯困 > 夜间猫 > 普通待机。
睡眠 Clawd 被点击会揉眼睛醒来，5 分钟内不再睡回去；Claude 桌面端一打开就自动切回普通 Clawd。

**动画素材**：`art/sprites/` 下有 13 组雪碧图（深色底 + 透明底），`art/gifs/` 是对应 GIF，
`art/source/build.py` 是逐像素生成脚本。所有新动作使用官方式的短手臂，靠身体纵向拉伸/挤压表现动作。

**设置**：所有开关都在菜单栏 🦀 里（显示/隐藏、固定桌面、睡眠模式、时段规则、14 个动画预览、设置窗口）。
菜单栏项目太多时 🦀 会被系统藏到刘海下面，此时**右键桌面上的 Clawd** 也能打开同一份菜单。
设置窗口里可以改时段起止时间、过热阈值、避让延时，并逐个测试动画。

**打包成 App**（需要 Xcode 命令行工具，不需要完整 Xcode）：
```bash
./scripts/build-all.sh
open dist/ClawdWidget.app
```

不想自己编译的话，直接下载已打包的 App：[Releases · ClawdWidget-0.3.1.zip](https://github.com/jinsixiong9-coder/ultracode-band/releases/latest)。
仓库源码里不附带二进制；App 采用 ad-hoc 签名，未经 Apple 公证，首次打开若被拦可用 `xattr -dr com.apple.quarantine ClawdWidget.app`。桌面运行仅在 Apple Silicon / macOS 26.6 上验证。

配置保存在 `~/.claude/ultracode-band/config.json`，状态仍由 hook 写入同目录的 `state.json`（新增 `building` 字段）。

## 新功能（2026-11-18）

### 1. 桌面浮窗
`desktop-widget/ClawdWidget` 是一个独立的 macOS 悬浮程序，显示当前 Clawd 的角色动画：

- **多子智能体时**：显示指挥 🎼
- **没有子智能体时**：
  - 编辑代码 → 键盘手 🎹
  - 跑构建/安装 → 吉他手 🎸
  - 测试 → 调音师 🎚️
  - 制定计划 → 主唱 🎤
- **需要输入时**：播放系统提示音，图标弹跳
- **点击**：按当前时段播放对应动画（咖啡 / 招手 / 欢呼 / 吃饭 / 揉眼睛）
- **Fn + F8**：在任意应用里按住 `Fn`（地球键）再按 `F8`，关闭浮窗；再按一次，在原位置重新打开并显示 Claude 当前的乐手，不抢焦点。关窗不会退出后台快捷键或停用 Claude 插件。适用于顶排默认控制媒体的 Mac 键盘；如果 `Fn + F8` 播放或暂停了音乐，请在「系统设置 → 键盘 → 键盘快捷键 → 功能键」关闭「将 F1、F2 等键用作标准功能键」。单按播放/暂停键不会切换浮窗。
- **遇到阻碍**：弹窗显示任务描述，可复制去 ChatGPT

在本机仓库根目录或插件安装目录运行（需要 macOS 图形会话、Xcode 命令行工具和 Node）：
```bash
./desktop-widget/launch.sh
```

追加 `--start-closed` 可只启动后台快捷键监听，第一次按 `Fn + F8` 时才打开浮窗。脚本会在首次启动或 Swift 源码更新后重新编译，并替换同一目录正在运行的旧浮窗；重复运行不会再开一个窗口。运行日志在 `~/.claude/ultracode-band/widget.log`。仅安装插件不会启动浮窗。

浮窗每秒读一次 `~/.claude/ultracode-band/state.json`（由 Claude **Code** 会话的 hook 写入），用 `render-role.mjs` 把当前角色画成 Clawd 像素画。普通消息也会触发乐手；`ultracode` 不是浮窗的开关。普通 Claude Chat 不会产生这些 Code 事件。

Clawd 在主会话里随工具切换乐手，这一轮说完就回去睡觉：

| 主会话在做的事 | 乐手 |
| --- | --- |
| 你刚发出消息，Claude 在想 | 主唱 |
| 编辑、写文件 | 键盘手 |
| 跑测试 | 调音师 |
| 编译、安装依赖 | 吉他手 |
| git / gh | 小号手 |
| 其他终端命令 | 鼓手 |
| 读文件 | 小提琴手 |
| 搜索文件 | 贝斯手 |
| 联网、调用 MCP 工具 | DJ |
| 派出子智能体 / Workflow | 指挥 |

如果画面一直待机，先在本机 Claude Code 的新会话里让它读取一个文件。检查状态文件里的 `role` 和 `at` 是否变化：没有变化，检查 `claude plugin list` 中插件是否已启用；有变化但画面不动，从你使用的安装目录重新执行启动脚本并查看浮窗日志。很快的工具调用可能短于一次浮窗轮询。

## 项目结构与验证

| 路径 | 职责 |
| --- | --- |
| `.claude-plugin/` | 私有 marketplace 与插件清单、版本 |
| `hooks/hooks.json`、`hooks/register.tsx` | 注册 Claude Code 事件，把提示、工具和子智能体映射成角色并写入状态文件；不渲染任何应用内 UI |
| `hooks/art/` | 各乐手角色的像素 SVG；浮窗复用同一套素材 |
| `types/` | 角色、乐手和插件状态的 TypeScript 契约 |
| `desktop-widget/` | Swift/AppKit 浮窗、Node 角色渲染器和本机启动脚本 |
| `dev/`、`tools/` | 生成预览、素材检查和转换工具 |

在仓库根目录运行 `claude plugin validate .` 和 `claude plugin test .`。在已登录的 macOS 桌面还能运行 `node --test tests/widget-macos.test.mjs`，验证编译、旧版替换、快捷键事件处理和真实 WebView 画面。测试只操作临时副本，不需要 Claude 账号；系统是否把实体键盘的 `Fn + F8` 投递给浮窗，需要在桌面手动确认。
