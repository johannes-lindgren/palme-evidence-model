import { betaQuantile } from '@repo/math'
import { OPERATORS, STEP_IDENTITY } from './operators'
import { all, andThen, checked, divide, err, map, ok, readInput, resultOf, type Ranges, type Result } from './result'
import type { CalcTree, Chain, ChainResult, Operand, OperandValue, RefLookup, RefValue, Step, StepResult, TreeResult, Unit, Vector, VectorEntry } from './types'

type Values = Record<string, number>

const noRefs: RefLookup = (id) => {
  throw new Error(`Unknown tree: ${id}`)
}

/** What a chain is worked out from: the inputs' values and what they can be, the other calculations, and where it is. */
interface Env<L> {
  values: Values
  ranges?: Ranges
  refs: RefLookup
  /** The entry an average is at, for { each: true }. */
  each?: number
  /** The named steps so far, of this chain and of the chains it is a branch of. */
  local: Map<string, StepResult<L>>
}

function operand(o: Operand, { values, ranges, refs, each }: Env<never>): OperandValue & { inputs: string[] } {
  if (typeof o === 'number') return { ...ok(o), inputs: [] }
  if ('constant' in o) return { ...ok(o.constant), inputs: [] }
  if ('each' in o) {
    if (each === undefined) throw new Error('{ each: true } is only allowed inside an average')
    return { ...ok(each), inputs: [] }
  }
  if ('ref' in o) {
    const r = refs(o.ref)
    return { ...(o.oneMinus ? map(r, (x) => 1 - x) : resultOf(r)), inputs: [], ref: { ...r, oneMinus: o.oneMinus } }
  }
  const x = readInput(values, o.input, ranges)
  return { ...(o.oneMinus ? map(x, (v) => 1 - v) : x), inputs: [o.input] }
}

function apply(op: 'times' | 'divide' | 'plus' | 'minus' | 'min' | 'max' | 'power', a: number, b: number): Result {
  if (op === 'power') return ok(a ** b)
  if (op === 'divide') return divide(a, b)
  if (op === 'min') return ok(Math.min(a, b))
  if (op === 'max') return ok(Math.max(a, b))
  if (op === 'times') return ok(a * b)
  if (op === 'plus') return ok(a + b)
  return ok(a - b)
}

/** The bell curve at x: 1 at the centre ('fit'), or the density. */
export function normal(x: number, centre: number, sd: number, form: 'fit' | 'density' = 'fit'): number {
  const f = Math.exp(-0.5 * ((x - centre) / sd) ** 2)
  return form === 'fit' ? f : f / (sd * Math.sqrt(2 * Math.PI))
}

/** The points and weights an average runs over: keys weighted by their values, or the values, each once. */
export const averagePoints = <L>(v: Vector<L>): { x: number; w: number }[] =>
  v.key ? v.entries.map((e) => ({ x: e.key ?? NaN, w: e.value })) : v.entries.map((e) => ({ x: e.value, w: 1 }))

/** An entry's number: its parameter's value when it has one, else the value it is given. */
const entryValue = (e: VectorEntry<unknown>, values: Values, ranges?: Ranges): Result => (e.input === undefined ? ok(e.value) : readInput(values, e.input, ranges))

/** The vector with each entry's number as the calculation reads it (see entryValue). */
const readVector = <L>(v: Vector<L>, values: Values, ranges?: Ranges): Result<Vector<L>> =>
  map(all(v.entries.map((e) => entryValue(e, values, ranges))), (xs) => ({ ...v, entries: v.entries.map((e, i) => ({ ...e, value: xs[i] })) }))

/** The parameters a vector's entries are read from. */
export const vectorInputs = (v: Vector<unknown>): string[] => v.entries.flatMap((e) => (e.input === undefined ? [] : [e.input]))

const begins = (op: Step<unknown>['op']) => op === 'start' || op === 'sum' || op === 'product' || op === 'share' || op === 'average' || op === 'beta'

/** The id of a counted share's total: the n in x of n. */
export const totalOf = (id: string) => `${id}_total`

/**
 * The value that switches something off (1) in a calculation: a piece of evidence (see a step's evidence), or a
 * calculation where it goes into an operator with an identity (see switchable).
 */
export const offKey = (id: string) => `off:${id}`

/**
 * What a branch is, as an input of its sum or product: its own id, or the calculation it only passes on (a branch
 * that is one start from another calculation's value). That name switches it off.
 */
