// The base Clawd: a wide orange block, two eyes, side nubs, four legs.
// 14 x 8 sprite pixels. Musicians draw this then add their instrument and
// arm poses on top. Eyes are separate so they can blink / close on a beat.
import { sprite } from './pixel.mjs'

export const CLAWD_W = 14
export const CLAWD_H = 8

export const BODY = [
  '..DOOOOOOOOOO.',
  '..DOOOOOOOOOO.',
  '..DOOOOOOOOOO.',
  'DDDOOOOOOOOOOO',
  'DDDOOOOOOOOOOO',
  '..DOOOOOOOOOO.',
  '..D.D....O.O..',
  '..D.D....O.O..',
]

/** open eyes (row 1-2) */
export const EYES_OPEN = [
  '..............',
  '....K.....K...',
  '....K.....K...',
]

/** closed / happy eyes: a single dash line */
export const EYES_CLOSED = [
  '..............',
  '..............',
  '...KK....KK...',
]

/** Draw the Clawd body (no eyes) at offset, pixel size px. */
export const clawdBody = (px, ox, oy) => sprite(BODY, {}, px, ox, oy)
export const clawdEyesOpen = (px, ox, oy) => sprite(EYES_OPEN, {}, px, ox, oy)
export const clawdEyesClosed = (px, ox, oy) => sprite(EYES_CLOSED, {}, px, ox, oy)
