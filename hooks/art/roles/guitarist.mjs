// Guitarist: the Ultracode Clawd, strumming a dark guitar with a lavender
// pickguard. The drawing is shared with the Ultracode banner (banner.mjs
// imports guitarClawd), so the band's guitarist is the banner's Clawd.
import { sprite } from '../pixel.mjs'
import { BODY, EYES_OPEN, EYES_CLOSED } from '../clawd.mjs'

// Every sprite below lives on one 24 x 10 grid. The Clawd body (14 x 8) sits
// at row 2; the guitar's headstock pokes above it at the top right.
const BODY_ROW = 2
export const GRID_W = 24
export const GRID_H = 10

// Guitar in front of the body, neck going up-right. G body, g highlight,
// L pickguard, K outline / neck / pegs, S fret dots, O the front leg.
const GUITAR = [
  '...................K.K..',
  '..................LLLL..',
  '.................KK.....',
  '................KS......',
  '...............KK.......',
  '..........GGG.SK........',
  '........GgGGGKK.........',
  '.......GLLLLKK..........',
  '......GLLLLGGO..........',
  '......GGGGG..O..........',
]
// Strumming hand over the strings: down on the beat, up on the off-beat.
const ARM_UP = [
  '',
  '',
  '',
  '',
  '',
  '................O',
  '...............OO',
  '',
  '',
  '',
]
const ARM_DOWN = [
  '',
  '',
  '',
  '',
  '',
  '',
  '',
  '..............OO',
  '..............O',
  '',
]
// Zig-zag sparks by the strings on the accent beat.
const SPARKS = [
  '',
  '',
  '',
  '',
  '',
  '',
  '.................YY',
  '..................YY',
  '.................YY',
  '..................YY',
]
// Eighth notes (yellow) and the drifting grey note.
const NOTE_A = ['.YY', '.Y.', 'YY.']
const NOTE_B = ['YY.', '.Y.', '.YY']
const NOTE_C = ['.YYYY', '.Y..Y', 'YY.YY']
const NOTE_GREY = ['.N.', '.NN', '.N.', 'NN.']

const shift = (rows, dy) => [...Array(dy).fill(''), ...rows]

/**
 * The guitar Clawd as { css, body }.
 * @param {object} o
 * @param {string} o.p        class / keyframe prefix (no trailing dash)
 * @param {number} o.px       size of one sprite pixel
 * @param {number} o.ox       x of the 22 x 10 grid
 * @param {number} o.oy       y of the 22 x 10 grid
 * @param {number} [o.start]  delay (s, multiple of 0.5) before the loops run
 * @param {boolean} [o.intro] banner intro: Clawd pops in at 0.4s, guitar at 0.9s
 */
