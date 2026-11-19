#!/bin/bash
set -euo pipefail
cd -P -- "$(dirname -- "$0")"
widget="$PWD/ClawdWidget"
runtime="${HOME:?}/.claude/ultracode-band"
umask 077
mkdir -p "$runtime"
exec 9>"$runtime/launch.lock"
/usr/bin/lockf -t 60 9
export PATH="${PATH:-/usr/bin:/bin}:/opt/homebrew/bin:/usr/local/bin"
command -v node >/dev/null || { echo '找不到 Node，无法渲染乐手。' >&2; exit 1; }

# 按当前用户和可执行文件匹配，不把其他安装、测试进程或同名命令当成这个浮窗。
widget_pids() {
  if [[ -e "$widget" ]]; then
    /usr/sbin/lsof -nP -a -u "$(id -un)" -c '/^ClawdWidget$/' -d txt -t "$widget" 2>/dev/null || true
  fi
}

if [[ ! -x "$widget" || ClawdWidget.swift -nt "$widget" ]]; then
  build=$(mktemp -d "$PWD/.clawd-build.XXXXXX")
  trap 'rm -rf -- "$build"' EXIT
  swiftc -O ClawdWidget.swift -o "$build/ClawdWidget"
  # 编译成功才关闭旧版本；替换文件之前用旧 inode 找到正在运行的副本。
  for pid in $(widget_pids); do kill -TERM "$pid" || true; done
  for ((i=0; i<30; i++)); do
    [[ -z "$(widget_pids)" ]] && break
    sleep 0.1
  done
  [[ -z "$(widget_pids)" ]] || { echo '旧浮窗未退出，保留原版本。' >&2; exit 1; }
  mv -f "$build/ClawdWidget" "$widget"
fi

if [[ -n "$(widget_pids)" ]]; then
  echo "桌面浮窗已在运行"
  exit 0
fi
nohup "$widget" </dev/null >>"$runtime/widget.log" 2>&1 9>&- &
pid=$!
sleep 0.2
kill -0 "$pid" 2>/dev/null || { echo "浮窗启动失败，请查看 $runtime/widget.log" >&2; exit 1; }
echo "桌面浮窗已启动（PID ${pid}）"
