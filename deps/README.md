# 依赖说明

本项目**没有第三方 npm 包**，也没有需要 `pip install` 的运行期依赖。

| 依赖 | 谁需要 | 版本 | 检查 | 安装 |
| --- | --- | --- | --- | --- |
| macOS | 桌面浮窗 | 仅验证 Apple Silicon / macOS 26.6 | `sw_vers` | — |
| Xcode Command Line Tools | 编译 Swift 浮窗 | 任意较新版 | `xcrun --find swiftc` | `xcode-select --install` |
| Node.js | 浮窗渲染乐手 SVG、跑测试 | 18+ | `node --version` | `brew install node` |
| Python 3 + Pillow | 只有重新生成动画素材时需要 | 3.9+ | `python3 -c "import PIL"` | `python3 -m pip install --user pillow` |
| Python 3 | 本地插件同步脚本 | 3.9+ | `python3 --version` | `brew install python` |

## 为什么没有 node_modules

- 插件 hook 运行在 Claude Code 引擎里，用的是引擎注入的 `claude-code` 模块。
- 浮窗与测试只 `import 'node:fs'` 这类内置模块。
- `art/source/build.py` 用 Pillow 逐像素画图，不依赖其它包。

## 自检

```bash
./deps/check-env.sh
```

会逐项输出 OK/缺失 以及缺失项的安装命令。缺失 Node 时浮窗无法绘制乐队角色，
但四个场景动画是内嵌雪碧图，仍能显示。