export function branchKey(c: Chain<unknown>): string | undefined {
  if (c.id !== undefined) return c.id
  const s = c.steps[0]
  if (c.steps.length === 1 && s.op === 'start' && typeof s.value === 'object' && 'ref' in s.value && !s.value.oneMinus && !s.evidence) return s.value.ref
  return undefined
}

/** A branch switched off counts as the identity of the sum or product it goes into. */
function switchedBranch<L>(op: 'sum' | 'product', b: ChainResult<L>, values: Values): ChainResult<L> {
  const key = branchKey(b.chain as Chain<unknown>)
  if (key === undefined || values[offKey(key)] !== 1) return b
  return { ...b, ...ok(OPERATORS[op].identity(0)!), off: true }
}

/**
 * Runs a chain top to bottom. A chain must begin with 'start', 'sum' or 'average'. A step can use the value
 * of an earlier named step of the same chain (or of an earlier branch) through { ref: id }. A step that cannot be
 * worked out is an error, and so is every step after it; a chain that is built wrong is thrown.
 * ranges: what each input can be; one outside its range is an error wherever it is read.
 */
export const evaluateChain = <L>(chain: Chain<L>, values: Values, refs: RefLookup = noRefs, ranges?: Ranges): ChainResult<L> => runChain(chain, { values, ranges, refs, local: new Map() })

function runChain<L>(chain: Chain<L>, outer: Env<L>): ChainResult<L> {
  const { values, ranges, local } = outer
  const env: Env<L> = {
    ...outer,
    refs: (id) => {
      const s = local.get(id)
      return s ? { ...resultOf(s), unit: s.unit, title: s.step.title, symbol: chain.symbols?.[id] } : outer.refs(id)
    },
  }
  const read = (o: Operand) => operand(o, env as Env<never>)
  const branch = (b: Chain<L>) => runChain(b, env)
  const steps: StepResult<L>[] = []
  let now: Result = err({ kind: 'missing' })
  let unit: Unit = ''
  /** The step's own result, checked against its unit, becomes the running value. */
  const push = (step: Step<L>, result: Result, to: Unit, parts: Omit<StepResult<L>, 'step' | 'unit' | 'ok' | 'value' | 'error'>) => {
    // Switched-off evidence counts as nothing: a start is 1, an operation leaves the value as it came in.
    const off = !!step.evidence && values[offKey(step.evidence)] === 1
    if (!off || begins(step.op)) unit = to
    now = !off ? checked(result, unit) : begins(step.op) ? ok(1) : now
    const r: StepResult<L> = { step, unit, ...parts, ...now, ...(off && { off }) }
    steps.push(r)
    if (step.id) local.set(step.id, r)
  }
  chain.steps.forEach((step: Step<L>, n) => {
    const show = step.show ?? []
    if (n === 0 && !begins(step.op)) throw new Error('A chain must begin with start, sum, average or beta')
    if (n > 0 && begins(step.op)) throw new Error('start, sum, average and beta can only begin a chain')
    if (step.op === 'beta') {
      const x = readInput(values, step.count, ranges)
      const total = readInput(values, totalOf(step.count), ranges)
      const share = andThen(all([x, total]), ([k, m]): Result => {
        // Counted x of n: never less than none of them, nor more than all.
        if (k < 0 || k > m) return err({ kind: 'outOfRange', input: step.count, value: k })
        return step.quantile === undefined ? divide(k + 1, m + 2) : ok(betaQuantile(step.quantile, k + 1, m - k + 1))
      })
      push(step, share, step.unit ?? '', { inputs: [step.count, ...show], beta: { x, n: total } })
    } else if (step.op === 'average') {
      const over = readVector(step.over, values, ranges)
      const at = (x: number): Result => (step.of ? runChain(step.of, { ...env, each: x }) : ok(x))
      const mean = andThen(over, (v) => {
        const points = averagePoints(v)
        const each = all(points.map((p) => map(at(p.x), (x) => p.w * x)))
        return andThen(each, (xs) => divide(xs.reduce((s, x) => s + x, 0), points.reduce((s, p) => s + p.w, 0)))
      })
      const first = averagePoints(over.ok ? over.value : step.over)[0]
      const inner = step.of && first ? runChain(step.of, { ...env, each: first.x }) : undefined
      push(step, mean, step.unit, { inputs: [...new Set([...vectorInputs(step.over), ...(inner?.steps.flatMap((x) => x.inputs) ?? []), ...show])], inner })
    } else if (step.op === 'normal') {
      const { inputs: ci, ...centre } = read(step.centre)
      const { inputs: di, ...sd } = read(step.sd)
      const bell = andThen(all([now, centre, sd]), ([x, c, d]) => (d === 0 ? divide(1, d) : ok(normal(x, c, d, step.form))))
      push(step, bell, step.unit ?? '', { inputs: [...ci, ...di, ...show], parts: { centre, sd } })
    } else if (step.op === 'start') {
      const o = read(step.value)
      push(step, resultOf(o), step.unit, { operand: resultOf(o), inputs: [...o.inputs, ...show], ref: o.ref })
    } else if (step.op === 'sum') {
      const branches = step.branches.map((b) => switchedBranch('sum', branch(b), values))
      const sum = andThen(all(branches.map((b) => map(b, (x) => (b.chain.negate ? -x : x)))), OPERATORS.sum.apply)
      push(step, sum, step.unit ?? branches[0]?.unit ?? '', { inputs: show, branches })
    } else if (step.op === 'product') {
      const branches = step.branches.map((b) => switchedBranch('product', branch(b), values))
      push(step, andThen(all<number>(branches), OPERATORS.product.apply), step.unit ?? branches[0]?.unit ?? '', { inputs: show, branches })
    } else if (step.op === 'share') {
      const branches = step.branches.map(branch)
      push(step, andThen(all<number>(branches), OPERATORS.share.apply), step.unit ?? 'probability', { inputs: show, branches })
    } else if (step.op === 'square') {
      push(step, map(now, (x) => x * x), step.unit ?? unit, { inputs: show })
    } else if (step.op === 'sqrt') {
      push(step, andThen(now, (x) => (x < 0 ? err({ kind: 'rootOfNegative', value: x }) : ok(Math.sqrt(x)))), step.unit ?? unit, { inputs: show })
    } else if (step.op === 'ifUnknown') {
      const unknown = !now.ok && (now.error.kind === 'missing' || now.error.kind === 'divideByZero')
      const unset = step.inputs.some((id) => {
        const x = readInput(values, id, ranges)
        return !x.ok && x.error.kind === 'missing'
      })
      push(step, unknown || unset ? ok(step.value) : now, step.unit ?? unit, { inputs: [...step.inputs, ...show] })
    } else if (step.op === 'reciprocal') {
      push(step, andThen(now, (x) => divide(1, x)), step.unit, { inputs: show })
    } else {
      const o = read(step.by)
      // Its operand switched off: the operand is the step's identity, so the running value goes on as it came in.
      const off = typeof step.by === 'object' && 'ref' in step.by && values[offKey(step.by.ref)] === 1
      const by: Result = off ? ok(STEP_IDENTITY[step.op]) : resultOf(o)
      push(step, andThen(all([now, by]), ([a, b]) => apply(step.op, a, b)), step.unit ?? unit, { operand: by, inputs: [...o.inputs, ...show], ref: o.ref, ...(off && { off: true }) })
    }
  })
  return { chain, steps, ...now, unit }
}

