// 贝斯手 · bassist: Clawd with a long deep-red 4-string bass slung low and
// almost horizontal. The plucking hand pulls through the strings on every
// beat (strings blur, fat low-end waves roll out above the neck); Clawd nods
// heavily on beats 1 and 3 (face drops 2 pixels, eyes shut) and lightly on
// 2 and 4. Two low notes drift up. Loop 2s = 4 beats, 8 frames of 0.25s.
import { sprite } from '../pixel.mjs'
import { BODY, EYES_OPEN, EYES_CLOSED } from '../clawd.mjs'

const PX = 3, OX = 1, OY = 2
const PAL = { M: '#A3303F', m: '#6E1E2C', r: '#C9505A', F: '#3A2A2E' }
const at = (rows, c, r) => sprite(rows, PAL, PX, OX + c * PX, OY + r * PX)
const X = (c) => OX + c * PX
const Yr = (r) => OY + r * PX

const kf = (name, frames) => {
  const n = frames.length
  let s = `@keyframes ${name}{`
  frames.forEach((v, i) => { s += `${+(i * 100 / n).toFixed(3)}%{${v}}` })
  return s + `100%{${frames[n - 1]}}}`
}
const op = (bits) => bits.map((b) => `opacity:${b}`)
const ty = (ys) => ys.map((y) => `transform:translate(0px,${y}px)`)

const CX = 1, CY = 11 // Clawd sprite origin (grid cols / rows)

const BASS_BODY = [
  '.rM.....',
  'rMMMMMm.',
  'MSMMKMMM',
  'MSMMKMMM',
  '.mMMMMm.',
]                                   // cols 6..13, rows 14..18
const NECK = ['FFFFFFFF', 'FFFFFFFF'] // cols 14..21, rows 16..17
const FRETS = ['N.N.N..N', 'N.N.N..N']
const HEAD = [
  '.K.K',
  'LLLL',
  'LLL.',
  '.K..',
]                                   // cols 21..24, rows 14..17
const FRET_ARM = [
  'OOO.',
  '...O',
  '...O',
]                                   // cols 15..18, rows 14..16
const PLUCK = ['OO', 'DO']          // cols 10..11, rows 14..15 (down 1 on the beat)
const WAVE_A = ['.ll..ll', 'l..ll..']
const WAVE_B = ['l..ll..', '.ll..ll']
const NOTE = ['.BB', '.B.', 'BB.', 'BB.']
const NOTE2 = ['.NN', '.N.', 'NN.', 'NN.']

export default {
  name: 'bassist',
  zh: '贝斯手',
  art(uid) {
    const u = uid
    const A = (cls, dur) => `.${u}-${cls}{animation:${u}-${cls} ${dur}s steps(1,end) infinite}`
    let css = ''
    // whole player (minus legs) drops a pixel on every beat
    css += kf(`${u}-bob`, ty([3, 0, 3, 0, 3, 0, 3, 0])) + A('bob', 2)
    // the face drops one more pixel on beats 1 and 3: a heavy nod
    css += kf(`${u}-nod`, ty([3, 0, 0, 0, 3, 0, 0, 0])) + A('nod', 2)
    css += kf(`${u}-shut`, op([1, 1, 0, 0, 1, 1, 0, 0])) + A('shut', 2)
    css += kf(`${u}-open`, op([0, 0, 1, 1, 0, 0, 1, 1])) + A('open', 2)
    // pluck through the strings on every beat
    css += kf(`${u}-pluck`, ty([3, 0])) + A('pluck', 0.5)
    css += kf(`${u}-vib`, op([1, 0])) + A('vib', 0.5)
    css += kf(`${u}-still`, op([0, 1])) + A('still', 0.5)
    // low-end waves roll out above the neck, alternating phase each beat
    css += kf(`${u}-wa`, op([1, 0, 0, 0])) + A('wa', 1)
    css += kf(`${u}-wb`, op([0, 0, 1, 0])) + A('wb', 1)
    // two low notes drifting up, half a loop apart
    const rise = [0, 0, -3, -3, -6, -6, -9, -9]
    const fade = [1, 1, 1, 1, 1, 1, 0, 0]
    const mix = (ys, os) => ys.map((y, i) => `transform:translate(0px,${y}px);opacity:${os[i]}`)
    css += kf(`${u}-n1`, mix(rise, fade)) + A('n1', 2)
    const rot = (a) => a.slice(4).concat(a.slice(0, 4))
    css += kf(`${u}-n2`, mix(rot(rise), rot(fade))) + A('n2', 2)

    let body = ''
    body += at(BODY.slice(6), CX, CY + 6)                 // legs stay planted
    body += `<g class="${u}-bob">`
    body += at(BODY.slice(0, 6), CX, CY)
    body += `<g class="${u}-nod">`
    body += `<g class="${u}-shut">${at(EYES_CLOSED, CX, CY)}</g>`
    body += `<g class="${u}-open">${at(EYES_OPEN, CX, CY)}</g>`
    body += `</g>`
    // the bass
    body += at(BASS_BODY, 6, 14)
    body += at(NECK, 14, 16)
    body += at(FRETS, 14, 16).replace(/width="3"/g, 'width="1"')
    body += at(HEAD, 21, 14)
    // 4 strings: bridge -> headstock
    const sx0 = X(7) + 1.5, sx1 = X(22)
    let strings = '', blur = ''
    ;[0.9, 2.3, 3.7, 5.1].forEach((o) => {
      const y = Yr(16) + o
      strings += `<rect x="${sx0}" y="${y}" width="${sx1 - sx0}" height="0.6" fill="#B4B2C4"/>`
      blur += `<rect x="${X(14)}" y="${y - 0.7}" width="${X(18) - X(14)}" height="0.7" fill="#EDEBF5" opacity="0.55"/>`
      blur += `<rect x="${X(14)}" y="${y + 0.7}" width="${X(18) - X(14)}" height="0.7" fill="#EDEBF5" opacity="0.55"/>`
    })
    body += `<g class="${u}-still">${strings}</g>`
    body += `<g class="${u}-vib">${strings}${blur}</g>`
    body += at(FRET_ARM, 15, 14)
    body += `<g class="${u}-pluck">${at(PLUCK, 10, 14)}</g>`
    body += `</g>`
    // sound
    body += `<g class="${u}-wa">${at(WAVE_A, 18, 11)}</g>`
    body += `<g class="${u}-wb">${at(WAVE_B, 18, 11)}</g>`
    body += `<g class="${u}-n1">${at(NOTE, 20, 6)}</g>`
    body += `<g class="${u}-n2">${at(NOTE2, 15, 5)}</g>`
    return { css, body }
  },
}
