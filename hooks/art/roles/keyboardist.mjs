// Keyboardist: Clawd behind a synth on an X stand. The nub arms take turns
// coming down on the keys (both together on the downbeat chord), the pressed
// keys sink and light up, panel LEDs pulse, lavender notes float up.
// Bar = 4 beats = 2s, split into 8 steps of 0.25s (step 0 = downbeat).
import { sprite, PAL } from '../pixel.mjs'
import { BODY, EYES_OPEN, EYES_CLOSED } from '../clawd.mjs'

const PX = 3
const CX = 19 // Clawd x
const CY = 22 // Clawd y (head top)

// Keyboard geometry (SVG units)
const KX = 8, KW = 64 // case
const KY = 37 // panel top
const KEY_Y = 41, KEY_H = 10, BLACK_H = 6
const NKEYS = 10, KPITCH = 6, K0 = KX + 2
const BLACK_AFTER = [0, 1, 3, 4, 5, 7, 8] // C D _ F G A _ C D

/** keyframes from one css declaration per 0.25s step (step-end holds each). */
function frames(name, vals) {
  const n = vals.length
  let s = `@keyframes ${name}{`
  vals.forEach((v, i) => { s += `${+(i * 100 / n).toFixed(3)}%{${v}}` })
  return s + `100%{${vals[n - 1]}}}`
}
const onOff = (steps, n = 8) => Array.from({ length: n }, (_, i) => `opacity:${steps.includes(i) ? 1 : 0}`)

const rect = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`

function keyboard() {
  let s = ''
  // X stand (behind the case), 2-unit pixels
  const X = ['S...S', '.S.S.', '..S..', '.S.S.']
  s += sprite(X, {}, 2, 15, 53) + sprite(X, {}, 2, 55, 53)
  s += rect(13, 61, 14, 1, PAL.g) + rect(53, 61, 14, 1, PAL.g)
  // case
  s += rect(KX, KY, KW, 16, PAL.G)
  s += rect(KX, KY, KW, 1, PAL.g)
  // panel: lavender screen + knobs
  s += rect(KX + 3, KY + 1, 10, 2, PAL.l)
  s += rect(KX + KW - 9, KY + 1, 2, 2, PAL.S) + rect(KX + KW - 5, KY + 1, 2, 2, PAL.S)
  // white keys
  for (let i = 0; i < NKEYS; i++) s += rect(K0 + i * KPITCH, KEY_Y, KPITCH - 1, KEY_H, PAL.W)
  // black keys
  for (const i of BLACK_AFTER) s += rect(K0 + (i + 1) * KPITCH - 3, KEY_Y, 4, BLACK_H, PAL.K)
  // front lip
  s += rect(KX, KEY_Y + KEY_H, KW, 2, PAL.g)
  return s
}

/** a pressed white key: sinks one unit, lavender tint. */
const pressed = (i) => {
  const x = K0 + i * KPITCH
  let s = rect(x, KEY_Y, KPITCH - 1, 1, PAL.G) + rect(x, KEY_Y + 1, KPITCH - 1, KEY_H - 1, PAL.L)
  // redraw neighbouring black keys on top
  for (const b of BLACK_AFTER) {
    const bx = K0 + (b + 1) * KPITCH - 3
    if (bx + 4 > x && bx < x + KPITCH - 1) s += rect(bx, KEY_Y, 4, BLACK_H, PAL.K)
  }
  return s
}

// LED meter in the panel: 4 tiny bars
const NOTE = ['.LL.', '.L.L', '.L..', 'LL..', 'LL..']

export default {
  name: 'keyboardist',
  zh: '键盘手',
  art(uid) {
    const u = uid
    const c = (n) => `${u}-${n}`
    let css = ''
    css += `.${c('bob')}{animation:${c('bob')} .5s step-end infinite}`
    css += `@keyframes ${c('bob')}{0%{transform:translateY(3px)}50%{transform:translateY(0)}100%{transform:translateY(0)}}`
    // all toggled layers share one 2s step-end loop
    css += `.${c('t')}{animation-duration:2s;animation-timing-function:step-end;animation-iteration-count:infinite}`
    // timeline: beat0 = both hands (chord), beat1 right, beat2 left, beat3 right
    const L = [0, 4], R = [0, 2, 6]
    const tracks = {
      ld: onOff(L), lu: onOff([1, 2, 3, 5, 6, 7]),
      rd: onOff(R), ru: onOff([1, 3, 4, 5, 7]),
      ec: onOff([0, 1]), eo: onOff([2, 3, 4, 5, 6, 7]),
      led1: onOff([0, 1, 2, 4, 6]), led2: onOff([0, 2, 3, 6]), led3: onOff([0, 4, 5]), led4: onOff([0, 1]),
    }
    for (const [k, v] of Object.entries(tracks)) {
      css += `.${c(k)}{animation-name:${c(k)}}` + frames(c(k), v)
    }
    // rising notes (one per bar each, second offset by 2 beats)
    const rise = ['opacity:1;transform:translate(0,0)', 'opacity:1;transform:translate(0,-3px)', 'opacity:1;transform:translate(3px,-6px)', 'opacity:1;transform:translate(3px,-9px)',
      'opacity:1;transform:translate(0,-12px)', 'opacity:1;transform:translate(0,-15px)', 'opacity:0;transform:translate(0,-15px)', 'opacity:0;transform:translate(0,0)']
    css += `.${c('n1')},.${c('n2')}{animation-name:${c('rise')}}.${c('n2')}{animation-delay:-1s}` + frames(c('rise'), rise)

    const layer = (k, inner) => `<g class="${c('t')} ${c(k)}">${inner}</g>`

    let b = ''
    // notes above the head
    b += layer('n1', sprite(NOTE, { L: PAL.L }, 2, 12, 20))
    b += layer('n2', sprite(NOTE, { L: PAL.l }, 2, 62, 18))
    // Clawd (bobbing) – body behind the keyboard
    b += `<g class="${c('bob')}">`
    b += sprite(BODY, {}, PX, CX, CY)
    b += layer('eo', sprite(EYES_OPEN, {}, PX, CX, CY))
    b += layer('ec', sprite(EYES_CLOSED, {}, PX, CX, CY))
    // raised nubs (between hits)
    b += layer('lu', sprite(['D.', 'DD'], {}, PX, CX, CY + 2 * PX))
    b += layer('ru', sprite(['.O', 'OO'], {}, PX, CX + 12 * PX, CY + 2 * PX))
    b += `</g>`
    // keyboard (static) with pressed keys + LEDs
    b += keyboard()
    b += layer('ld', pressed(2))
    b += layer('rd', pressed(8))
    const leds = ['led1', 'led2', 'led3', 'led4']
    leds.forEach((k, i) => { b += layer(k, rect(KX + 16 + i * 3, KY + 1, 2, 2, i === 3 ? PAL.Y : PAL.L)) })
    // hands coming down onto the keys (bob with the body, drawn over the keyboard)
    b += `<g class="${c('bob')}">`
    b += layer('ld', sprite(['DD', '.D', '.D'], {}, PX, CX, CY + 4 * PX))
    b += layer('rd', sprite(['O', 'O', 'O'], {}, PX, CX + 13 * PX, CY + 4 * PX))
    b += `</g>`
    return { css, body: b }
  },
}
