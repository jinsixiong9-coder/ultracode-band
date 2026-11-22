// 调音师 · tuner: Clawd holds up a tuning fork (left) that rings out little
// sound arcs, and a handheld chromatic tuner (right). Head tilted, eyes shut,
// listening; the needle wobbles for three beats, then on beat 4 it settles in
// the centre, the screen turns green, a check mark pops and Clawd looks up.
// Loop 2s = 4 beats, 8 frames of 0.25s.
import { sprite } from '../pixel.mjs'
import { BODY, EYES_OPEN, EYES_CLOSED } from '../clawd.mjs'

const PX = 3, OX = 1, OY = 2
const PAL = { q: '#1A3836', v: '#5BD08E', V: '#3FA96E' }
const at = (rows, c, r) => sprite(rows, PAL, PX, OX + c * PX, OY + r * PX)

// one keyframe stop per frame (steps(1,end) => each value holds for its slot)
const kf = (name, frames) => {
  const n = frames.length
  let s = `@keyframes ${name}{`
  frames.forEach((v, i) => { s += `${+(i * 100 / n).toFixed(3)}%{${v}}` })
  return s + `100%{${frames[n - 1]}}}`
}
const op = (bits) => bits.map((b) => `opacity:${b}`)
const ty = (ys) => ys.map((y) => `transform:translate(0px,${y}px)`)
const tx = (xs) => xs.map((x) => `transform:translate(${x}px,0px)`)

const CX = 4, CY = 11 // Clawd sprite origin (grid cols / rows)

const FORK_L = ['S', 'S', 'S', 'S']          // left tine, rows 4..7
const FORK_R = ['S', 'S', 'S', 'S']          // right tine
const FORK_STEM = [
  'SSS',
  '.S.',
  '.S.',
  '.S.',
  '...',
  '.S.',
]                                             // rows 8..13, col 1..3
const FORK_ARM = [
  '.OO.',
  '..DD',
]                                             // rows 12..13, cols 1..4

const TUNER = [
  '.lllll.',
  'lqqqqqL',
  'lqqqqqL',
  'lqqqqqL',
  'LLLLLLL',
  'LLL.LLL',
  'LgLLLgL',
  '.LLLLL.',
]                                             // cols 18..24, rows 5..12
const TICKS = ['N.W.N']                       // row 6, cols 19..23
const NEEDLE = ['Y', 'Y']                     // rows 7..8, centre col 21
const GREEN = ['vvvvv', 'vvvvv', 'vvvvv']
const TUNER_ARM = [
  '.O.',
  '.OO',
  'OO.',
]                                             // cols 17..19, rows 12..14
const CHECK_CLEAN = [
  '.....v',
  '....vV',
  'v..vV.',
  'VvvV..',
  '.VV...',
]
const ARC1 = ['Y.', '.Y', '.Y', 'Y.']
const ARC2 = ['Y.', '.Y', '.Y', '.Y', '.Y', 'Y.']
const ARC3 = ['Y..', '.Y.', '..Y', '..Y', '..Y', '..Y', '.Y.', 'Y..']

export default {
  name: 'tuner',
  zh: '调音师',
  art(uid) {
    const u = uid
    const A = (cls, kname, dur) => `.${u}-${cls}{animation:${u}-${kname} ${dur}s steps(1,end) infinite}`
    let css = ''
    // body bob: down one sprite pixel on every beat
    css += kf(`${u}-bob`, ty([3, 0, 3, 0, 3, 0, 3, 0])) + A('bob', 'bob', 2)
    // head tilt toward the fork while listening, upright on beat 4
    const tilt = (d) => `transform:rotate(${d}deg)`
    css += kf(`${u}-tilt`, [tilt(-6), tilt(-6), tilt(-6), tilt(-6), tilt(-6), tilt(-6), tilt(0), tilt(0)])
    css += `.${u}-tilt{transform-box:fill-box;transform-origin:50% 100%;animation:${u}-tilt 2s steps(1,end) infinite}`
    // eyes: shut in concentration, open on beat 4
    css += kf(`${u}-shut`, op([1, 1, 1, 1, 1, 1, 0, 0])) + A('shut', 'shut', 2)
    css += kf(`${u}-open`, op([0, 0, 0, 0, 0, 0, 1, 1])) + A('open', 'open', 2)
    // fork tines vibrate apart / together every quarter beat
    css += kf(`${u}-tl`, tx([-1, 0])) + A('tl', 'tl', 0.5)
    css += kf(`${u}-tr`, tx([1, 0])) + A('tr', 'tr', 0.5)
    // sound arcs ripple outward, restarting on every beat
    css += kf(`${u}-a1`, op([1, 1, 0, 0])) + A('a1', 'a1', 0.5)
    css += kf(`${u}-a2`, op([0, 1, 1, 0])) + A('a2', 'a2', 0.5)
    css += kf(`${u}-a3`, op([0, 0, 1, 1])) + A('a3', 'a3', 0.5)
    // needle swings, then settles in the centre on beat 4
    css += kf(`${u}-needle`, tx([-6, 6, -3, 6, -3, 3, 0, 0])) + A('needle', 'needle', 2)
    // screen + LED turn green, check mark pops up on beat 4
    css += kf(`${u}-ok`, op([0, 0, 0, 0, 0, 0, 1, 1])) + A('ok', 'ok', 2)
    css += kf(`${u}-bad`, op([1, 1, 1, 1, 1, 1, 0, 0])) + A('bad', 'bad', 2)
    css += kf(`${u}-check`, ['opacity:0', 'opacity:0', 'opacity:0', 'opacity:0', 'opacity:0', 'opacity:0',
      'opacity:1;transform:translate(0px,0px)', 'opacity:1;transform:translate(0px,-2px)']) + A('check', 'check', 2)

    let body = ''
    // legs stay planted; the rest bobs over them
    body += at(BODY.slice(6), CX, CY + 6)
    body += `<g class="${u}-bob">`
    body += `<g class="${u}-tilt">`
    body += at(BODY.slice(0, 6), CX, CY)
    body += `<g class="${u}-shut">${at(EYES_CLOSED, CX, CY)}</g>`
    body += `<g class="${u}-open">${at(EYES_OPEN, CX, CY)}</g>`
    body += `</g>`
    // tuning fork in the left hand
    body += `<g class="${u}-tl">${at(FORK_L, 1, 4)}</g>`
    body += `<g class="${u}-tr">${at(FORK_R, 3, 4)}</g>`
    body += at(FORK_STEM, 1, 8)
    body += at(FORK_ARM, 1, 12)
    // tuner in the right hand
    body += at(TUNER, 18, 5)
    body += at(TICKS, 19, 6)
    body += `<g class="${u}-ok">${at(GREEN, 19, 6)}${at(['v'], 21, 10)}</g>`
    body += `<g class="${u}-bad">${at(['R'], 21, 10)}</g>`
    body += `<g class="${u}-needle">${at(NEEDLE, 21, 7)}</g>`
    body += at(TUNER_ARM, 17, 12)
    body += `</g>`
    // sound arcs from the fork
    body += `<g class="${u}-a1">${at(ARC1, 5, 4)}</g>`
    body += `<g class="${u}-a2">${at(ARC2, 7, 3)}</g>`
    body += `<g class="${u}-a3">${at(ARC3, 9, 2)}</g>`
    // in-tune check mark above the tuner
    body += `<g class="${u}-check">${at(CHECK_CLEAN, 18, 0)}</g>`
    return { css, body }
  },
}
