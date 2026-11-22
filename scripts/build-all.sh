#!/bin/bash
# 重新编译 App，并把动画素材同步到浮窗目录。
set -euo pipefail
here=$(cd -P -- "$(dirname -- "$0")/.." && pwd)
cd "$here/desktop-widget"
./build-app.sh "$here/dist"
mkdir -p "$here/desktop-widget/assets/clawd"
cp "$here"/art/sprites/clawd-*.png "$here/desktop-widget/assets/clawd/" 2>/dev/null || true
echo "完成：$here/dist/ClawdWidget.app"
