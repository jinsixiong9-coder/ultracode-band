# Clawd 乐队（ultracode-band）

一个**纯桌面挂件**：Clawd 常驻在 macOS 桌面上，按时间、CPU 温度、构建状态和点击播放动画。
插件只负责把 Claude Code 当前在做什么写进状态文件，不在输入框、工具行或侧边面板里渲染任何 UI。

> 粉丝作品：像素风格灵感来自 Claude Code 的吉祥物。与 Anthropic 无隶属关系，未获其背书。

## 安装

**1. Claude Code 插件**（把会话状态写到 `~/.claude/ultracode-band/state.json`）：

```
/plugin marketplace add jinsixiong9-coder/ultracode-band
/plugin install ultracode-band@ultracode-band
```

或在 shell 里：

```bash
claude plugin marketplace add jinsixiong9-coder/ultracode-band
claude plugin install ultracode-band@ultracode-band
```

桌面 App 里 `/plugin` 用不了：点输入框旁边的 +，选 Plugins，Add marketplace 填
`jinsixiong9-coder/ultracode-band`，再 Add plugin。装在用户范围后，之后新开的每个会话都会加载它。

**2. 桌面 App**：从 [Releases](../../releases/latest) 下载 `ClawdWidget.zip`，解压后把
`ClawdWidget.app` 放进 `~/Applications` 并打开。没有 Dock 图标，菜单栏会出现 🦀。

App 采用 ad-hoc 签名、未经 Apple 公证，首次打开若被拦：右键 →「打开」，仍不行则执行：

```bash
xattr -dr com.apple.quarantine ~/Applications/ClawdWidget.app
```

**3. 重开 Claude Code 会话**，新的 hook 才会加载。

## 从源码构建

```bash
./scripts/build-all.sh          # 生成 dist/ClawdWidget.app 并同步素材
open dist/ClawdWidget.app
```

直接从源码运行：

```bash
./desktop-widget/launch.sh
./desktop-widget/launch.sh --start-closed   # 只启动后台快捷键监听
```

测试（不需要 Claude 账号）：

```bash
cd src && node --test tests/
```

## 核心特性

- **桌面浮窗**：macOS 独立程序，半透明悬浮，实时显示当前角色
- **13 组像素动画**，按优先级切换：
  点击动画 > CPU 过热 > 乐队优先 > 构建 > 乐队 > 睡眠模式 > 下午犯困 > 夜间猫 > 普通待机
- **点击规则**：早上咖啡/招手；周末欢呼；午饭披萨/汉堡/炒饭；下午犯困时可点醒
- **遮挡避让**：被窗口盖住且鼠标移入时半透明、点击穿透，不需要辅助功能或录屏权限
- **Fn + F8**：任意应用里开关浮窗
- **零第三方依赖**：只用系统框架 + Node 内置模块

## 隐私

- 插件只写一个 JSON 文件到 `~/.claude/ultracode-band/state.json`
- 浮窗读取该文件、本地时间和 IOHID 温度传感器
- **不联网，数据不离开本机**

## 项目结构

| 路径 | 职责 |
| --- | --- |
| `.claude-plugin/` | 插件与 marketplace 清单、版本 |
| `hooks/` | 注册 Claude Code 事件，把工具调用映射成角色并写状态文件 |
| `hooks/art/` | 各乐手角色的像素 SVG；浮窗复用同一套素材 |
| `desktop-widget/` | Swift/AppKit 浮窗、场景引擎、设置窗口、Node 渲染器 |
| `art/` | 13 组雪碧图、GIF 预览、逐像素生成脚本 |
| `tests/` | Node 测试 |

更多细节见 [13组动画与交互逻辑说明.md](13组动画与交互逻辑说明.md)、[说明书.md](说明书.md)、[deps/README.md](deps/README.md)。
英文说明：[README.md](README.md)。

## 许可

MIT，见 [LICENSE](LICENSE)。
