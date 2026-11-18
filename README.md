# ultracode-band

## 安装

在终端里的 Claude Code 会话中输入：

```
/plugin install ultracode-band --marketplace jinsixiong9-coder/ultracode-band
```

或者在 shell 里：

```bash
claude plugin install ultracode-band --marketplace jinsixiong9-coder/ultracode-band
```

桌面 App 里 `/plugin` 用不了：点输入框旁边的 +，选 Plugins，Add marketplace 填 `jinsixiong9-coder/ultracode-band`，再 Add plugin。

装在用户范围后，之后新开的每个会话都会加载它。

这是私有仓库：只有被邀请的 GitHub 账号能安装，而且安装的电脑上要先有 github.com 的 git 凭据（例如先运行 `gh auth login`，再运行 `gh auth setup-git`），安装过程不会弹出登录。

一个 Claude Code 桌面 mod。**Clawd 乐团常驻在侧边和桌面上**，根据当前工作自动切换角色：

- **有子智能体时** → 🎼 指挥，每个子智能体成为乐队成员（键盘、鼓、调音、贝斯、主唱、DJ、小提琴、小号、吉他）
- **没有子智能体时** → 根据当前操作独奏：
  - 编辑代码 → 🎹 键盘手
  - 跑构建/安装 → 🎸 吉他手
  - 测试 → 🎚️ 调音师
  - 制定计划 → 🎤 主唱
- **完全空闲** → 😴 待机

当消息包含 **ultracode** 或 Workflow 启动时，输入框上方额外显示紫色像素横幅：Clawd 弹吉他、格子随节拍闪烁。

## 核心特性

### 常驻显示（无需 ultracode）
- **桌面浮窗**：macOS 独立程序，半透明悬浮，实时显示当前角色
- **侧边面板**：应用内查看 Clawd 当前状态和所有子智能体详情
- **任务提示**：清单步骤完成时自动显示进度

### Ultracode 增强模式
消息包含 `ultracode` 或启动 Workflow 时，输入框上方显示动画横幅：
- 紫色像素格子随节拍闪烁，光波向左扩散
- Clawd 在右侧弹吉他，眼睛开合，火花飞溅，音符上浮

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
- **点击**：跳转到 Claude 应用
- **遇到阻碍**：弹窗显示任务描述，可复制去 ChatGPT

启动方式（仓库里只有源码，第一次要先编译；需要 Xcode 命令行工具和 Node）：
```bash
cd desktop-widget
swiftc -O ClawdWidget.swift -o ClawdWidget
./ClawdWidget &
```

浮窗每秒读一次 `~/.claude/ultracode-band/state.json`（由 hook 写入），用 `render-role.mjs` 把当前角色画成 Clawd 像素画。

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

或让 mod 自动启动（在 hooks 里加 session.start 钩子调用 `launch.sh`）。

### 2. 侧边面板（始终可见）
在应用内查看 Clawd 当前角色和所有子智能体详情：
- 任务描述
- 状态（演奏中 ♪ / 已完成 ✓）
- 当前正在做的操作（"正在编辑 foo.ts" / "正在运行 npm test"）

打开方式：Pane `ultracode-band`（具体命令取决于应用版本）。

### 3. 任务步骤完成提示
任务清单每前进一步，`update_plan` 工具行下方显示：
> ✓ 已完成：编写 Swift 桌面浮窗程序（进度 1/4）

## Ultracode 增强模式

当消息包含 `ultracode` 或启动 Workflow 时，额外功能：
- **横幅动画**：输入框上方显示紫色像素格子 + 弹吉他的 Clawd，格子随节拍闪烁并向左扩散
- **乐队演奏**：子智能体的 Clawd 图标在 Workflow 行下方排成一排，实时演奏

预览动画：`node dev/preview.mjs`，然后打开 `dev/preview.html` 或 `dev/gallery.html`。
