import { tx } from '../i18n'
import type { WriteUp } from './types'
import illegalGunsEn from './writeups/illegal-guns.en.md?raw'
import illegalGunsSv from './writeups/illegal-guns.sv.md?raw'
import plotEn from './writeups/plot-base-rate.en.md?raw'
import plotSv from './writeups/plot-base-rate.sv.md?raw'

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
  {
    id: 'plot-base-rate',
    kind: 'writeup',
    title: tx('Lone gunman or plot: how often attacks like Palme’s were planned', 'Ensam gärningsman eller konspiration: hur ofta attacker som den mot Palme planerades'),
    summary: tx(
      '123 attacks on well-known people since 1900, each classed as a lone actor or a plot, and the share of plots among the attacks most like Palme’s.',
      '123 attacker mot välkända personer sedan 1900, var och en klassad som en ensam gärningsmans eller en konspiration, och andelen konspirationer bland attackerna som mest liknar den mot Palme.',
    ),
    body: tx(plotEn, plotSv),
    date: '2026-12-13',
    sources: [
      'assassination-cases',
      'jones-olken-2009',
      'fein-vossekuil-1998',
      'james-2007-european-politicians',
      'lenoe-kirov',
      'wikipedia-assassinated-leaders',
      'wikipedia-survived-attempts',
      'aljazeera-2025-fico',
      'npr-2026-routh',
      'kjzz-2026-kirk',
      'elpais-2026-uribe',
    ],
  },
]
