/**
 * What working something out gives: the value, or why there is none. Every evaluated node is one of these, so an error
 * stays where it belongs: what depends on it is an error too, and everything else keeps its value.
 */
export type Result<T = number, E = CalcError> = { ok: true; value: T } | { ok: false; error: E }

/** The numbers a parameter can be; a missing end is open. */
export interface Range {
  min?: number
  max?: number
}

/** Ranges by input id. An input without one can be any number. */
export type Ranges = Readonly<Record<string, Range>>

export type CalcError =
  /** An input with no value yet. */
  | { kind: 'missing'; input?: string }
  /** An input outside the numbers it can be. */
  | { kind: 'outOfRange'; input: string; value: number }
  | { kind: 'divideByZero' }
  /** A probability below 0 or above 1. */
  | { kind: 'notAProbability'; value: number }
  | { kind: 'rootOfNegative'; value: number }
  /** Too large to be written as a number. */
  | { kind: 'tooLarge' }

export const ERROR_KINDS = ['missing', 'outOfRange', 'divideByZero', 'notAProbability', 'rootOfNegative', 'tooLarge'] as const satisfies readonly CalcError['kind'][]

type Ok<T> = Extract<Result<T>, { ok: true }>
type Err = Extract<Result<never>, { ok: false }>

export const ok = <T>(value: T): Ok<T> => ({ ok: true, value })
export const err = (error: CalcError): Err => ({ ok: false, error })

/** Only the result of something that carries more than that (a node, a step). */
export const resultOf = (r: Result): Result => (r.ok ? ok(r.value) : err(r.error))

/** Works on with the value; an error goes through as it is. */
export const andThen = <T, U>(r: Result<T>, f: (x: T) => Result<U>): Result<U> => (r.ok ? f(r.value) : err(r.error))
export const map = <T, U>(r: Result<T>, f: (x: T) => U): Result<U> => andThen(r, (x) => ok(f(x)))

/** Every value, or the first error. */
export function all<T>(rs: readonly Result<T>[]): Result<T[]> {
  const bad = rs.find((r) => !r.ok)
  return bad && !bad.ok ? err(bad.error) : ok(rs.map((r) => (r as Ok<T>).value))
}

export const divide = (a: number, b: number): Result => (b === 0 ? err({ kind: 'divideByZero' }) : ok(a / b))

/** Room for rounding in sums that should come to exactly 0 or 1. */
const ROUNDING = 1e-9

/** A worked-out value, checked: a number, and between 0 and 1 when it is a probability. */
export const checked = (r: Result, unit?: string): Result =>
  andThen(r, (x) => {
    if (!Number.isFinite(x)) return err({ kind: 'tooLarge' })
    if (unit === 'probability' && (x < -ROUNDING || x > 1 + ROUNDING)) return err({ kind: 'notAProbability', value: x })
    return ok(x)
  })

/** An input's value: an error when it has none yet, or one it cannot have. */
export function readInput(values: Readonly<Record<string, number>>, id: string, ranges?: Ranges): Result {
  const x = values[id]
  if (x === undefined || !Number.isFinite(x)) return err({ kind: 'missing', input: id })
  return inRange(x, ranges?.[id]) ? ok(x) : err({ kind: 'outOfRange', input: id, value: x })
}

export const inRange = (x: number, range?: Range): boolean => !range || ((range.min === undefined || x >= range.min) && (range.max === undefined || x <= range.max))

/** The value where there must be one (a test, a fixed calculation): an error is thrown. */
export function must<T>(r: Result<T>): T {
  if (r.ok) return r.value
  throw new Error(`No value: ${JSON.stringify(r.error)}`)
}

/**
 * Something went wrong: there is an error, and not only a value that is not known yet (a missing one is a gap, which
 * a view shows as one).
 */
export const failed = (r: Result<unknown> | undefined): boolean => !!r && !r.ok && r.error.kind !== 'missing'
