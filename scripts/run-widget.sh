#!/bin/bash
# 启动浮窗：优先用已打包 App，没有就退回源码启动。
set -euo pipefail
here=$(cd -P -- "$(dirname -- "$0")/.." && pwd)
if [ -d "$here/dist/ClawdWidget.app" ]; then
  exec open "$here/dist/ClawdWidget.app"
fi
exec "$here/desktop-widget/launch.sh" "$@"
