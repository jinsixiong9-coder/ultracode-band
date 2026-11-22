import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const root = fileURLToPath(new URL('../', import.meta.url))

test('dodge logic fades only when inside and mostly covered', { skip: process.platform !== 'darwin' }, async t => {
  const dir = mkdtempSync(join(tmpdir(), 'band-dodge-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const exe = join(dir, 'dodge-test')
  const run = promisify(execFile)
  await run('swiftc', ['-O', 'tests/dodge-logic/main.swift', 'desktop-widget/DodgeLogic.swift', '-o', exe],
    { cwd: root, timeout: 60_000 })
  const { stdout } = await run(exe, [], { timeout: 10_000 })
  assert.match(stdout, /ALL PASS/, stdout)
})
