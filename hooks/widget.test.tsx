import { expect, mock, test } from 'claude-code/testing'

// 桌面浮窗的数据通路：主会话一发消息、一用工具，就把对应乐手写进
// ~/.claude/ultracode-band/state.json；这一轮结束写回 idle（睡觉）。

const writes: { path: string; role: string }[] = []

const engine = (on: any) => {
  mock.env(on, { HOME: '/home/test' })
  mock.clock(on)
  // 引擎在插件之下：记录每次 $.fs.write，不真的落盘
  on('fs.write', (_: any, e: any) => {
    writes.push({ path: e.path, role: JSON.parse(e.text).role })
    return { value: undefined }
  })
  on('ui.log', () => ({ value: undefined }))
  on('prompt.submit', (_: any, e: any) => ({ text: e.text }))
  // 工具本身：直接答一个结果
  on('tool.call', () => ({ result: 'ok', text: 'ok' }))
  on('turn.complete', () => ({ text: '' }))
}

const lastRole = () => writes[writes.length - 1]?.role
const call = ($: any, input: any) => $.tool.call(input)
const endTurn = ($: any) =>
  $.turn.complete({ answer: 'done', durationMs: 1, isAborted: false, turnId: 't', reason: 'answer', text: '' })

test('a message wakes Clawd as vocalist, and the state file is in a fixed place', async ($, on) => {
  writes.length = 0
  engine(on)
  await ($ as any).prompt.submit({ text: '帮我看看这个' })
  expect(lastRole()).toBe('vocalist')
  expect(writes[0]?.path).toBe('/home/test/.claude/ultracode-band/state.json')
})

test('every kind of tool work has a musician, so Clawd never sleeps while working', async ($, on) => {
  writes.length = 0
  engine(on)
  const cases: [any, string][] = [
    [{ tool: 'Bash', command: 'npm install' }, 'guitarist'],
    [{ tool: 'Edit', file_path: 'a.ts', old_string: 'a', new_string: 'b' }, 'keyboardist'],
    [{ tool: 'Bash', command: 'npx vitest run' }, 'tuner'],
    [{ tool: 'Bash', command: 'git status' }, 'trumpeter'],
    [{ tool: 'Bash', command: 'ls -la' }, 'drummer'],
    [{ tool: 'Read', file_path: 'a.ts' }, 'violinist'],
    [{ tool: 'Grep', pattern: 'x' }, 'bassist'],
    [{ tool: 'WebFetch', url: 'https://example.com', prompt: 'p' }, 'dj'],
    [{ tool: 'mcp__ccd_turn__update_plan', advance: true }, 'dj'],
  ]
  for (const [input, role] of cases) {
    await call($, input)
    expect(`${input.tool}:${lastRole()}`).toBe(`${input.tool}:${role}`)
  }

  // 同一乐手连续出现：不重复写盘
  const before = writes.length
  await call($, { tool: 'Bash', command: 'pytest -q' })
  await call($, { tool: 'Bash', command: 'pytest -q' })
  expect(writes.length).toBe(before + 1)

  // 这一轮结束 → 睡觉
  await endTurn($)
  expect(lastRole()).toBe('idle')
})
