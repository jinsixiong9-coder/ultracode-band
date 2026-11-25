import { expect, mock, test } from 'claude-code/testing'

// 乐队有两层：
// 1. 后台：把主会话/子智能体的角色写进 ~/.claude/ultracode-band/state.json，给桌面浮窗用；
// 2. 前台：Workflow / Agent 工具行下方画一排乐手，Pane 里显示主会话当前乐手和乐手列表。
// 两层都必须用 art/roles 里的乐手画，而不是 13 组常态 Clawd 动画。

const writes: { role: string }[] = []

const engine = (on: any) => {
  mock.env(on, { HOME: '/home/test' })
  mock.clock(on)
  on('fs.write', (_: any, e: any) => {
    writes.push({ role: JSON.parse(e.text).role })
    return { value: undefined }
  })
  on('ui.log', () => ({ value: undefined }))
  on('prompt.submit', (_: any, e: any) => ({ text: e.text }))
  on('agent.spawn', (_: any, e: any) => ({ model: 'opus', agentId: 'agent-' + e.workflow.agentIndex }))
  on('turn.complete', () => ({ text: '' }))
  on('tool.call', () => ({ result: 'ok', text: 'ok' }))
  on('ui.render', ($: any, e: any) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine row</Text>
  })
}

const WF_ROW = {
  plugin: 'ultracode-band',
  component: 'ToolUse',
  requestId: 'toolu_wf',
  surface: 'desktop',
  props: { tool_use_id: 'toolu_wf', tool: 'Workflow', input: {}, isRunning: true, isErrored: false, isInterrupted: false },
} as any

const PANE = {
  plugin: 'ultracode-band',
  component: 'Pane',
  requestId: 'ultracode-band',
  surface: 'desktop',
  props: { title: 'Clawd', bodyColumns: 40, bodyRows: 12, isFocused: false },
} as any

const spawn = ($: any, i: number) =>
  $.agent.spawn({
    tool_use_id: 'toolu_wf',
    prompt: 'p',
    description: `task ${i}`,
    subagentType: 'general-purpose',
    provider: { plugin: 'engine', tier: 'core' },
    parentModel: 'opus',
    background: true,
    fork: false,
    workflow: { runId: 'wf_test', agentIndex: i },
  })

test('subagents show up as a band of musicians under their Workflow row', async ($, on) => {
  engine(on)
  await ($ as any).prompt.submit({ text: '帮我做三件事' })
  for (const i of [1, 2, 3]) await spawn($, i)

  const row = await $.ui.mount(WF_ROW)
  const svg = await row.find({ type: 'Svg' })
  expect(svg).toBeTruthy()
  // 乐手画 + 角色名（1=键盘手，2=鼓手，3=调音师），不是常态 Clawd 雪碧图
  const asText = JSON.stringify(svg)
  expect(asText).toContain('<svg')
  expect(asText).toContain('键盘手')
  expect(asText).toContain('鼓手')
  expect(asText).toContain('调音师')
  // 原来的工具行还在
  expect((await row.find({ type: 'Text', text: /engine row/ }))?.text).toBe('engine row')
  await row.unmount()
})

test('a Workflow row without subagents is left untouched', async ($, on) => {
  engine(on)
  const row = await $.ui.mount(WF_ROW)
  expect(await row.find({ type: 'Svg' })).toBe(undefined)
  expect((await row.find({ type: 'Text', text: /engine row/ }))?.text).toBe('engine row')
  await row.unmount()
})

test('the pane shows the conductor role and its musician art', async ($, on) => {
  engine(on)
  await ($ as any).prompt.submit({ text: '开始干活' }) // 主会话 → 主唱
  await spawn($, 1) // 有子智能体 → 指挥

  const pane = await $.ui.mount(PANE)
  expect(await pane.find({ type: 'Text', text: /Clawd 乐团/ })).toBeTruthy()
  expect(await pane.find({ type: 'Text', text: /指挥/ })).toBeTruthy()
  const svg = await pane.find({ type: 'Svg' })
  expect(svg).toBeTruthy()
  expect(JSON.stringify(svg)).toContain('<svg')
  await pane.unmount()
})

test('subagents drive the desktop widget state', async ($, on) => {
  writes.length = 0
  engine(on)
  await ($ as any).prompt.submit({ text: '帮我做三件事' })
  expect(writes[writes.length - 1]?.role).toBe('vocalist')

  for (const i of [1, 2, 3]) await spawn($, i)
  expect(writes[writes.length - 1]?.role).toBe('conductor')

  // 还剩两个在跑：保持指挥
  await ($ as any).turn.complete({ agentId: 'agent-1', answer: '', durationMs: 1, isAborted: false, turnId: 't', reason: 'answer', text: '' })
  expect(writes[writes.length - 1]?.role).toBe('conductor')

  // 全部收工：回到 idle（浮窗睡觉）
  for (const agentId of ['agent-2', 'agent-3']) {
    await ($ as any).turn.complete({ agentId, answer: '', durationMs: 1, isAborted: false, turnId: 't', reason: 'answer', text: '' })
  }
  expect(writes[writes.length - 1]?.role).toBe('idle')
})
