#!/bin/bash
# 启动桌面浮窗的脚本，mod 可以在 session.start 时调用
cd "$(dirname "$0")"
if ! pgrep -f ClawdWidget > /dev/null; then
  ./ClawdWidget &
  echo "桌面浮窗已启动"
else
  echo "桌面浮窗已在运行"
fi
