// The Ultracode row: a deep purple pill with the label on the left, a pixel
// grid that flashes on the beat and ripples leftward band by band, and the
// guitar Clawd jamming on the right. Replicates the Claude app's "Ultracode"
// effort row. Always alone in its <svg>, so names use the fixed 'ub-' prefix.
import { guitarClawd } from './roles/guitarist.mjs'

const H = 44
const PITCH = 6 // grid cell pitch: 5px cell + 1px gap
const ROWS = 7 // cells at y = 1, 7, ... 37
const BAND0 = 19 // cells in the band around Clawd (counted from the right)
const BAND = 10 // cells in every other band
const WAVE = 0.075 // seconds between neighbouring bands (the leftward ripple)
const START = 1.5 // loops start after the intro (3 beats)
// Left-edge notches of the lit blob around Clawd (cells missing per row).
const NOTCH0 = [2, 1, 0, 0, 0, 1, 2]
const NOTCH = [1, 0, 0, 0, 0, 0, 1]

const r2 = (n) => Math.round(n * 1000) / 1000

/** @param {number} width */
export function bannerSvg(width) {
  const W = Math.max(320, Math.min(1400, Math.round(Number(width) || 720)))
  const cols = Math.ceil(W / PITCH) + 1
  // x of the left edge of the cell `j` columns from the right edge.
  const cx = (j) => W - PITCH * (j + 1) + 1
  // Band k spans columns [edge(k-1), edge(k)) per row.
  const edge = (k, row) => {
    if (k < 0) return 0
    if (k === 0) return BAND0 - NOTCH0[row]
    return BAND0 + BAND * k - NOTCH[row]
  }
  const bands = []
  for (let k = 0; ; k++) {
    let d = ''
    for (let row = 0; row < ROWS; row++) {
      const a = edge(k - 1, row)
      const b = Math.min(edge(k, row), cols)
      if (b <= a) continue
      const x0 = Math.max(0, cx(b - 1) - 1)
      const x1 = cx(a) + PITCH - 1
      d += `M${x0} ${1 + row * PITCH - 1}h${x1 - x0}v${PITCH}h${x0 - x1}z`
    }
    if (!d) break
    bands.push(d)
    if (BAND0 + BAND * k >= cols) break
  }

  // Clawd: px 2, 24 x 10 sprite grid = 48 x 20, right side of the pill.
  const px = 3
  const ox = W - 100
  const oy = 6
  const clawd = guitarClawd({ p: 'ub', px, ox, oy, start: START, intro: true })
  const glowX = ox + 30

  let css = ''
  // Intro: grey row for 0.4s, then purple.
  css += `.ub-dim{animation:ub-dim .5s steps(1,end) both}`
  css += `@keyframes ub-dim{0%{opacity:1}80%{opacity:.45}90%{opacity:0}100%{opacity:0}}`
  css += `.ub-txt{animation:ub-txt .5s steps(1,end) both}`
  css += `@keyframes ub-txt{0%{fill:#8b8a93}80%{fill:#cfcbe0}90%{fill:#f2f0fa}100%{fill:#f2f0fa}}`
  css += `.ub-glow{animation:ub-glow .5s steps(1,end) both}`
  css += `@keyframes ub-glow{0%{opacity:0}80%{opacity:.5}90%{opacity:1}100%{opacity:1}}`
  // Grid: a 4-beat (2s) loop. Big flash on beat 1, medium on beat 3, small
  // bumps on 2 and 4; each band holds stepped levels between flashes.
  css += `.ub-bd{opacity:0;animation:ub-bd 2s steps(1,end) infinite}`
  css +=
    `@keyframes ub-bd{0%{opacity:1}5%{opacity:.78}10%{opacity:.6}17.5%{opacity:.44}` +
    `25%{opacity:.52}30%{opacity:.4}37.5%{opacity:.26}50%{opacity:.82}55%{opacity:.62}` +
    `62.5%{opacity:.46}70%{opacity:.32}75%{opacity:.4}80%{opacity:.28}90%{opacity:.2}}`
  bands.forEach((_, k) => {
    css += `.ub-d${k}{animation-delay:${r2(START + WAVE * k)}s}`
  })
  css += clawd.css

  let body = ''
  body += `<defs>`
  body += `<clipPath id="ub-clip"><rect width="${W}" height="${H}" rx="12"/></clipPath>`
  body += `<radialGradient id="ub-halo" cx="${glowX}" cy="22" r="64" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#5b45b6" stop-opacity=".75"/><stop offset=".55" stop-color="#46329a" stop-opacity=".35"/><stop offset="1" stop-color="#35246e" stop-opacity="0"/></radialGradient>`
  body += `<linearGradient id="ub-bg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2a1c55"/><stop offset="1" stop-color="#32226a"/></linearGradient>`
  body += `<pattern id="ub-cell" width="${PITCH}" height="${PITCH}" patternUnits="userSpaceOnUse" x="${(W + 1) % PITCH}" y="1"><rect width="5" height="5" fill="#e4dcff"/></pattern>`
  body += `</defs>`
  body += `<g clip-path="url(#ub-clip)">`
  body += `<rect width="${W}" height="${H}" fill="url(#ub-bg)"/>`
  body += `<rect class="ub-glow" x="${glowX - 70}" y="0" width="140" height="${H}" fill="url(#ub-halo)"/>`
  bands.forEach((d, k) => {
    const level = r2(Math.max(0.26, Math.pow(0.85, k)))
    body += `<g opacity="${level}"><path class="ub-bd ub-d${k}" d="${d}" fill="url(#ub-cell)"/></g>`
  })
  body += `<rect class="ub-dim" width="${W}" height="${H}" fill="#262330" opacity="0"/>`
  body += `<text class="ub-txt" x="16" y="22" dominant-baseline="central" font-family="-apple-system,'SF Pro Text',system-ui,sans-serif" font-size="17" fill="#f2f0fa">Ultracode</text>`
  body += clawd.body
  body += `</g>`

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" shape-rendering="crispEdges"><style>${css}</style>${body}</svg>`
}

