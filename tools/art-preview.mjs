#!/usr/bin/env node
// Render a module's art() output to an SVG file, ready for svg2png.
//
// Usage:
//   node tools/art-preview.mjs <module.mjs> <out.svg> [role|exportName] [uid]
//   node tools/art-preview.mjs hooks/art/roles/keyboardist.mjs /tmp/k.svg
//
// The module's default export is expected to be a role:
//   { name, zh, art(uid) => { css, body } }
// or pass the name of any exported function returning { css, body } / a string.
import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

const [, , modPath, outPath, which = 'default', uid = 'preview'] = process.argv
if (!modPath || !outPath) {
  console.error('usage: art-preview.mjs <module.mjs> <out.svg> [exportName] [uid]')
  process.exit(2)
}

const mod = await import(pathToFileURL(resolve(modPath)).href)
const target = which === 'default' ? mod.default : mod[which]
if (!target) {
  console.error(`no export "${which}" in ${modPath}; exports: ${Object.keys(mod).join(', ')}`)
  process.exit(2)
}

// A role object, or a bare function, or a ready-made svg string.
let result
if (typeof target === 'function') {
  result = await target(uid)
} else if (target && typeof target.art === 'function') {
  result = await target.art(uid)
} else if (target && typeof target.svg === 'string') {
  result = target.svg
} else {
  console.error('unsupported export shape')
  process.exit(2)
}

let svg
if (typeof result === 'string') {
  svg = result
} else {
  const { css = '', body = '' } = result
  const W = result.width ?? 80
  const H = result.height ?? 64
  svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" shape-rendering="crispEdges"><style>${css}</style>${body}</svg>`
}

writeFileSync(outPath, svg)
console.log(`wrote ${outPath} (${svg.length} bytes)`)
