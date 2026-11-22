import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Musician, ConductorRole } from '../types'
// @ts-ignore plain-JS art modules
import { bannerSvg } from './art/banner.mjs'
// @ts-ignore plain-JS art modules
import { stageSvg } from './art/stage.mjs'
// @ts-ignore plain-JS art modules
import { ROLES, roleSvg } from './art/roles/index.mjs'

const active = atom({ plugin: 'ultracode-band', key: 'active' } as const, false)
const musicians = atom({ plugin: 'ultracode-band', key: 'musicians' } as const, [] as Musician[])
const conductorRole = atom({ plugin: 'ultracode-band', key: 'conductorRole' } as const, 'idle' as ConductorRole)
const needsInput = atom({ plugin: 'ultracode-band', key: 'needsInput' } as const, false)
const blockedTask = atom({ plugin: 'ultracode-band', key: 'blockedTask' } as const, null as string | null)
// 浮窗用它切「敲代码」场景：主会话正在跑构建/安装/编译时置 true。
const building = atom({ plugin: 'ultracode-band', key: 'building' } as const, false)

// 桌面浮窗的状态文件放在固定位置 ~/.claude/ultracode-band/state.json：
// 不管 hook 从开发目录还是安装后的副本运行，浮窗都读同一个文件。
// hooks 环境没有 Node（没有 require/fs），只能用引擎提供的 $.env / $.fs。
const stateFile = async ($: any): Promise<string> => {
  const home = await $.env.get('HOME')
  return home ? `${home}/.claude/ultracode-band/state.json` : `${$.plugin.root}/desktop-widget/state.json`
}

const syncDesktopWidget = async ($: any, role: ConductorRole) => {
  const needs = await read($, needsInput)
  const task = await read($, blockedTask)
  const isBuilding = await read($, building)
  const file = await stateFile($)
  try {
    await $.fs.write(file, JSON.stringify({
      role, needsInput: needs, blockedTask: task, building: isBuilding, at: await $.clock.now(),
    }))
  } catch (err) {
    $.ui.log(`ultracode-band: 写 ${file} 失败: ${String(err)}`)
  }
}

/** 构建状态变了才落盘（角色不变也要让浮窗知道）。 */
const setBuilding = async ($: any, value: boolean) => {
  if ((await read($, building)) === value) return
  await update($, building, () => value)
  await syncDesktopWidget($, await read($, conductorRole))
}

/** 换角色并通知浮窗；角色没变就什么都不写。 */
const setRole = async ($: any, role: ConductorRole) => {
  if ((await read($, conductorRole)) === role) return
  await update($, conductorRole, () => role)
  await syncDesktopWidget($, role)
}

