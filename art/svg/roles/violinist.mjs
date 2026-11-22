// Violinist: Clawd with a small brown violin tucked on its right shoulder,
// neck pointing up-right, and a long bow sawing back and forth across the
// strings (reverses on every beat). Eyes closed dreamily, small notes drift up.
import { sprite } from '../pixel.mjs'
import { BODY, EYES_CLOSED } from '../clawd.mjs'

const PX = 3
// scene grid: column c -> x = 1 + 3c, row r -> y = -2 + 3r
const X0 = 1
const Y0 = -2
const VPAL = { v: '#8a4b2c', h: '#b06a3f', e: '#5e2f1a' }
const at = (rows, col, row) => sprite(rows, VPAL, PX, X0 + col * PX, Y0 + row * PX)

const CX = 3 // Clawd column
const CY = 12 // Clawd row (body top y = 34, feet bottom y = 58)

// violin, drawn from (col 13, row 3). Neck goes up-right, lower bout sits
// on Clawd's top-right corner (tucked under the "chin").
const VIOLIN = [
  '........hv.',
  '.......vvK.',
  '......KK...',
  '.....KK....',
  '...vKK.....',
  '..vhKvv....',
  '.vhKvvv....',
  'vvvKvve....',
  'evvvve.....',
  '.eee.......',
]

// the bow: tip at upper-left, frog (dark) at lower-right. Drawn from (col 4, row 5).
const BOW = [
  'WW...............',
  '..WW.............',
  '....WW...........',
  '......WW.........',
  '........WW.......',
  '..........WW.....',
  '............WW...',
  '..............KK.',
]
// bow arm, drawn from (col 13, row 14): runs down-left behind the body to the
// right nub. The hand itself (in front of the bow frog) is drawn separately.
const ARM = [
  '...OOO',
  'OOOO..',
]
const HAND = ['OO']
// small eighth note
const NOTE = ['.YY', '.Y.', 'YY.']

export default {
  name: 'violinist',
  zh: '小提琴手',
  art(uid) {
    const u = uid
    const css = `
.${u}-bob{animation:${u}-bob 1s steps(1,end) infinite}
@keyframes ${u}-bob{0%{transform:translate(0,3px)}50%{transform:translate(0,0)}}
.${u}-bow{animation:${u}-bow 1s steps(1,end) infinite}
@keyframes ${u}-bow{0%{transform:translate(6px,3px)}25%{transform:translate(0,0)}50%{transform:translate(-6px,-3px)}75%{transform:translate(0,0)}}
.${u}-n1{animation:${u}-n1 2s steps(1,end) infinite}
.${u}-n2{animation:${u}-n2 2s steps(1,end) infinite}
@keyframes ${u}-n1{0%{transform:translate(0,0);opacity:1}25%{transform:translate(-3px,-3px)}50%{transform:translate(0,-6px)}75%{transform:translate(-3px,-9px);opacity:.6}100%{opacity:0}}
@keyframes ${u}-n2{0%{opacity:0}50%{transform:translate(0,0);opacity:1}75%{transform:translate(-3px,-3px)}87.5%{transform:translate(-3px,-6px);opacity:.6}100%{opacity:0}}
`
    const legs = at(BODY.slice(6), CX, CY + 6)
    const bodyTop = at(BODY.slice(0, 6), CX, CY)
    const eyes = at(EYES_CLOSED, CX, CY)
    // the arm sits behind the body; bow + hand in front of the violin.
    // Both move together along the bow's 2:1 slope.
    const armBehind = `<g class="${u}-bow">${at(ARM, 13, 14)}</g>`
    const bowFront = `<g class="${u}-bow">${at(BOW, 4, 5)}${at(HAND, 18, 13)}</g>`
    const notes =
      `<g class="${u}-n1">${at(NOTE, 23, 7)}</g>` +
      `<g class="${u}-n2">${at(NOTE, 9, 2)}</g>`
    const body =
      legs +
      `<g class="${u}-bob">${armBehind}${at(['O'], 16, 14)}${bodyTop}${eyes}${at(VIOLIN, 13, 3)}${bowFront}</g>` +
      notes
    return { css, body }
  },
}
