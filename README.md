# Clawd Band

A macOS desktop companion for Claude Code: a pixel-art Clawd that lives on your desktop and
reacts to what your Claude Code session is doing — building, running tests, reading files —
and to your Mac itself: local time, CPU temperature, and whether Claude is running at all.

<p align="center">
  <img src="art/gifs/clawd-code.gif" width="216" alt="typing code">
  <img src="art/gifs/clawd-hot.gif" width="216" alt="too hot">
  <img src="art/gifs/clawd-cat.gif" width="216" alt="moon cat">
</p>

> **Fan project.** Clawd-style pixel art inspired by Claude Code. Not affiliated with,
> endorsed by, or supported by Anthropic.

## What it does

- **13 pixel animations**, each with its own trigger
- **Time-aware**: coffee in the morning, drowsy after lunch, a cat at night
- **CPU-aware**: fans itself when the hottest core hits 85°C (leaves at 80°C, no flicker)
- **Build-aware**: `npm / cargo / swift build / xcodebuild` and friends switch it to "typing code"
- **Click reactions**: coffee, wave, cheer, pizza / burger / fried rice at lunch, rub its eyes to wake up
- **Occlusion dodge**: fades and passes clicks through when another window covers it —
  no Accessibility or Screen Recording permission needed
- **Menu bar controls**: every switch, plus `Fn + F8` to toggle the widget from anywhere

| Scene | Trigger |
| --- | --- |
| idle | default |
| code | Claude is building / installing |
| hot | hottest CPU core ≥ 85°C |
| sleepy / sleep | 13:00–17:00, or sleep mode when everything is idle |
| coffee / wave / cheer | click, by time of day |
| pizza / burger / rice | click 12:00–13:00 |
| cat | 21:00–06:00 |
| think | waiting for Claude's reply |
| rub | click a drowsy Clawd |

## Requirements

- macOS 12+ (Apple Silicon verified)
- Node 18+ (used to render the character SVG)
- Xcode Command Line Tools — only if you build the app yourself

No third-party npm packages, no Python, no network access.

## Install

**1. The Claude Code plugin** (writes session state to `~/.claude/ultracode-band/state.json`):

```
/plugin marketplace add jinsixiong9-coder/ultracode-band
/plugin install ultracode-band@ultracode-band
```

Or from a shell:

```bash
claude plugin marketplace add jinsixiong9-coder/ultracode-band
claude plugin install ultracode-band@ultracode-band
```

**2. The desktop app** — download `ClawdWidget.zip` from [Releases](../../releases/latest),
unzip it, move `ClawdWidget.app` to `~/Applications` and open it. There is no Dock icon;
a 🦀 appears in the menu bar.

The app is **ad-hoc signed, not notarized**. On first launch, right-click → Open. If macOS
still refuses, run:

```bash
xattr -dr com.apple.quarantine ~/Applications/ClawdWidget.app
```

**3. Restart your Claude Code session** so the new hooks load.

## Build from source

```bash
./scripts/build-all.sh          # builds dist/ClawdWidget.app and syncs art
open dist/ClawdWidget.app
```

Run from source without packaging:

```bash
./desktop-widget/launch.sh      # compiles on first run, then launches
./desktop-widget/launch.sh --start-closed   # hotkey listener only
```

Tests (no Claude account needed):

```bash
cd src && node --test tests/
```

## Privacy

- The plugin only writes a small JSON file to `~/.claude/ultracode-band/state.json`.
- The app reads that file, local time, and CPU temperature sensors via IOHID.
- **No network requests. Nothing leaves your machine.**

## Layout

| Path | Purpose |
| --- | --- |
| `.claude-plugin/` | plugin + marketplace manifests |
| `hooks/` | event hooks, role mapping, pixel-art SVG modules |
| `desktop-widget/` | Swift/AppKit floating window, settings, scene engine |
| `art/` | sprite sheets, GIF previews, generators |
| `tests/` | Node tests |

## License

MIT — see [LICENSE](LICENSE).

中文说明：[README.zh-CN.md](README.zh-CN.md)
