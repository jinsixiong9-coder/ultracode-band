// Drummer: Clawd behind a pixel kit (snare left, lavender-fronted bass drum
// in the middle, hi-hat on a stand right). Rock beat over a 2s bar of 8 steps:
// right stick + bass drum on beats 1 and 3, left stick on the snare on beats
// 2 and 4. Beat 1 is the accent: hi-hat flashes, eyes close to happy dashes.
import { sprite, PAL } from '../pixel.mjs'
import { BODY, EYES_OPEN, EYES_CLOSED } from '../clawd.mjs'

const PX = 3
// Everything sits on a 3-unit grid whose origin is (1,1): col c -> x = 1 + 3c.
const GX = 1, GY = 1
const CC = 6, CR = 7 // Clawd's grid col / row
const CX = GX + CC * PX, CY = GY + CR * PX
const T = '#E8C08A' // drumstick wood

function frames(name, vals) {
  const n = vals.length
  let s = `@keyframes ${name}{`
  vals.forEach((v, i) => { s += `${+(i * 100 / n).toFixed(3)}%{${v}}` })
  return s + `100%{${vals[n - 1]}}}`
}
const onOff = (steps, n = 8) => Array.from({ length: n }, (_, i) => `opacity:${steps.includes(i) ? 1 : 0}`)

/** grid pixels: [[col,row,color], ...] */
const pix = (list) => list.map(([c, r, f]) => `<rect x="${GX + c * PX}" y="${GY + r * PX}" width="${PX}" height="${PX}" fill="${f}"/>`).join('')
/** a sprite placed on the grid at (col,row) */
const at = (rows, col, row, pal = {}) => sprite(rows, pal, PX, GX + col * PX, GY + row * PX)

const BASS = [
  '..GGGG..',
  '.GLLLLG.',
  'GLlLLLLG',
  'GLlLLLLG',
  'GLLLLLLG',
  'GLLLLLLG',
  '.GLLLLG.',
  'S.GGGG.S',
]
const BASS_PULSE = [
  '........',
  '..llll..',
  '.lWllll.',
  '.lWllll.',
  '.llllll.',
  '.llllll.',
  '..llll..',
  '........',
]
const SNARE = [
  'SWWWS',
  'RRRRR',
  'SSSSS',
  '..S..',
  '..S..',
  '.S.S.',
  'S...S',
]
const HAT_STAND = [
  '..S..',
  '..S..',
  '..S..',
  '.S.S.',
  'S...S',
]
const HAT = ['SWWWS', '.SSS.']
const HAT_FLASH = ['YWWWY', '.YYY.']
const SPARK = ['Y.', 'YY', '.Y']

export default {
  name: 'drummer',
  zh: '鼓手',
  art(uid) {
    const c = (n) => `${uid}-${n}`
    let css = ''
    css += `.${c('bob')}{animation:${c('bob')} .5s step-end infinite}`
    css += `@keyframes ${c('bob')}{0%{transform:translateY(3px)}50%{transform:translateY(0)}100%{transform:translateY(0)}}`
    css += `.${c('t')}{animation-duration:2s;animation-timing-function:step-end;animation-iteration-count:infinite}`
    const R = [0, 4], L = [2, 6] // right stick + bass on 1 & 3, left stick on 2 & 4
    const tracks = {
      rd: onOff(R), ru: onOff([1, 2, 3, 5, 6, 7]),
      ld: onOff(L), lu: onOff([0, 1, 3, 4, 5, 7]),
      bp: onOff(R), hf: onOff([0]),
      ec: onOff([0, 1]), eo: onOff([2, 3, 4, 5, 6, 7]),
    }
    for (const [k, v] of Object.entries(tracks)) css += `.${c(k)}{animation-name:${c(k)}}` + frames(c(k), v)
    // hi-hat wobble after each right-stick hit (bigger on the accent)
    css += `.${c('hat')}{transform-box:fill-box;transform-origin:50% 100%;animation-name:${c('hat')}}`
    css += frames(c('hat'), ['transform:rotate(-12deg)', 'transform:rotate(6deg)', 'transform:rotate(-3deg)', 'transform:rotate(0deg)',
      'transform:rotate(-7deg)', 'transform:rotate(3deg)', 'transform:rotate(0deg)', 'transform:rotate(0deg)'])
    // bass drum: kick nudges the whole drum down one unit
    css += `.${c('kick')}{animation-name:${c('kick')}}`
    css += frames(c('kick'), ['transform:translateY(1px)', 'transform:translateY(0)', 'transform:translateY(0)', 'transform:translateY(0)',
      'transform:translateY(1px)', 'transform:translateY(0)', 'transform:translateY(0)', 'transform:translateY(0)'])

    const layer = (k, inner, extra = '') => `<g class="${c('t')} ${c(k)}${extra}">${inner}</g>`

    let b = ''
    // Clawd (bobbing) behind the kit
    b += `<g class="${c('bob')}">`
    b += sprite(BODY, {}, PX, CX, CY)
    b += layer('eo', sprite(EYES_OPEN, {}, PX, CX, CY))
    b += layer('ec', sprite(EYES_CLOSED, {}, PX, CX, CY))
    b += `</g>`
    // kit
    b += at(HAT_STAND, 20, 15)
    b += at(SNARE, 1, 13)
    b += layer('kick', at(BASS, 9, 12) + layer('bp', at(BASS_PULSE, 9, 12)))
    // bass thump lines
    b += layer('bp', pix([[7, 14, PAL.l], [7, 16, PAL.l], [18, 14, PAL.l], [18, 16, PAL.l]]))
    // hi-hat (wobbles, flashes on the accent)
    b += layer('hat', at(HAT, 20, 13) + layer('hf', at(HAT_FLASH, 20, 13)))
    // arms + sticks, bobbing with the body (down poses land on the drums)
    b += `<g class="${c('bob')}">`
    b += layer('lu', pix([[5, 10, PAL.D], [4, 9, T], [3, 8, T], [2, 7, T]]))
    b += layer('ld', pix([[5, 11, PAL.D], [4, 11, T], [3, 11, T], [2, 11, T]]))
    b += layer('ru', pix([[20, 10, PAL.O], [21, 9, T], [22, 8, T], [23, 7, T]]))
    b += layer('rd', pix([[20, 11, PAL.O], [21, 11, T], [22, 11, T], [23, 11, T]]))
    b += `</g>`
    // impact sparks
    b += layer('ld', sprite(SPARK, {}, 2, 2, 29) + sprite(SPARK, {}, 2, 16, 27))
    b += layer('rd', sprite(SPARK, {}, 2, 74, 30) + sprite(SPARK, {}, 2, 62, 27))
    return { css, body: b }
  },
}
