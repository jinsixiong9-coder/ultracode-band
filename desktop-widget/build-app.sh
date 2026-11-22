#!/bin/bash
# 打出可双击的 ClawdWidget.app（ad-hoc 签名，不需要 Xcode）。
# 用法：./build-app.sh [输出目录，默认 build/]
set -euo pipefail
cd -P -- "$(dirname -- "$0")"
out="${1:-build}"
app="$out/ClawdWidget.app"
sources=(main.swift ClawdWidget.swift WidgetShortcut.swift ConfigStore.swift SceneEngine.swift
         SettingsWindow.swift Avoidance.swift DodgeLogic.swift)
command -v swiftc >/dev/null || { echo '找不到 swiftc，请先安装 Xcode 命令行工具。' >&2; exit 1; }

rm -rf "$app"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources/clawd" "$app/Contents/hooks"
swiftc -O "${sources[@]}" -o "$app/Contents/MacOS/ClawdWidget"

# 角色渲染器与素材：render-role.mjs 的相对导入 ../hooks/art 依赖 Contents/hooks。
cp render-role.mjs "$app/Contents/MacOS/render-role.mjs"
cp -R ../hooks/art "$app/Contents/hooks/art"
cp assets/clawd/*.png "$app/Contents/Resources/clawd/"

cat > "$app/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleName</key><string>ClawdWidget</string>
  <key>CFBundleDisplayName</key><string>Clawd 挂件</string>
  <key>CFBundleIdentifier</key><string>com.ultracode.band.widget</string>
  <key>CFBundleExecutable</key><string>ClawdWidget</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>0.2.0</string>
  <key>CFBundleVersion</key><string>2</string>
  <key>LSUIElement</key><true/>
  <key>NSHighResolutionCapable</key><true/>
</dict></plist>
PLIST

codesign --force --deep --sign - "$app" >/dev/null 2>&1 || echo '警告：ad-hoc 签名失败，首次打开可能需要右键→打开。'
echo "已生成 $app"
echo "双击打开，或：open \"$app\""
