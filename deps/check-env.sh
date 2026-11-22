#!/bin/bash
# 环境自检：缺什么、怎么装。
set -u
fail=0
note() { printf '  %s\n' "$1"; }
ok() { echo "✔ $1"; }
bad() { echo "✘ $1"; fail=1; }

echo "== 系统 =="
if command -v sw_vers >/dev/null; then ok "$(sw_vers -productName) $(sw_vers -productVersion)"; else bad "不是 macOS"; fi
echo "== Swift =="
if command -v swiftc >/dev/null; then ok "swiftc $(swiftc --version 2>/dev/null | head -1)"; else
  bad "缺少 swiftc"; note "安装：xcode-select --install"
fi
echo "== Node =="
if command -v node >/dev/null; then
  v=$(node --version | sed 's/^v//;s/\..*//')
  if [ "${v:-0}" -ge 18 ]; then ok "node $(node --version)"; else
    bad "node 版本过低：$(node --version)（需要 18+）"; note "安装：brew install node"
  fi
else
  bad "缺少 node"; note "安装：brew install node"
  note "影响：乐队角色无法渲染；四个场景动画仍可显示"
fi
echo "== Python / Pillow（仅生成动画时需要）=="
if command -v python3 >/dev/null; then
  if python3 -c "import PIL" 2>/dev/null; then ok "python3 $(python3 --version 2>&1 | awk '{print $2}') + Pillow"
  else bad "python3 有，但缺少 Pillow"; note "安装：python3 -m pip install --user pillow"; fi
else
  bad "缺少 python3"; note "安装：brew install python"
fi
echo "== 应用 =="
here=$(cd -P -- "$(dirname -- "$0")/.." && pwd)
if [ -d "$here/dist/ClawdWidget.app" ]; then
  ok "dist/ClawdWidget.app 已打包"
else
  bad "dist/ClawdWidget.app 不存在"; note "重新打包：scripts/build-all.sh"
fi
if [ $fail -eq 0 ]; then echo; echo "全部就绪。"; else echo; echo "有缺失项，见上方安装命令。"; exit 1; fi
