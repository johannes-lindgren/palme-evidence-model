import { tx } from '../i18n'
import type { WriteUp } from './types'
import illegalGunsEn from './writeups/illegal-guns.en.md?raw'
import illegalGunsSv from './writeups/illegal-guns.sv.md?raw'

/** Our own write-ups. The text lives in writeups/<id>.<lang>.md. */
export const WRITEUPS: WriteUp[] = [
  {
    id: 'illegal-guns',
    kind: 'writeup',
    title: tx('Illegal guns and illegal .357s in Stockholm', 'Illegala vapen och illegala .357:or i Stockholm'),
    summary: tx(
      'How many illegal .357s there were in Stockholm in 1986, how much likelier an illegal gun is to be used in a killing, and what that does to the result.',
      'Hur många illegala .357:or det fanns i Stockholm 1986, hur mycket troligare det är att ett illegalt vapen används vid dödligt våld, och vad det gör med resultatet.',
    ),
    body: tx(illegalGunsEn, illegalGunsSv),
    date: '2026-12-12',
    sources: ['sou-1989-44', 'sou-1999-88', 'svt-2011-illegal-guns', 'prop-1990-91-130'],
  },
]
