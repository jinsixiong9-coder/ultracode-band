import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Musician, ConductorRole } from '../types'
// @ts-ignore plain-JS art modules
import { ROLES } from './art/roles/index.mjs'

// 插件只负责一件事：把 Claude Code 正在做什么写进状态文件，供桌面挂件读取。
// 不在输入框、工具行或侧边面板里画任何东西。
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

const KEEP = 80 // musicians remembered across the session (oldest dropped)
const ROLE_COUNT: number = ROLES.length

export const register: Register = on => {
  // 0. 你一发消息 Clawd 就醒来当主唱（还有子智能体在跑时保持指挥）。
  on('prompt.submit', async ($, e, next) => {
    if (!e.command && !e.isMeta) {
      const list = await read($, musicians)
      const stillPlaying = list.some(m => !m.done)
      if (!stillPlaying) await setRole($, 'vocalist')
    }
    return next(e)
  }).catch(($, e, next) => next(e)) // 装饰而已：绝不挡住消息

  // 1. Track main session role and subagent operations on tool calls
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

  // 2. Every subagent (Agent tool or a workflow's agent()) joins the band.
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

  // 3. A subagent's turn ending puts its instrument down; the main turn returns to idle.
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
}
