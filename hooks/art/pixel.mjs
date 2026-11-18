// Shared pixel-art helpers. Pure functions that return SVG markup strings.
// A sprite is an array of equal-length strings; each char is a palette key,
// '.' or ' ' is transparent. Horizontal runs of one colour merge into one rect.

/** Claude orange family + common colours used across every piece of art. */
export const PAL = {
  O: '#D97757', // Clawd orange
  D: '#B85E40', // Clawd shade (left edge / legs)
  K: '#141414', // eyes / near-black
  G: '#2B2A33', // guitar / instrument dark body
  g: '#45434F', // instrument mid-dark
  L: '#8E87DC', // lavender (pickguard, headstock)
  l: '#B9B3F0', // light lavender
  W: '#EDEBF5', // white-ish
  Y: '#F4C36E', // note / spark yellow
  y: '#D9A54E', // darker yellow
  N: '#77757F', // grey note
  S: '#C9CBD3', // silver / metal
  R: '#C9473F', // red accent
  B: '#5B8DEF', // blue accent
}

/**
 * Render a sprite as merged <rect>s.
 * @param {string[]} rows
 * @param {Record<string,string>} pal  palette (defaults merged with PAL)
 * @param {number} px  size of one sprite pixel in SVG units
 * @param {number} ox  x offset (SVG units)
 * @param {number} oy  y offset (SVG units)
 */
export function sprite(rows, pal = {}, px = 4, ox = 0, oy = 0) {
  const p = { ...PAL, ...pal }
  let out = ''
  rows.forEach((row, y) => {
    let x = 0
    while (x < row.length) {
      const c = row[x]
      if (c === '.' || c === ' ' || !p[c]) { x++; continue }
      let w = 1
      while (x + w < row.length && row[x + w] === c) w++
      out += `<rect x="${ox + x * px}" y="${oy + y * px}" width="${w * px}" height="${px}" fill="${p[c]}"/>`
      x += w
    }
  })
  return out
}

/** Wrap markup in a <g> with optional class/transform. */
export const g = (inner, attrs = '') => `<g ${attrs}>${inner}</g>`

/** Make a CSS-safe unique prefix from any string. */
export const uidOf = (s) => 'u' + String(s).replace(/[^a-zA-Z0-9]/g, '').slice(-10)