/** A named step's result, searched in the chain and its branches. */
function findStep<L>(r: ChainResult<L>, id: string): StepResult<L> | undefined {
  for (const s of r.steps) {
    if (s.step.id === id) return s
    for (const b of s.branches ?? []) {
      const f = findStep(b, id)
      if (f) return f
    }
  }
  return undefined
}

/** Ids of the named steps in a chain and its branches. */
const stepIds = <L>(c: Chain<L>): string[] => c.steps.flatMap((s) => [...(s.id ? [s.id] : []), ...(s.op === 'sum' || s.op === 'product' || s.op === 'share' ? s.branches.flatMap(stepIds) : [])])

/** A named step's chain, from its start up to and including the step, titled by the step: what works out its value. */
function chainUpTo<L>(r: ChainResult<L>, id: string): ChainResult<L> | undefined {
  for (const [n, s] of r.steps.entries()) {
    if (s.step.id === id) return { chain: { ...r.chain, id, title: s.step.title, description: undefined, negate: undefined, steps: r.chain.steps.slice(0, n + 1) }, steps: r.steps.slice(0, n + 1), ...resultOf(s), unit: s.unit }
    for (const b of s.branches ?? []) {
      const f = chainUpTo(b, id)
      if (f) return f
    }
  }
  return undefined
}

/** The value after a named step of an evaluated tree, for use as a ref, with the chain that works it out. */
function stepValue<L>(r: ChainResult<L>, id: string): RefValue {
  const s = findStep(r, id)!
  return { ...resultOf(s), unit: s.unit, title: s.step.title, result: chainUpTo(r, id) as ChainResult<unknown> | undefined }
}

