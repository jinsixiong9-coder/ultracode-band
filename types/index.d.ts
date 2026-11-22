export type Musician = {
  /** agentId of the subagent (or a synthetic id until known) */
  id: string
  /** tool_use_id of the Workflow / Agent call that started it */
  group: string
  /** index into ROLES */
  role: number
  /** short label (the agent's description) */
  label: string
  done: boolean
  /** 当前正在做的操作，比如 "正在编辑 foo.ts" */
  currentOp?: string
}

/**
 * 桌面浮窗显示的角色。idle = 睡觉；其余是主会话正在做的事对应的乐手，
 * 名字和 hooks/art/roles/ 里各角色模块的 name 一致（conductor 除外，它是有子智能体时的指挥）。
 */
export type ConductorRole =
  | 'idle'
  | 'conductor'
  | 'keyboardist'
  | 'drummer'
  | 'tuner'
  | 'bassist'
  | 'vocalist'
  | 'dj'
  | 'violinist'
  | 'trumpeter'
  | 'guitarist'

declare module 'claude-code' {
  interface PluginState {
    'ultracode-band': {
      active: boolean
      musicians: Musician[]
      conductorRole: ConductorRole
      needsInput: boolean
      blockedTask: string | null
      building: boolean
      lastPlanStep: number
    }
  }
}
