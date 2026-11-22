import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const root = fileURLToPath(new URL('../', import.meta.url))

test('scene resolver honours windows, hysteresis, click override and building', { skip: process.platform !== 'darwin' }, async t => {
  const dir = mkdtempSync(join(tmpdir(), 'band-scenes-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const exe = join(dir, 'scene-test')
  const run = promisify(execFile)
  await run('swiftc', ['-O', 'tests/scene-resolver/main.swift', 'desktop-widget/ConfigStore.swift',
    'desktop-widget/SceneEngine.swift', '-o', exe], { cwd: root, timeout: 60_000 })
  const { stdout } = await run(exe, [], { timeout: 10_000 })
  assert.match(stdout, /ALL PASS/, stdout)
})
