import assert from 'node:assert/strict'
import { execFile, execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const root = fileURLToPath(new URL('../', import.meta.url))

// Check instrument-specific pixels in a WKWebView snapshot, not the input JSON or PNG file hash.
function hasColor(png, [r, g, b]) {
  if (!existsSync(png)) return false
  const bmp = `${png}.bmp`
  execFileSync('/usr/bin/sips', ['-s', 'format', 'bmp', png, '--out', bmp], { stdio: 'ignore' })
  const bytes = readFileSync(bmp)
  const start = bytes.readUInt32LE(10), width = bytes.readInt32LE(18), height = Math.abs(bytes.readInt32LE(22))
  const size = bytes.readUInt16LE(28) / 8
  assert.ok(size === 3 || size === 4, 'expected a 24/32-bit BMP')
  const stride = Math.ceil(width * size / 4) * 4
  let matches = 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = start + y * stride + x * size
      if (Math.abs(bytes[i] - b) < 5 && Math.abs(bytes[i + 1] - g) < 5 && Math.abs(bytes[i + 2] - r) < 5) matches++
    }
  }
  return matches > 12
}

async function waitFor(check, message) {
  for (let i = 0; i < 80; i++) {
    if (check()) return
    await delay(150)
  }
  assert.fail(message)
}

test('Fn+F8 closes the window and reopens a fresh window with the latest role', { skip: process.platform !== 'darwin' }, async t => {
  const home = mkdtempSync(join(tmpdir(), 'band-shortcut-'))
  t.after(() => rmSync(home, { recursive: true, force: true }))
  const exe = join(home, 'desktop-widget', 'test-shortcut')
  mkdirSync(dirname(exe))
  cpSync(join(root, 'desktop-widget', 'render-role.mjs'), join(dirname(exe), 'render-role.mjs'))
  cpSync(join(root, 'hooks', 'art'), join(home, 'hooks', 'art'), { recursive: true })
  const run = promisify(execFile)
  await run('swiftc', ['tests/widget-shortcut/main.swift', 'desktop-widget/ClawdWidget.swift', 'desktop-widget/WidgetShortcut.swift',
    'desktop-widget/ConfigStore.swift', 'desktop-widget/SceneEngine.swift', 'desktop-widget/Avoidance.swift',
    'desktop-widget/DodgeLogic.swift', '-o', exe],
  { cwd: root, timeout: 60_000 })
  await run(exe, [], { env: { ...process.env, HOME: home }, timeout: 20_000 })
})

test('macOS launcher replaces a stale widget, starts only once and displays the hook state', { skip: process.platform !== 'darwin' }, async t => {
  const home = mkdtempSync(join(tmpdir(), 'band-widget-'))
  const widget = join(home, 'plugin copy', 'desktop-widget'), exe = join(widget, 'ClawdWidget')
  const state = join(home, '.claude', 'ultracode-band', 'state.json'), png = join(home, 'frame.png')
  const env = { ...process.env, HOME: home, CLAWD_SNAPSHOT: png, CLAWD_CLAUDE_RUNNING: '0' }
  const run = promisify(execFile)
  const launch = async () => (await run(join(widget, 'launch.sh'), [], { env, encoding: 'utf8', timeout: 60_000 })).stdout
  const pids = () => {
    try { return execFileSync('/usr/sbin/lsof', ['-nP', '-a', '-c', '/^ClawdWidget$/', '-d', 'txt', '-t', exe], { encoding: 'utf8' }).trim().split(/\s+/).filter(Boolean).map(Number) }
    catch (e) { if (e.status === 1) return []; throw e }
  }
  t.after(() => {
    if (existsSync(exe)) for (const pid of pids()) process.kill(pid, 'SIGTERM')
    rmSync(home, { recursive: true, force: true })
  })
  mkdirSync(widget, { recursive: true })
  for (const f of ['main.swift', 'ClawdWidget.swift', 'WidgetShortcut.swift', 'ConfigStore.swift', 'SceneEngine.swift',
    'SettingsWindow.swift', 'Avoidance.swift', 'DodgeLogic.swift', 'render-role.mjs', 'launch.sh']) cpSync(join(root, 'desktop-widget', f), join(widget, f))
  cpSync(join(root, 'desktop-widget', 'assets'), join(widget, 'assets'), { recursive: true })
  mkdirSync(join(home, '.claude', 'ultracode-band'), { recursive: true })
  writeFileSync(join(home, '.claude', 'ultracode-band', 'config.json'), JSON.stringify({
    version: 2, bandMode: true, cat: { enabled: false }, coffee: { enabled: false },
    hot: { enabled: false }, code: { enabled: false },
    sleepMode: { enabled: true }, rhythm: { enabled: false },
  }))
  cpSync(join(root, 'hooks', 'art'), join(dirname(widget), 'hooks', 'art'), { recursive: true })

  const launches = await Promise.all([launch(), launch()]) // clean install, simultaneous starts
  assert.equal(launches.filter(msg => msg.includes('PID')).length, 1)
  const first = pids()
  assert.equal(first.length, 1)
  await waitFor(() => hasColor(png, [91, 74, 158]), 'missing idle sleeping cap')
  await launch()
  assert.deepEqual(pids(), first)

  const source = join(widget, 'ClawdWidget.swift')
  const previous = statSync(exe).mtimeMs
  utimesSync(exe, new Date(0), new Date(0))
  const good = readFileSync(source)
  writeFileSync(source, '#error("intentional smoke test failure")')
  await assert.rejects(launch, /intentional smoke test failure/)
  assert.deepEqual(pids(), first, 'a failed build must leave the running widget alone')
  writeFileSync(source, good)
  await launch()
  assert.ok(statSync(exe).mtimeMs > previous)
  const restarted = pids()
  assert.equal(restarted.length, 1)
  assert.notDeepEqual(restarted, first)
  // Legacy location deliberately disagrees with the live hook output.
  writeFileSync(join(widget, 'state.json'), JSON.stringify({ role: 'idle' }))
  writeFileSync(state, JSON.stringify({ role: 'violinist' }))
  await waitFor(() => hasColor(png, [138, 75, 44]), 'missing violin pixels after Read')
  writeFileSync(state, JSON.stringify({ role: 'idle' }))
  await waitFor(() => hasColor(png, [91, 74, 158]), 'missing idle pixels after turn completion')
})
