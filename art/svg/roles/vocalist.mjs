// 主唱 · Vocalist: Clawd sings into a mic on a stand. The mouth opens on the
// beat, Clawd leans in on the accent (beat 1 of 4) with happy closed eyes,
// the stand tilts toward it, sound arcs pop out of the mic and yellow notes
// float up. All loops are 2s (= 4 beats) or 1s, stepped, no delays.
import { sprite } from '../pixel.mjs'
import { BODY, EYES_OPEN, EYES_CLOSED } from '../clawd.mjs'

const PX = 3
const CX = 10 // Clawd x (SVG units)
const CY = 37 // Clawd y: legs end at y = 61

const kf = (name, frames) =>
  `@keyframes ${name}{${Object.entries(frames).map(([p, v]) => `${p}%{${v}}`).join('')}}`

// torso = BODY rows 0..5, legs = rows 6..7 (legs stay planted while the torso bobs)
const TORSO = BODY.slice(0, 6)
const LEGS = ['', '', '', '', '', '', BODY[6], BODY[7]].map((r) => r || '..............')

// right nub stretched out to grip the mic boom
const ARM = [
  '................',
  '................',
  '................',
  '.............OO.',
  '.............OOOO',
]

const MOUTH_OPEN = [
  '..............',
  '..............',
  '..............',
  '......KKK.....',
  '......KKK.....',
  '......KRK.....',
]
const MOUTH_SHUT = [
  '..............',
  '..............',
  '..............',
  '..............',
  '......KKK.....',
]

// mic + stand, drawn at x = 52, y = 37. The upper part tilts around the
// bottom of the pole; the base stays on the floor.
const MIC = [
  '.SS.....',
  'SWSS....',
  'SSSN....',
  '.NN.....',
  '..NN....',
  '...NN...',
  '....N...',
]
const BASE = ['', '', '', '', '', '', '', '..SNNNS.'].map((r) => r || '........')

// beamed pair of eighth notes and a single eighth (px 2)
const NOTE2 = ['.YYYY', '.YYYY', '.Y..Y', 'YY.YY', 'YY.YY']
const NOTE1 = ['.Y..', '.YY.', '.Y.Y', 'YY..', 'YY..']
const GREY = ['.NN', '.N.N', '.N.', 'NN.', 'NN.'].map((r) => r.padEnd(4, '.'))

const ARC_S = ['Y.', '.Y', '.Y', 'Y.']
const ARC_L = ['Y..', '.Y.', '..Y', '..Y', '.Y.', 'Y..']

export default {
  name: 'vocalist',
  zh: '主唱',
  art(uid) {
    const c = (n) => `${uid}-${n}`
    const step = 'steps(1,end) infinite'
    const css = [
      `.${c('torso')}{animation:${c('lean')} 2s ${step}}`,
      kf(c('lean'), {
        0: 'transform:translate(3px,0)', // accent: lean in
        25: 'transform:translate(0,3px)',
        50: 'transform:translate(0,0)',
        75: 'transform:translate(0,3px)',
      }),
      `.${c('mo')}{animation:${c('mo')} 1s ${step}}`,
      kf(c('mo'), { 0: 'opacity:1', 50: 'opacity:0' }),
      `.${c('ms')}{animation:${c('ms')} 1s ${step}}`,
      kf(c('ms'), { 0: 'opacity:0', 50: 'opacity:1' }),
      `.${c('eo')}{animation:${c('eo')} 2s ${step}}`,
      kf(c('eo'), { 0: 'opacity:0', 25: 'opacity:1' }),
      `.${c('ec')}{animation:${c('ec')} 2s ${step}}`,
      kf(c('ec'), { 0: 'opacity:1', 25: 'opacity:0' }),
      `.${c('stand')}{transform-box:fill-box;transform-origin:90% 100%;animation:${c('tilt')} 2s ${step}}`,
      kf(c('tilt'), { 0: 'transform:rotate(-7deg)', 25: 'transform:rotate(0deg)', 50: 'transform:rotate(-3deg)', 75: 'transform:rotate(0deg)' }),
      // arcs: small on every sung beat, big one only on the accent
      `.${c('as')}{animation:${c('mo')} 1s ${step}}`,
      `.${c('al')}{animation:${c('al')} 2s ${step}}`,
      kf(c('al'), { 0: 'opacity:1', 25: 'opacity:0' }),
      // notes rise in 4 stepped hops, phases baked into the keyframes
      `.${c('n1')}{animation:${c('n1')} 2s ${step}}`,
      kf(c('n1'), {
        0: 'transform:translate(0,0);opacity:1',
        25: 'transform:translate(2px,-6px);opacity:1',
        50: 'transform:translate(2px,-12px);opacity:1',
        75: 'transform:translate(4px,-18px);opacity:.5',
      }),
      `.${c('n2')}{animation:${c('n2')} 2s ${step}}`,
      kf(c('n2'), {
        0: 'transform:translate(-2px,-12px);opacity:1',
        25: 'transform:translate(-4px,-18px);opacity:.5',
        50: 'transform:translate(0,0);opacity:1',
        75: 'transform:translate(-2px,-6px);opacity:1',
      }),
      `.${c('gn')}{animation:${c('gn')} 2s ${step}}`,
      kf(c('gn'), {
        0: 'transform:translate(0,0)',
        25: 'transform:translate(0,-2px)',
        50: 'transform:translate(2px,-4px)',
        75: 'transform:translate(2px,-2px)',
      }),
    ].join('')

    const body = [
      sprite(BASE, {}, PX, 52, 37),
      `<g class="${c('stand')}">${sprite(MIC, {}, PX, 52, 37)}</g>`,
      sprite(LEGS, {}, PX, CX, CY),
      `<g class="${c('torso')}">`,
      sprite(TORSO, {}, PX, CX, CY),
      sprite(ARM, {}, PX, CX, CY),
      `<g class="${c('eo')}">${sprite(EYES_OPEN, {}, PX, CX, CY)}</g>`,
      `<g class="${c('ec')}">${sprite(EYES_CLOSED, {}, PX, CX, CY)}</g>`,
      `<g class="${c('mo')}">${sprite(MOUTH_OPEN, {}, PX, CX, CY)}</g>`,
      `<g class="${c('ms')}">${sprite(MOUTH_SHUT, {}, PX, CX, CY)}</g>`,
      `</g>`,
      `<g class="${c('as')}">${sprite(ARC_S, {}, 2, 66, 36)}</g>`,
      `<g class="${c('al')}">${sprite(ARC_L, {}, 2, 70, 34)}</g>`,
      `<g class="${c('n1')}">${sprite(NOTE2, {}, 2, 52, 22)}</g>`,
      `<g class="${c('n2')}">${sprite(NOTE1, {}, 2, 26, 22)}</g>`,
      `<g class="${c('gn')}">${sprite(GREY, {}, 2, 68, 8)}</g>`,
    ].join('')
    return { css, body }
  },
}
