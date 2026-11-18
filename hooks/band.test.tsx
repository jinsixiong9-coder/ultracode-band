import { expect, test } from 'claude-code/testing'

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

const engine = (on: any) => {
  // Stand-ins for the engine beneath the plugin.
  on('prompt.submit', (_: any, e: any) => ({ text: e.text }))
  on('agent.spawn', (_: any, e: any) => ({ model: 'opus', agentId: 'agent-' + e.workflow.agentIndex }))
  on('turn.complete', () => ({ text: '' }))
  on('ui.render', ($: any, e: any) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine row</Text>
  })
}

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

test('an ultracode prompt shows the pixel banner; a plain one does not', async ($, on) => {
  engine(on)
  await ($ as any).prompt.submit({ text: 'please fix this' })
  let ui = await $.ui.mount(ABOVE('desktop'))
  expect(await ui.find({ type: 'Svg' })).toBe(undefined)
  await ui.unmount()

  await ($ as any).prompt.submit({ text: '用 ultracode 帮我重构' })
  ui = await $.ui.mount(ABOVE('desktop'))
  const svg: any = await ui.find({ type: 'Svg' })
  expect(svg?.props?.alt).toBe('Ultracode')
  expect(String(svg?.props?.source)).toContain('Ultracode')
  await ui.unmount()

  ui = await $.ui.mount(ABOVE('terminal'))
  expect((await ui.find({ type: 'Text', text: /Ultracode/ }))?.text).toContain('Ultracode')
  await ui.unmount()
})

test('workflow agents become keys, drums, tuner; a finished one puts down its instrument', async ($, on) => {
  engine(on)
  await ($ as any).prompt.submit({ text: 'ultracode' })
  for (const i of [1, 2, 3]) await spawn($, i)

  let ui = await $.ui.mount(WF_ROW)
  let svg: any = await ui.find({ type: 'Svg' })
  expect(String(svg?.props?.alt)).toContain('键盘手、鼓手、调音师')
  expect((await ui.find({ type: 'Text', text: /engine row/ }))?.text).toBe('engine row')
  await ui.unmount()

  await ($ as any).turn.complete({ agentId: 'agent-2', answer: 'ok', durationMs: 1, isAborted: false, turnId: 't', reason: 'answer', text: '' })
  ui = await $.ui.mount(WF_ROW)
  svg = await ui.find({ type: 'Svg' })
  expect(String(svg?.props?.source)).toContain('鼓手 ✓')
  await ui.unmount()

  // The main turn has ended but two agents still play: the banner stays.
  ui = await $.ui.mount(ABOVE('desktop', false))
  expect((await ui.find({ type: 'Svg' })) !== undefined).toBe(true)
  await ui.unmount()
})
