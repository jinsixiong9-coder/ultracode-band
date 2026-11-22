#!/bin/bash
# 把当前检出同步到 Claude Code 的插件缓存，并更新安装记录。
# 会先备份 installed_plugins.json。
set -euo pipefail
here=$(cd -P -- "$(dirname -- "$0")/.." && pwd)
version=$(python3 -c 'import json, sys; print(json.load(open(sys.argv[1]))["version"])' "$here/.claude-plugin/plugin.json")
cache="$HOME/.claude/plugins/cache/ultracode-band/ultracode-band/$version"
record="$HOME/.claude/plugins/installed_plugins.json"
sha=$(git -C "$here" rev-parse HEAD 2>/dev/null || true)

if [ ! -f "$record" ]; then
  echo "没有找到 $record；请先在 Claude Code 里 /plugin install。" >&2
  exit 1
fi

mkdir -p "$cache"
rsync -a --delete \
  --exclude='.git' --exclude='.DS_Store' --exclude='build' --exclude='ClawdWidget' \
  --exclude='.clawd-build.*' --exclude='*.log' --exclude='state.json' --exclude='config.json' \
  --exclude='/.claude-plugin/types/' --exclude='/dev/*.html' --exclude='/tools/svg2png' \
  --exclude='/art/' --exclude='/deps/' --exclude='/dist/' --exclude='/scripts/' \
  "$here/" "$cache/"

cp "$record" "$record.bak-$(date +%Y%m%d-%H%M%S)"
python3 - "$record" "$cache" "$version" "$sha" <<'PY'
import json, sys
from pathlib import Path

path, cache, version, sha = sys.argv[1:]
path = Path(path)
d = json.loads(path.read_text())
entries = d.setdefault('plugins', {}).setdefault('ultracode-band@ultracode-band', [])
e = next((entry for entry in entries if entry.get('scope') == 'user'), None)
if e is None:
    e = {}
    entries.append(e)
e.update({'scope': 'user', 'installPath': cache, 'version': version})
if sha:
    e['gitCommitSha'] = sha
tmp = path.with_name(path.name + '.tmp')
tmp.write_text(json.dumps(d, indent=2) + '\n')
tmp.replace(path)
print('已更新安装记录：', e['installPath'])
PY
echo "完成。重开 Claude Code 会话后生效。"
