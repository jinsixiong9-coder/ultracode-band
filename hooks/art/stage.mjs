// The Workflow row's stage: one cell per subagent, a label under each.
// Finished musicians stop playing, dim, and get a small check mark.
import { ROLES, CELL_W, CELL_H } from './roles/index.mjs'
import { uidOf } from './pixel.mjs'

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const LABEL_H = 16
const MAX_PER_ROW = 8

/**
 * @param {{id:string, role:number, label:string, done:boolean}[]} musicians
 * @param {string} key  unique-ish key for this stage (tool_use_id)
 */
export function stageSvg(musicians, key) {
  const n = Math.max(1, musicians.length)
  const cols = Math.min(n, MAX_PER_ROW)
  const rows = Math.ceil(n / MAX_PER_ROW)
  const W = cols * CELL_W + 16
  const H = rows * (CELL_H + LABEL_H) + 12
  const k = uidOf(key)
  let css = `.${k}-done *{animation-play-state:paused!important}`
  let body = `<defs><linearGradient id="${k}-bg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#241848"/><stop offset="1" stop-color="#33226a"/></linearGradient>
<filter id="${k}-dim"><feColorMatrix type="saturate" values="0.15"/><feComponentTransfer><feFuncA type="linear" slope="0.55"/></feComponentTransfer></filter></defs>`
  body += `<rect x="0" y="0" width="${W}" height="${H}" rx="10" fill="url(#${k}-bg)"/>`
  musicians.forEach((m, i) => {
    const role = ROLES[m.role % ROLES.length]
    const uid = `${k}m${i}`
    const art = role.art(uid)
    css += art.css
    const x = 8 + (i % MAX_PER_ROW) * CELL_W
    const y = 6 + Math.floor(i / MAX_PER_ROW) * (CELL_H + LABEL_H)
    const label = (m.label || role.zh).slice(0, 12)
    body += `<g transform="translate(${x} ${y})"${m.done ? ` class="${k}-done" filter="url(#${k}-dim)"` : ''}>${art.body}</g>`
    body += `<text x="${x + CELL_W / 2}" y="${y + CELL_H + 11}" text-anchor="middle" font-family="-apple-system,system-ui,sans-serif" font-size="9" fill="${m.done ? '#8a84a8' : '#d9d4f5'}">${esc(role.zh)}${m.done ? ' ✓' : ''} · ${esc(label)}</text>`
  })
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" shape-rendering="crispEdges"><style>${css}</style>${body}</svg>`
}
