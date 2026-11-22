// Every musician role. A role module's default export:
//   { name: string, zh: string, art(uid: string) => { css: string, body: string } }
// art() draws into an 80 x 64 box (SVG units = CSS px); every class / keyframe
// name it uses is prefixed `${uid}-` so several musicians share one <svg>.
// Tempo: all loops are multiples of BEAT (0.5s) with no random delays, so the
// whole band plays in sync.
import keyboardist from './keyboardist.mjs'
import drummer from './drummer.mjs'
import tuner from './tuner.mjs'
import bassist from './bassist.mjs'
import vocalist from './vocalist.mjs'
import dj from './dj.mjs'
import violinist from './violinist.mjs'
import trumpeter from './trumpeter.mjs'
import guitarist from './guitarist.mjs'

export const BEAT = 0.5
export const CELL_W = 80
export const CELL_H = 64

/** Order a workflow's agents are handed roles in (agent 1 = keys, 2 = drums, ...). */
export const ROLES = [keyboardist, drummer, tuner, bassist, vocalist, dj, violinist, trumpeter, guitarist]

/** One role as a standalone <svg> (used on an Agent tool row and in the preview). */
export function roleSvg(role, uid) {
  const r = typeof role === 'number' ? ROLES[role % ROLES.length] : role
  const { css, body } = r.art(uid)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CELL_W}" height="${CELL_H}" viewBox="0 0 ${CELL_W} ${CELL_H}" shape-rendering="crispEdges"><style>${css}</style>${body}</svg>`
}
// preview helper
for (const r of ROLES) r.svg = (uid) => roleSvg(r, uid)
