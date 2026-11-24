import { expect, mock, test } from 'claude-code/testing'

// 插件现在是纯后台：只把角色写进 ~/.claude/ultracode-band/state.json 给桌面挂件用，
// 不在输入框上方、工具行或侧边面板里渲染任何东西。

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

const ABOVE = (surface: 'desktop' | 'terminal', isWorking = true) =>
  ({
    plugin: 'ultracode-band',
    component: 'AbovePrompt',
    requestId: 'above',
    surface,
    props: {
      hasSurvey: false,
      isCollapsed: false,
      isWorking,
      maxRows: 10,
      bodyColumns: 100,
      scroll: { offset: 0, bodyRows: 10 },
      view: {},
    },
  }) as any

const WF_ROW = {
  plugin: 'ultracode-band',
  component: 'ToolUse',
  requestId: 'toolu_wf',
  surface: 'desktop',
  props: { tool_use_id: 'toolu_wf', tool: 'Workflow', input: {}, isRunning: true, isErrored: false, isInterrupted: false },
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

test('no banner, band stage or pane is rendered in the app', async ($, on) => {
  engine(on)
  await ($ as any).prompt.submit({ text: '用 ultracode 帮我重构' })
  for (const i of [1, 2, 3]) await spawn($, i)

  for (const surface of ['desktop', 'terminal'] as const) {
    const above = await $.ui.mount(ABOVE(surface))
    expect(await above.find({ type: 'Svg' })).toBe(undefined)
    expect(await above.find({ type: 'Text', text: /Ultracode/ })).toBe(undefined)
    await above.unmount()
  }

  const row = await $.ui.mount(WF_ROW)
  expect(await row.find({ type: 'Svg' })).toBe(undefined)
  expect((await row.find({ type: 'Text', text: /engine row/ }))?.text).toBe('engine row')
  await row.unmount()

  const pane = await $.ui.mount({
    plugin: 'ultracode-band', component: 'Pane', requestId: 'ultracode-band',
    surface: 'desktop', props: { title: 'Clawd', bodyColumns: 40, bodyRows: 12, isFocused: false },
  } as any)
  expect(await pane.find({ type: 'Svg' })).toBe(undefined)
  expect(await pane.find({ type: 'Text', text: /Clawd 乐团/ })).toBe(undefined)
  await pane.unmount()
})

test('subagents still drive the desktop widget state', async ($, on) => {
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
