/**
 * A log scale with its long empty stretches cut out. Positions are in steps (powers of ten). Every mark keeps the
 * whole step on each side of it; a stretch of two or more empty steps between them is cut and drawn as a short break.
 * Within each kept part every step has the same length, so the scale stays truly logarithmic there.
 */
export interface BrokenScale {
  /** The kept parts, in steps, from low to high. */
  parts: [number, number][]
  /** Where a position falls, from 0 at the low end to 1 at the high end; NaN inside a cut. */
  at: (l: number) => number
  /** Whether a position is on a kept part (and so can be drawn). */
  shown: (l: number) => boolean
  /** The middle of each break, from 0 to 1. */
  breaks: number[]
  /** The drawn length, in steps (a break counts as BREAK). */
  length: number
}

/** How long a break is drawn, in steps. */
export const BREAK = 1
/** The fewest empty steps worth cutting. */
export const MIN_CUT = 2

export function brokenScale(marks: number[], from: number, to: number): BrokenScale {
  const eps = 1e-6
  const around = marks
    .filter((m) => Number.isFinite(m))
    // The step a mark lies in; a mark on a whole step keeps the step on each side of it.
    .map((m): [number, number] => [Math.max(from, Math.ceil(m - eps) - 1), Math.min(to, Math.floor(m + eps) + 1)])
    .sort((a, b) => a[0] - b[0])
  const parts: [number, number][] = []
  for (const [a, b] of around) {
    const last = parts[parts.length - 1]
    if (last && a - last[1] < MIN_CUT) last[1] = Math.max(last[1], b)
    else parts.push([a, b])
  }
  if (parts.length === 0) parts.push([from, to])
  // The ends of the scale stay where they were asked to be, unless a cut would reach them.
  if (parts[0][0] - from < MIN_CUT) parts[0][0] = from
  if (to - parts[parts.length - 1][1] < MIN_CUT) parts[parts.length - 1][1] = to

  const starts: number[] = []
  let v = 0
  parts.forEach(([a, b], i) => {
    if (i > 0) v += BREAK
    starts.push(v)
    v += b - a
  })
  const length = v
  const part = (l: number) => parts.findIndex(([a, b]) => l >= a - eps && l <= b + eps)
  return {
    parts,
    length,
    shown: (l) => part(l) >= 0,
    at: (l) => {
      const i = part(l)
      return i < 0 ? NaN : (starts[i] + l - parts[i][0]) / length
    },
    breaks: starts.slice(1).map((s) => (s - BREAK / 2) / length),
  }
}
