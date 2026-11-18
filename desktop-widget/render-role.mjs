#!/usr/bin/env node
// 给桌面浮窗用：按角色名渲染一个完整 <svg>，只往 stdout 写 SVG 本身（不带日志行）。
//   node render-role.mjs keyboardist
// idle / 未知角色 → 睡觉的 Clawd；conductor → 指挥（第一个乐手的画面带指挥棒位）。
import sleeper from '../hooks/art/roles/sleeper.mjs'
import { ROLES, roleSvg } from '../hooks/art/roles/index.mjs'

const name = process.argv[2] || 'idle'
const byName = (n) => ROLES.findIndex((r) => r.name === n)

let svg
const i = byName(name)
if (i >= 0) {
  svg = roleSvg(i, 'w')
} else if (name === 'conductor') {
  // 有子智能体在跑：主会话当指挥。没有单独的指挥画，用主唱（站在前面带队）。
  svg = roleSvg(byName('vocalist'), 'w')
} else {
  const { css, body } = sleeper.art('w')
  svg = `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="64" viewBox="0 0 80 64" shape-rendering="crispEdges"><style>${css}</style>${body}</svg>`
}
process.stdout.write(svg)