export function guitarClawd({ p, px, ox, oy, start = 0, intro = false }) {
  const at = (rows, x = ox, y = oy) => sprite(rows, {}, px, x, y)
  const d = `${start}s`
  const ft = 'transform-box:fill-box;transform-origin:50% 100%;'
  let css = ''
  // 4-beat loop (2s). Beat 1 = accent (eyes shut, big sparks), beat 3 = medium.
  css += `.${p}-bob{animation:${p}-bob .5s steps(1,end) ${d} infinite}`
  css += `@keyframes ${p}-bob{0%{transform:translateY(${px}px)}50%{transform:translateY(0)}}`
  css += `.${p}-eo{animation:${p}-eo 2s steps(1,end) ${d} infinite}`
  css += `@keyframes ${p}-eo{0%{opacity:0}25%{opacity:1}50%{opacity:0}62.5%{opacity:1}}`
  css += `.${p}-ec{opacity:0;animation:${p}-ec 2s steps(1,end) ${d} infinite}`
  css += `@keyframes ${p}-ec{0%{opacity:1}25%{opacity:0}50%{opacity:1}62.5%{opacity:0}}`
  css += `.${p}-ad{animation:${p}-ad .5s steps(1,end) ${d} infinite}`
  css += `@keyframes ${p}-ad{0%{opacity:1}50%{opacity:0}}`
  css += `.${p}-au{opacity:0;animation:${p}-au .5s steps(1,end) ${d} infinite}`
  css += `@keyframes ${p}-au{0%{opacity:0}50%{opacity:1}}`
  css += `.${p}-sp{opacity:0;animation:${p}-sp 2s steps(1,end) ${d} infinite}`
  css += `@keyframes ${p}-sp{0%{opacity:1;transform:translateX(0)}6.25%{transform:translateX(${px}px)}12.5%{opacity:0}50%{opacity:.75;transform:translateX(0)}56.25%{opacity:0}}`
  // Notes rise one pixel per eighth and fade out over a 2s loop.
  const rise = (n) => `@keyframes ${p}-${n}{0%{opacity:0;transform:translateY(${px}px)}6.25%{opacity:1;transform:translateY(0)}25%{transform:translateY(-${px}px)}43.75%{transform:translateY(-${2 * px}px)}62.5%{opacity:.75;transform:translateY(-${3 * px}px)}75%{opacity:.4;transform:translateY(-${4 * px}px)}87.5%{opacity:0}}`
  css += rise('n')
  css += `.${p}-n1,.${p}-n2,.${p}-n3{opacity:0}`
  css += `.${p}-n1{animation:${p}-n 2s steps(1,end) ${d} infinite}`
  css += `.${p}-n2{animation:${p}-n 2s steps(1,end) ${start + 0.5}s infinite}`
  css += `.${p}-n3{animation:${p}-n 2s steps(1,end) ${start + 1}s infinite}`
  css += `.${p}-ng{opacity:0;animation:${p}-ng 2s steps(1,end) ${d} infinite}`
  css += `@keyframes ${p}-ng{0%{opacity:0}12.5%{opacity:.9;transform:translateY(0)}37.5%{transform:translateY(-${px}px)}62.5%{transform:translateY(0)}87.5%{opacity:0}}`
  if (intro) {
    css += `.${p}-pop{${ft}animation:${p}-pop .5s steps(1,end) .4s both}`
    css += `@keyframes ${p}-pop{0%{opacity:0;transform:scale(.2)}10%{opacity:1;transform:scale(.6)}30%{transform:scale(1.2,.85)}55%{transform:scale(.92,1.08)}80%{transform:scale(1)}}`
    css += `.${p}-gtr{transform-box:fill-box;transform-origin:30% 80%;animation:${p}-gtr .5s steps(1,end) .9s both}`
    css += `@keyframes ${p}-gtr{0%{opacity:0;transform:translate(${2 * px}px,${2 * px}px) rotate(-35deg)}20%{opacity:1;transform:translate(${px}px,${px}px) rotate(-25deg)}50%{transform:rotate(-8deg)}80%{transform:none}}`
  }

  const body =
    `<g class="${p}-bob">` +
    `<g class="${p}-pop">${at(BODY, ox, oy + BODY_ROW * px)}` +
    `<g class="${p}-eo">${at(EYES_OPEN, ox, oy + BODY_ROW * px)}</g>` +
    `<g class="${p}-ec">${at(EYES_CLOSED, ox, oy + BODY_ROW * px)}</g></g>` +
    `<g class="${p}-gtr">${at(GUITAR)}` +
    `<g class="${p}-ad">${at(ARM_DOWN)}</g><g class="${p}-au">${at(ARM_UP)}</g></g>` +
    `<g class="${p}-sp">${at(SPARKS)}</g>` +
    `</g>` +
    `<g class="${p}-n1">${at(NOTE_A, ox + 6 * px, oy - 2 * px)}</g>` +
    `<g class="${p}-n2">${at(NOTE_C, ox + 10 * px, oy - 3 * px)}</g>` +
    `<g class="${p}-n3">${at(NOTE_B, ox + 14 * px, oy - 2 * px)}</g>` +
    `<g class="${p}-ng">${at(NOTE_GREY, ox + 21 * px, oy + 3 * px)}</g>`
  return { css, body }
}

export default {
  name: 'guitarist',
  zh: '吉他手',
  art(uid) {
    // 22 x 10 grid at 3px = 66 x 30; feet on y = 58, notes rise above the head.
    return guitarClawd({ p: uid, px: 3, ox: 4, oy: 26 })
  },
}