// 主会话正在做的事 → 乐手。每种工具都有对应的乐手，Clawd 只要在干活就不会睡着。
// tool.call 事件里工具参数直接挂在 e 上（e.command、e.file_path），没有 e.input。
const TEST_CMD = /\b(test|tests|pytest|jest|vitest|mocha|cargo test|go test|xcodebuild test|swift test)\b/
const BUILD_CMD = /\b(build|install|compile|npm|pnpm|yarn|bun|cargo|make|gradle|swiftc|xcodebuild|brew|pip)\b/
const GIT_CMD = /\bgit\b|\bgh\b/
// 「真的在构建」：按 && || ; | 切开后看每段的第一个程序，避免 `git commit -m "fix build"`、`npm ls` 误判。
const BUILD_PROGRAMS = new Set([
  'npm', 'pnpm', 'yarn', 'bun', 'cargo', 'make', 'gradle', './gradlew', 'swift', 'swiftc', 'xcodebuild',
  'brew', 'pip', 'pip3', 'poetry', 'uv', 'go', 'dotnet', 'cmake', 'ninja', 'tsc', 'vite', 'webpack',
])
const BUILD_SUBCOMMANDS = new Set([
  'install', 'ci', 'add', 'build', 'run', 'compile', 'update', 'upgrade', 'bundle', 'package',
])
const isBuildCommand = (cmd: string): boolean => {
  if (!cmd) return false
  return cmd.split(/&&|\|\||;|\|/).some(part => {
    const words = part.trim().split(/\s+/).filter(w => w && !w.includes('='))
    if (words.length === 0) return false
    const prog = words[0].replace(/^.*\//, '')
    if (!BUILD_PROGRAMS.has(prog)) return false
    const sub = words[1] || ''
    // npm ls / npm view / cargo metadata 之类不算构建
    if (['npm', 'pnpm', 'yarn', 'bun'].includes(prog)) return BUILD_SUBCOMMANDS.has(sub)
    return true
  })
}
const inferRole = (e: any): ConductorRole => {
  const tool: string = e.tool || ''
  if (tool === 'Write' || tool === 'Edit' || tool === 'MultiEdit' || tool === 'NotebookEdit') return 'keyboardist'
  if (tool === 'Bash') {
    const cmd: string = e.command || ''
    if (TEST_CMD.test(cmd)) return 'tuner'
    if (BUILD_CMD.test(cmd)) return 'guitarist'
    if (GIT_CMD.test(cmd)) return 'trumpeter'
    return 'drummer'
  }
  if (tool === 'Read') return 'violinist'
  if (tool === 'Grep' || tool === 'Glob' || tool === 'LS') return 'bassist'
  if (tool === 'WebFetch' || tool === 'WebSearch' || tool.startsWith('mcp__')) return 'dj'
  if (tool === 'Agent' || tool === 'Task' || tool === 'Workflow') return 'conductor'
  return 'vocalist'
}

// Banner markup is cached per width so redraws hand the surface the exact same
// string and the running CSS animation is not restarted.
const bannerCache = new Map<number, string>()
const banner = (width: number): string => {
  let s = bannerCache.get(width)
  if (!s) {
    s = bannerSvg(width) as string
    bannerCache.set(width, s)
  }
  return s
}
const stageCache = new Map<string, string>()
const stage = (list: Musician[], key: string): string => {
  const sig = key + '|' + list.map(m => `${m.id}:${m.role}:${m.done ? 1 : 0}:${m.label}`).join(',')
  let s = stageCache.get(sig)
  if (!s) {
    s = stageSvg(list, key) as string
    if (stageCache.size > 200) stageCache.clear()
    stageCache.set(sig, s)
  }
  return s
}

const ULTRA = /\bultracode\b/i
const KEEP = 80 // musicians remembered across the session (oldest dropped)
const ROLE_COUNT: number = ROLES.length
const lastPlanStep = atom({ plugin: 'ultracode-band', key: 'lastPlanStep' } as const, -1)

export const register: Register = on => {
  // 0. 你一发消息 Clawd 就醒来当主唱；消息里有 ultracode 就点亮横幅
  on('prompt.submit', async ($, e, next) => {
    if (!e.command && !e.isMeta) {
      const list = await read($, musicians)
      const stillPlaying = list.some(m => !m.done)
      await update($, active, () => ULTRA.test(e.text) || stillPlaying)
      await update($, lastPlanStep, () => -1)
      if (!stillPlaying) await setRole($, 'vocalist')
    }
    return next(e)
  }).catch(($, e, next) => next(e)) // 装饰而已：绝不挡住消息

  // 1. Workflow 启动时，标记有多子智能体模式
  on('tool.call', { tool: 'Workflow' }, async ($, e, next) => {
    if (e.agentId === undefined) await update($, active, () => true)
    return next(e)
  }).catch(($, e, next) => next(e))

  // 2. Track main session role and subagent operations on tool calls
  on('tool.call', async ($, e, next) => {
    const aid = e.agentId

    // Track subagent's current operation
    if (aid) {
      const ev = e as any
      const tool = ev.tool
      const file = (ev.file_path || ev.notebook_path || '').split('/').pop() || '文件'
      const op = tool === 'Write' || tool === 'Edit' || tool === 'MultiEdit'
        ? `正在编辑 ${file}`
        : tool === 'Bash'
        ? `正在运行 ${(ev.command || '').slice(0, 30)}`
        : tool === 'Read'
        ? `正在读取 ${file}`
        : undefined
      if (op) {
        await update($, musicians, (list = []) =>
          list.map(m => (m.id === aid ? { ...m, currentOp: op } : m)),
        )
      }
    }

    // 主会话（没有子智能体在演奏时）按工具换乐手
    if (aid === undefined) {
      const list = await read($, musicians)
      if (list.filter(m => !m.done).length === 0) await setRole($, inferRole(e))
      // 构建进行中：浮窗显示「敲代码」，结束后由下一个工具或 turn.complete 清掉。
      await setBuilding($, (e as any).tool === 'Bash' && isBuildCommand((e as any).command || ''))
    }

    return next(e)
  }).catch(($, e, next) => next(e))

  // 3. Every subagent (Agent tool or a workflow's agent()) joins the band.
  on('agent.spawn', async ($, e, next) => {
    const result = await next(e)
    if (result.deny !== undefined || !result.agentId) return result
    const agentId = result.agentId
    const group = e.tool_use_id || (e.workflow ? e.workflow.runId : 'solo')
    const label = (e.description || e.name || '').trim()
    await update($, musicians, (list = []) => {
      if (list.some(m => m.id === agentId)) return list
      // A workflow's agents get roles in order (keys, drums, tuner, ...);
      // separate Agent calls rotate through the roles across the session.
      const role = e.workflow
        ? (Math.max(1, e.workflow.agentIndex) - 1) % ROLE_COUNT
        : list.length % ROLE_COUNT
      const added: Musician = { id: agentId, group, role, label, done: false }
      return [...list, added].slice(-KEEP)
    })
    // 有子智能体在演奏：主会话当指挥
    await setRole($, 'conductor')
    return result
  }).catch(($, e, next) => next(e)) // never refuse a subagent because of the band

  // 4. A subagent's turn ending puts its instrument down; the main turn ending
  //    turns the banner off unless a background workflow is still playing.
  on('turn.complete', async ($, e, next) => {
    const agentId = e.agentId
    if (agentId !== undefined) {
      await update($, musicians, (list = []) =>
        list.some(m => m.id === agentId && !m.done)
          ? list.map(m => (m.id === agentId ? { ...m, done: true, currentOp: undefined } : m))
          : list,
      )
    }
    // 主会话一轮结束，或最后一个子智能体收工 → 回到睡觉
    const list = await read($, musicians)
    const isMainTurn = agentId === undefined
    if (isMainTurn) await setBuilding($, false)
    if (list.filter(m => !m.done).length === 0 && (isMainTurn || (await read($, conductorRole)) === 'conductor')) {
      await setRole($, 'idle')
    }
    return next(e)
  })

  // 5. The banner above the prompt: 只在 ultracode 或有子智能体时显示
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)
    const isOn = await read($, active)
    const list = await read($, musicians)
    const playing = list.filter(m => !m.done).length
    // 只有 ultracode 模式或子智能体演奏时才显示横幅
    if (!isOn && playing === 0) return next(e)
    if (!e.props.isWorking && playing === 0) return next(e)

    if (e.surface === 'terminal') {
      const { Text } = $.ui.resolve(e)
      return (
        <Text color="magenta" bold>
          ♪ Ultracode{playing ? ` · ${playing} 位乐手演奏中` : ''}
        </Text>
      )
    }
    const { Svg } = $.ui.resolve(e)
    const cols = e.props.bodyColumns || 80
    const width = Math.max(320, Math.min(1400, Math.round(cols * 7.5 / 40) * 40))
    return <Svg source={banner(width)} alt="Ultracode" isInteractive />
  })

  // 6. Workflow / Agent rows: the subagents as a Clawd band under the row.
  on('ui.render', { component: 'ToolUse' }, async ($, e, next) => {
    const tool = e.props.tool
    if (tool !== 'Workflow' && tool !== 'Agent') return next(e)
    const row = await next(e)
    if (e.surface === 'terminal') return row
    const id = e.props.tool_use_id
    const list = (await read($, musicians)).filter(m => m.group === id)
    if (list.length === 0) return row
    const { Box, Svg } = $.ui.resolve(e)
    const names = list.map(m => ROLES[m.role % ROLE_COUNT].zh).join('、')
    return (
      <Box flexDirection="column" gap={1}>
        {row}
        <Svg source={stage(list, id)} alt={`Clawd 乐队：${names}`} isInteractive />
      </Box>
    )
  })

  // 7. Pane: 指挥 Clawd 和子智能体详情列表 — 始终可见
  on('ui.render', { component: 'Pane' }, async ($, e, next) => {
    if (e.requestId !== 'ultracode-band') return next(e)
    const { Box, Text } = $.ui.resolve(e)
    const role = await read($, conductorRole)
    const list = await read($, musicians)
    const playing = list.filter(m => !m.done)

    const musician = ROLES.find((r: { name: string }) => r.name === role)
    const roleText = role === 'conductor' ? '指挥' : musician?.zh ?? '待机'
    const Svg = e.surface === 'desktop' ? $.ui.resolve(e).Svg : undefined

    return (
      <Box flexDirection="column" gap={2} padding={2}>
        <Text bold>Clawd 乐团</Text>
        {Svg && musician && <Svg source={roleSvg(musician, 'pane')} alt={roleText} width={80} height={64} isInteractive />}
        <Text color="secondary">{roleText} · {playing.length > 0 ? `${playing.length} 位乐手演奏中` : role !== 'idle' ? '独奏中' : '休息中'}</Text>
        {list.length > 0 && (
          <Box flexDirection="column" gap={1} marginTop={2}>
            <Text bold>乐手列表</Text>
            {list.map(m => (
              <Box key={m.id} flexDirection="column" gap={0} padding={1}>
                <Text>{ROLES[m.role % ROLE_COUNT].zh} {m.done ? '✓' : '♪'}</Text>
                <Text color="secondary">{m.label}</Text>
                {m.currentOp && <Text color="tertiary">{m.currentOp}</Text>}
              </Box>
            ))}
          </Box>
        )}
      </Box>
    )
  })

  // 8. 任务步骤完成提示：在 update_plan 工具行下方显示
  on('ui.render', { component: 'ToolUse' }, async ($, e, next) => {
    if (e.props.tool !== 'mcp__ccd_turn__update_plan') return next(e)
    const row = await next(e)
    const output = e.props.output
    if (output && typeof output === 'object' && 'items' in output) {
      const items = (output as any).items as any[]
      const completedCount = items.filter((item: any) => item.status === 'completed').length
      const last = await read($, lastPlanStep)
      if (completedCount > (last || 0) && completedCount > 0) {
        await update($, lastPlanStep, () => completedCount)
        const justDone = items.filter((item: any) => item.status === 'completed')[completedCount - 1]
        if (justDone && e.surface === 'desktop') {
          const { Box, Text } = $.ui.resolve(e)
          return (
            <Box flexDirection="column" gap={1}>
              {row}
              <Box padding={1}>
                <Text color="success">✓ 已完成：{justDone.content}（进度 {completedCount}/{items.length}）</Text>
              </Box>
            </Box>
          )
        }
      }
    }
    return row
  }).catch(($, e, next) => next(e))
}
