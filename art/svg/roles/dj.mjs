// DJ: Clawd behind a deck with two turntables, lavender headphones on, one
// nub holding a cup to its ear. The left record spins (90 degree steps so the
// pixels stay on the grid), the right nub scratches the right record back and
// forth, an LED meter in the mixer jumps on every beat, and Clawd nods on the
// beat with happy eyes on the accent. Loops: 0.5s / 1s / 2s, stepped.
import { sprite } from '../pixel.mjs'
import { BODY, EYES_OPEN, EYES_CLOSED } from '../clawd.mjs'

const PX = 3
const CX = 19 // Clawd x: body spans x 19..61
const CY = 11 // Clawd y: torso y 11..29, legs hidden behind the deck

const kf = (name, frames) =>
  `@keyframes ${name}{${Object.entries(frames).map(([p, v]) => `${p}%{${v}}`).join('')}}`

// headphones (rows -2..2 relative to Clawd, drawn at CY - 6) + left nub raised
// to hold the left cup against the "ear"
const PHONES = [
  '...LLLLLLLL...',
  '..L........L..',
  'DgL.........Lg',
  'DgL.........Lg',
  'D.............',
]
// right nub stretched down to the record (part of the nodding torso)
const ARM = [
  '..............',
  '..............',
  '..............',
  '.............OO',
  '.............OO',
  '.............OO',
  '.............OO',
]
// the hand on the record (does not nod, slides with the scratch)
const HAND = ['DO', 'OO']

// 7x7 record, marker groove + label so a 90 degree step reads as spin
const RECORD = [
  '..KKK..',
  '.KGWGK.',
  'KGGNGGK',
  'KGGRGGK',
  'KGGGGGK',
  '.KGGGK.',
  '..KKK..',
]
// deck: top surface y 29..53, front face y 53..61
const DECK_TOP = (w) => [
  'N'.repeat(w),
  ...Array(7).fill('g'.repeat(w)),
]
const TONEARM = ['S.', 'S.', '.S', '.S', 'SS'] // px 2

// LED meter column (px 1 units: 3 wide, 6 segments of 2 + 1 gap)
const SEG = ['R', 'Y', 'Y', 'E', 'E', 'E']
const meterCol = (x, y) =>
  SEG.map((k, i) => sprite(['eee'.replace(/e/g, k), 'eee'.replace(/e/g, k)], { E: '#7BD88F' }, 1, x, y + i * 3)).join('')

// hidden-segment counts per half-beat (8 half-beats = 2s); low on the beat
const METER = [
  [0, 3, 1, 4, 0, 3, 2, 4],
  [1, 4, 0, 3, 1, 5, 0, 3],
  [0, 2, 1, 4, 0, 3, 1, 5],
  [2, 4, 0, 3, 1, 4, 0, 2],
]

export default {
  name: 'dj',
  zh: 'DJ',
  art(uid) {
    const c = (n) => `${uid}-${n}`
    const step = 'steps(1,end) infinite'
    const css = [
      `.${c('nod')}{animation:${c('nod')} .5s ${step}}`,
      kf(c('nod'), { 0: 'transform:translate(0,3px)', 50: 'transform:translate(0,0)' }),
      `.${c('eo')}{animation:${c('eo')} 2s ${step}}`,
      kf(c('eo'), { 0: 'opacity:0', 25: 'opacity:1' }),
      `.${c('ec')}{animation:${c('ec')} 2s ${step}}`,
      kf(c('ec'), { 0: 'opacity:1', 25: 'opacity:0' }),
      `.${c('spin')}{transform-box:fill-box;transform-origin:50% 50%;animation:${c('spin')} .5s steps(4,end) infinite}`,
      kf(c('spin'), { 0: 'transform:rotate(0deg)', 100: 'transform:rotate(360deg)' }),
      `.${c('scr')}{transform-box:fill-box;transform-origin:50% 50%;animation:${c('scr')} 1s ${step}}`,
      kf(c('scr'), {
        0: 'transform:rotate(90deg)',
        25: 'transform:rotate(0deg)',
        50: 'transform:rotate(-90deg)',
        75: 'transform:rotate(0deg)',
      }),
      `.${c('hand')}{animation:${c('hand')} 1s ${step}}`,
      kf(c('hand'), {
        0: 'transform:translate(3px,0)',
        25: 'transform:translate(0,0)',
        50: 'transform:translate(-3px,0)',
        75: 'transform:translate(0,0)',
      }),
      ...METER.map((pat, i) =>
        `.${c('m' + i)}{transform-box:fill-box;transform-origin:50% 0;animation:${c('m' + i)} 2s ${step}}` +
        kf(c('m' + i), Object.fromEntries(pat.map((n, j) => [j * 12.5, `transform:scaleY(${n / 6})`])))),
      `.${c('nt')}{animation:${c('nt')} 2s ${step}}`,
      kf(c('nt'), {
        0: 'transform:translate(0,0);opacity:1',
        25: 'transform:translate(-2px,-4px);opacity:1',
        50: 'transform:translate(-2px,-8px);opacity:1',
        75: 'transform:translate(-4px,-12px);opacity:.5',
      }),
    ].join('')

    const deck = [
      sprite(DECK_TOP(24), {}, PX, 4, 29),
      // front face with a lavender trim and a couple of indicator lights
      `<rect x="4" y="53" width="72" height="8" fill="#2B2A33"/>`,
      `<rect x="4" y="53" width="72" height="2" fill="#8E87DC"/>`,
      `<rect x="10" y="57" width="3" height="2" fill="#5B8DEF"/>`,
      `<rect x="67" y="57" width="3" height="2" fill="#C9473F"/>`,
      // mixer well behind the meter
      `<rect x="31" y="32" width="19" height="20" fill="#2B2A33"/>`,
    ].join('')

    const meters = [0, 1, 2, 3].map((i) => {
      const x = 33 + i * 4
      return meterCol(x, 33) + `<rect class="${c('m' + i)}" x="${x}" y="33" width="3" height="18" fill="#2B2A33"/>`
    }).join('')

    const body = [
      // Clawd (behind the deck), nodding
      `<g class="${c('nod')}">`,
      sprite(BODY.slice(0, 6), {}, PX, CX, CY),
      sprite(ARM, {}, PX, CX, CY),
      sprite(PHONES, {}, PX, CX, CY - 6),
      `<g class="${c('eo')}">${sprite(EYES_OPEN, {}, PX, CX, CY)}</g>`,
      `<g class="${c('ec')}">${sprite(EYES_CLOSED, {}, PX, CX, CY)}</g>`,
      `</g>`,
      deck,
      `<g class="${c('spin')}">${sprite(RECORD, {}, PX, 7, 31)}</g>`,
      sprite(TONEARM, {}, 2, 26, 31),
      `<g class="${c('scr')}">${sprite(RECORD, {}, PX, 52, 31)}</g>`,
      meters,
      // the scratch hand rides on top of the right record; the arm reaches it
      `<g class="${c('nod')}">${sprite(ARM.slice(3), {}, PX, CX, CY + 9)}</g>`,
      `<g class="${c('hand')}">${sprite(HAND, {}, PX, 58, 32)}</g>`,
      `<g class="${c('nt')}">${sprite(['.YY.', '.Y.Y', '.Y..', 'YY..', 'YY..'], {}, 2, 70, 14)}</g>`,
    ].join('')
    return { css, body }
  },
}