/**
 * A branch that is only another calculation's value (no title of its own, one start step that uses it) is that
 * calculation: drawn and written exactly as if it were written there, so moving a part into a calculation of its
 * own changes nothing on the page.
 */
export function inlined<L>(b: ChainResult<L>): ChainResult<L> {
  const s = b.steps[0]
  const r = s?.ref?.result
  if (b.chain.title !== undefined || b.steps.length !== 1 || s.step.op !== 'start' || !r || s.ref!.oneMinus || s.off || b.off) return b
  return { ...(r as ChainResult<L>), chain: { ...(r.chain as Chain<L>), negate: b.chain.negate } }
}

/**
 * Runs every tree; a tree can use another's result, or a named step's value, through { ref: id }. An error in one goes
 * on only to those that use it. Trees that name each other in a loop, or that are not there, are thrown.
 */
export function evaluateTrees<L>(trees: CalcTree<L>[], values: Values, ranges?: Ranges): Record<string, TreeResult<L>> {
  const byId = new Map(trees.map((t) => [t.id, t]))
  const stepOwner = new Map(trees.flatMap((t) => stepIds(t).map((s) => [s, t.id] as const)))
  // Every name means one thing: a second tree or named step with the same id would quietly hide the first.
  const names = [...trees.map((t) => t.id), ...trees.flatMap(stepIds)]
  const twice = names.filter((id, n) => names.indexOf(id) !== n)
  if (twice.length > 0) throw new Error(`Named twice: ${[...new Set(twice)].join(', ')}`)
  const done: Record<string, TreeResult<L>> = {}
  const busy = new Set<string>()
  const run = (id: string): TreeResult<L> => {
    if (done[id]) return done[id]
    const tree = byId.get(id)
    if (!tree) throw new Error(`Unknown tree: ${id}`)
    if (busy.has(id)) throw new Error(`Trees refer to each other in a loop: ${id}`)
    busy.add(id)
    const r = {
      ...evaluateChain(tree, values, (ref) => {
        const owner = stepOwner.get(ref)
        if (owner && !byId.has(ref)) return stepValue(run(owner), ref)
        const x = run(ref)
        return { ...resultOf(x), unit: x.unit, title: x.tree.title, symbol: x.tree.symbol, result: x as ChainResult<unknown> }
      }, ranges),
      tree,
    }
    busy.delete(id)
    done[id] = r
    return r
  }
  for (const t of trees) run(t.id)
  return done
}

/** A lookup for evaluateChain from evaluated trees. */
export const refsFrom =
  <L>(results: Record<string, TreeResult<L>>): RefLookup =>
  (id) => {
    const r = results[id]
    if (r) return { ...resultOf(r), unit: r.unit, title: r.tree.title, symbol: r.tree.symbol, result: r as ChainResult<unknown> }
    const owner = Object.values(results).find((t) => findStep(t, id))
    if (!owner) throw new Error(`Unknown tree: ${id}`)
    return stepValue(owner, id)
  }

/** Every input an evaluated calculation reads, through its branches, averages and the calculations it refers to. */
export function inputsUsed(r: ChainResult<unknown>, into: Set<string> = new Set()): Set<string> {
  for (const s of r.steps) {
    // Switched-off evidence counts as nothing, so it reads nothing.
    if (s.off) continue
    for (const id of s.inputs) into.add(id)
    for (const b of s.branches ?? []) if (!b.off) inputsUsed(b, into)
    if (s.inner) inputsUsed(s.inner, into)
    for (const x of [s.ref, s.parts?.centre.ref, s.parts?.sd.ref]) if (x?.result) inputsUsed(x.result, into)
  }
  return into
}

/** Ids of the calculations a chain refers to, through its branches and averages (not through those calculations). */
export function refsIn(c: Chain<unknown>, into: Set<string> = new Set()): Set<string> {
  const add = (o: Operand) => {
    if (typeof o === 'object' && 'ref' in o) into.add(o.ref)
  }
  for (const s of c.steps) {
    if (s.op === 'start') add(s.value)
    else if (s.op === 'normal') {
      add(s.centre)
      add(s.sd)
    } else if (s.op === 'sum' || s.op === 'product' || s.op === 'share') for (const b of s.branches) refsIn(b, into)
    else if (s.op === 'average') {
      if (s.of) refsIn(s.of, into)
    } else if ('by' in s) add(s.by)
  }
  return into
}
