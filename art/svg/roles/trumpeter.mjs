// Trumpeter: Clawd blowing a gold trumpet that points right. On every beat
// Clawd squashes down a pixel and puffs out 1px wider with eyes squeezed shut,
// while yellow sound arcs burst out of the bell. Fingers press the three
// valves in a 4-beat pattern (1, 2, 3, all). Notes float up from the bell.
import { sprite } from '../pixel.mjs'
import { BODY, EYES_OPEN, EYES_CLOSED } from '../clawd.mjs'

const PX = 3
// scene grid: column c -> x = 1 + 3c, row r -> y = -2 + 3r
const X0 = 1
const Y0 = -2
const TPAL = { Z: '#FFE7A8' }
const at = (rows, col, row) => sprite(rows, TPAL, PX, X0 + col * PX, Y0 + row * PX)

const CX = 0 // Clawd column (body block cols 2..12, right nub col 13)
const CY = 12 // Clawd row (body top y = 34, feet bottom y = 58)

// trumpet, drawn from (col 12, row 13): mouthpiece against Clawd's face,
// three valve casings, lead pipe, lower loop and a flared bell at the right.
const TRUMPET = [
  '...y.y.y.Y',
  '...Y.Y.YZY',
  'SZZZZZZZZY',
  '...Y.Y.YyY',
  '..yYYYYy.Y',
]
// valve cap + finger, drawn from (col c, row 11); pressing moves it 1px down
const VALVE = ['O', 'S']
// grip under the pipe
const GRIP = ['OO']
// puffed cheeks: one extra column each side of the body block
const PUFF_L = ['D', 'D', 'D', '.', '.', 'D']
const PUFF_R = ['O', 'O', 'O', '.', '.', 'O']
// sound arcs bursting out of the bell (")" shapes, growing)
const ARC1 = ['Y', 'Y', 'Y']
const ARC2 = ['Y.', '.Y', '.Y', '.Y', 'Y.']
const ARC3 = ['y.', '.Y', '.Y', '.Y', '.Y', '.Y', 'y.']
const NOTE = ['.YY', '.Y.', 'YY.']
const NOTE_G = ['.N', '.N', 'NN']

export default {
  name: 'trumpeter',
  zh: '小号手',
  art(uid) {
    const u = uid
    const on = (n, from, to) =>
      `@keyframes ${u}-${n}{0%{opacity:0}${from}%{opacity:1}${to}%{opacity:0}}`
    const press = (n, beats) =>
      `@keyframes ${u}-${n}{0%{transform:translate(0,0)}${beats
        .map((b) => `${b * 25}%{transform:translate(0,3px)}${b * 25 + 12.5}%{transform:translate(0,0)}`)
        .join('')}}`
    const css = `
.${u}-bob{animation:${u}-bob .5s steps(1,end) infinite}
@keyframes ${u}-bob{0%{transform:translate(0,3px)}50%{transform:translate(0,0)}}
.${u}-blow{animation:${u}-blow .5s steps(1,end) infinite}
@keyframes ${u}-blow{0%{opacity:1}50%{opacity:0}}
.${u}-rest{animation:${u}-rest .5s steps(1,end) infinite}
@keyframes ${u}-rest{0%{opacity:0}50%{opacity:1}}
.${u}-a1{animation:${u}-a1 .5s steps(1,end) infinite}
.${u}-a2{animation:${u}-a2 .5s steps(1,end) infinite}
.${u}-a3{animation:${u}-a3 .5s steps(1,end) infinite}
@keyframes ${u}-a1{0%{opacity:1}25%{opacity:0}}
${on('a2', 25, 50)}
${on('a3', 50, 75)}
.${u}-v1{animation:${u}-v1 2s steps(1,end) infinite}
.${u}-v2{animation:${u}-v2 2s steps(1,end) infinite}
.${u}-v3{animation:${u}-v3 2s steps(1,end) infinite}
${press('v1', [0, 3])}
${press('v2', [1, 3])}
${press('v3', [2, 3])}
.${u}-n1{animation:${u}-n1 2s steps(1,end) infinite}
.${u}-n2{animation:${u}-n2 2s steps(1,end) infinite}
@keyframes ${u}-n1{0%{transform:translate(0,0);opacity:1}25%{transform:translate(3px,-3px)}50%{transform:translate(3px,-6px)}75%{transform:translate(6px,-9px);opacity:.6}100%{opacity:0}}
@keyframes ${u}-n2{0%{opacity:0}50%{transform:translate(0,0);opacity:1}75%{transform:translate(-3px,-3px)}87.5%{transform:translate(-3px,-6px);opacity:.6}100%{opacity:0}}
`
    const legs = at(BODY.slice(6), CX, CY + 6)
    const bodyTop = at(BODY.slice(0, 6), CX, CY)
    const puff = `<g class="${u}-blow">${at(PUFF_L, CX + 1, CY)}${at(PUFF_R, CX + 13, CY)}</g>`
    const eyes =
      `<g class="${u}-rest">${at(EYES_OPEN, CX, CY)}</g>` +
      `<g class="${u}-blow">${at(EYES_CLOSED, CX, CY)}</g>`
    const valves = [15, 17, 19].map((c, i) => `<g class="${u}-v${i + 1}">${at(VALVE, c, 11)}</g>`).join('')
    const arcs =
      `<g class="${u}-a1">${at(ARC1, 23, 14)}</g>` +
      `<g class="${u}-a2">${at(ARC2, 23, 13)}</g>` +
      `<g class="${u}-a3">${at(ARC3, 24, 12)}</g>`
    const notes =
      `<g class="${u}-n1">${at(NOTE, 17, 6)}</g>` +
      `<g class="${u}-n2">${at(NOTE_G, 23, 8)}</g>`
    const body =
      legs +
      `<g class="${u}-bob">${bodyTop}${puff}${eyes}${valves}${at(TRUMPET, 12, 13)}${at(GRIP, 13, 16)}${arcs}</g>` +
      notes
    return { css, body }
  },
}
