// 乐队美术管线的测试：左侧预览页里的 9 位乐手，必须和乐队实际渲染用的是同一批画。
// 覆盖：角色模块齐全、每个角色能出独立 SVG、舞台图带角色名和完成标记、
// 桌面浮窗的 render-role.mjs 对 conductor / 未知角色的映射，以及 register.tsx 的接线。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { ROLES, roleSvg } from '../hooks/art/roles/index.mjs'
import { stageSvg } from '../hooks/art/stage.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')
const renderer = join(root, 'desktop-widget/render-role.mjs')

const render = (role) =>
  execFileSync(process.execPath, [renderer, role], { encoding: 'utf8' })

const ROLES_EXPECTED = [
  ['keyboardist', '键盘手'],
  ['drummer', '鼓手'],
  ['tuner', '调音师'],
  ['bassist', '贝斯手'],
  ['vocalist', '主唱'],
  ['dj', 'DJ'],
  ['violinist', '小提琴手'],
  ['trumpeter', '小号手'],
  ['guitarist', '吉他手'],
]

test('all nine band roles exist, in the documented order', () => {
  assert.deepEqual(ROLES.map((r) => [r.name, r.zh]), ROLES_EXPECTED)
})

test('every role renders its own 80x64 SVG with the shared prefix trick', () => {
  const seen = new Set()
  for (const role of ROLES) {
    const svg = roleSvg(role, 'uid')
    assert.match(svg, /^<svg [^>]*width="80" height="64"[^>]*viewBox="0 0 80 64"/)
    assert.ok(svg.length > 400, `${role.name} 的画不该是空的`)
    assert.ok(svg.includes('uid-'), `${role.name} 的类名/关键帧要带 uid 前缀`)
    assert.ok(!seen.has(svg), `${role.name} 不能和别的角色画重复`)
    seen.add(svg)
  }
})

test('the stage puts one labeled cell per subagent and dims finished ones', () => {
  const players = [
    { id: 'a1', role: 0, label: '重构登录', done: false },
    { id: 'a2', role: 1, label: '补测试', done: true },
  ]
  const svg = stageSvg(players, 'stg')
  assert.match(svg, /<svg [^>]*width="176"/) // 2 格 * 80 + 16
  assert.ok(svg.includes('键盘手'))
  assert.ok(svg.includes('鼓手'))
  assert.ok(svg.includes('重构登录'))
  assert.ok(svg.includes('鼓手 ✓'), '完成的乐手要带勾')
  assert.ok(svg.includes('stg-done'), '完成的乐手要变灰')
  assert.ok(!svg.includes('主唱'), '没上场的角色不该出现')
})

test('the desktop widget renders the same musician art by role name', () => {
  const keys = render('keyboardist')
  assert.match(keys, /^<svg /)
  assert.ok(keys.includes('w-'), '浮窗渲染也走 uid 前缀')

  // 有子智能体时主会话当指挥：用主唱的画
  const conductor = render('conductor')
  const vocalist = render('vocalist')
  assert.equal(conductor, vocalist)

  // 未知角色退回睡觉的 Clawd，而不是随便借一个乐手
  const unknown = render('someone-else')
  assert.match(unknown, /^<svg /)
  assert.notEqual(unknown, keys)
})

test('register.tsx wires the band art into rows and the pane, not the 13 sprites', () => {
  const src = readFileSync(join(root, 'hooks/register.tsx'), 'utf8')
  assert.match(src, /import \{ ROLES, roleSvg \} from '\.\/art\/roles\/index\.mjs'/)
  assert.match(src, /import \{ stageSvg \} from '\.\/art\/stage\.mjs'/)
  // 工具行：Workflow / Agent 下的乐队
  assert.ok(src.includes("tool !== 'Workflow' && tool !== 'Agent'"))
  assert.ok(src.includes('stage(list, id)'))
  // 面板：当前乐手 + 乐手列表
  assert.ok(src.includes("e.requestId !== 'ultracode-band'"))
  assert.ok(src.includes('roleSvg(musician'))
  // 子智能体按顺序分角色
  assert.match(src, /\(\s*Math\.max\(1, e\.workflow\.agentIndex\) - 1\) % ROLE_COUNT/)
  // 乐队不该借用常态动画
  assert.ok(!src.includes('clawd-'), 'register.tsx 不该引用常态 Clawd 雪碧图')
})
