import { betaQuantile } from '@repo/math'
import { OPERATORS, STEP_IDENTITY } from './operators'
import type { CalcTree, Chain, ChainResult, Operand, RefLookup, Step, StepResult, TreeResult, Unit, Vector } from './types'

type Values = Record<string, number>

const noRefs: RefLookup = (id) => {
  throw new Error(`Unknown tree: ${id}`)
}

function operand(o: Operand, values: Values, refs: RefLookup, each?: number): { value: number; unit?: Unit; inputs: string[]; ref?: { title?: unknown; value: number; unit: Unit; oneMinus?: boolean; symbol?: string; result?: ChainResult<unknown> } } {
  if (typeof o === 'number') return { value: o, inputs: [] }
  if ('constant' in o) return { value: o.constant, inputs: [] }
  if ('each' in o) {
    if (each === undefined) throw new Error('{ each: true } is only allowed inside an average')
    return { value: each, inputs: [] }
  }
  if ('ref' in o) {
    const r = refs(o.ref)
    const value = o.oneMinus ? 1 - r.value : r.value
    return { value, unit: r.unit, inputs: [], ref: { title: r.title, value: r.value, unit: r.unit, oneMinus: o.oneMinus, symbol: r.symbol, result: r.result } }
  }
  const x = values[o.input] ?? NaN
  return { value: o.oneMinus ? 1 - x : x, inputs: [o.input] }
}

function apply(op: 'times' | 'divide' | 'plus' | 'minus' | 'min' | 'max', a: number, b: number): number {
  if (op === 'min') return Math.min(a, b)
  if (op === 'max') return Math.max(a, b)
  if (op === 'times') return a * b
  if (op === 'divide') return a / b
  if (op === 'plus') return a + b
  return a - b
}

/** The bell curve at x: 1 at the centre ('fit'), or the density. */
export function normal(x: number, centre: number, sd: number, form: 'fit' | 'density' = 'fit'): number {
  const f = Math.exp(-0.5 * ((x - centre) / sd) ** 2)
  return form === 'fit' ? f : f / (sd * Math.sqrt(2 * Math.PI))
}

/** The points and weights an average runs over: keys weighted by their values, or the values, each once. */
export const averagePoints = <L>(v: Vector<L>): { x: number; w: number }[] =>
  v.key ? v.entries.map((e) => ({ x: e.key ?? NaN, w: e.value })) : v.entries.map((e) => ({ x: e.value, w: 1 }))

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
  return { ...b, value: OPERATORS[op].identity(0)!, off: true }
}

/**
 * Runs a chain top to bottom. A chain must begin with 'start', 'sum' or 'average'. A step can use the value
 * of an earlier named step of the same chain (or of an earlier branch) through { ref: id }. each is the
 * entry an average is at, for { each: true }.
 */
export function evaluateChain<L>(chain: Chain<L>, values: Values, refs: RefLookup = noRefs, each?: number, local: Map<string, StepResult<L>> = new Map()): ChainResult<L> {
  const outer = refs
  refs = (id) => {
    const s = local.get(id)
    return s ? { value: s.value, unit: s.unit, title: s.step.title, symbol: chain.symbols?.[id] } : outer(id)
  }
  const steps: StepResult<L>[] = []
  let value = NaN
  let unit: Unit = ''
  const push = (r: StepResult<L>) => {
    // Switched-off evidence counts as nothing: a start is 1, an operation leaves the value as it came in.
    if (r.step.evidence && values[offKey(r.step.evidence)] === 1) {
      const before = steps.at(-1)
      const first = begins(r.step.op)
      value = first ? 1 : before!.value
      unit = first ? r.unit : before!.unit
      r = { ...r, value, unit, off: true }
    }
    steps.push(r)
    if (r.step.id) local.set(r.step.id, r)
  }
  chain.steps.forEach((step: Step<L>, n) => {
    const show = step.show ?? []
    if (n === 0 && !begins(step.op)) throw new Error('A chain must begin with start, sum, average or beta')
    if (n > 0 && begins(step.op)) throw new Error('start, sum, average and beta can only begin a chain')
    if (step.op === 'beta') {
      const x = values[step.count] ?? NaN
      const total = values[totalOf(step.count)] ?? NaN
      const alpha = x + 1
      const beta = total - x + 1
      value = step.quantile === undefined ? alpha / (alpha + beta) : betaQuantile(step.quantile, alpha, beta)
      unit = step.unit ?? ''
      push({ step, value, unit, inputs: [step.count, ...show], beta: { alpha, beta } })
    } else if (step.op === 'average') {
      const points = averagePoints(step.over)
      const f = (x: number) => (step.of ? evaluateChain(step.of, values, refs, x).value : x)
      const total = points.reduce((s, p) => s + p.w, 0)
      value = points.reduce((s, p) => s + p.w * f(p.x), 0) / total
      unit = step.unit
      const inner = step.of && points.length > 0 ? evaluateChain(step.of, values, refs, points[0].x) : undefined
      push({ step, value, unit, inputs: [...new Set([...(inner?.steps.flatMap((x) => x.inputs) ?? []), ...show])], inner })
    } else if (step.op === 'normal') {
      const c = operand(step.centre, values, refs, each)
      const d = operand(step.sd, values, refs, each)
      value = normal(value, c.value, d.value, step.form)
      unit = step.unit ?? ''
      push({
        step,
        value,
        unit,
        inputs: [...c.inputs, ...d.inputs, ...show],
        parts: { centre: { value: c.value, ref: c.ref }, sd: { value: d.value, ref: d.ref } },
      })
    } else if (step.op === 'start') {
      const o = operand(step.value, values, refs, each)
      value = o.value
      unit = step.unit
      push({ step, value, unit, operand: o.value, inputs: [...o.inputs, ...show], ref: o.ref as StepResult<L>['ref'] })
    } else if (step.op === 'sum') {
      const branches = step.branches.map((b) => switchedBranch('sum', evaluateChain(b, values, refs, each, local), values))
      value = OPERATORS.sum.apply(branches.map((b) => (b.chain.negate ? -b.value : b.value)))
      unit = step.unit ?? branches[0]?.unit ?? ''
      push({ step, value, unit, inputs: show, branches })
    } else if (step.op === 'product') {
      const branches = step.branches.map((b) => switchedBranch('product', evaluateChain(b, values, refs, each, local), values))
      value = OPERATORS.product.apply(branches.map((b) => b.value))
      unit = step.unit ?? branches[0]?.unit ?? ''
      push({ step, value, unit, inputs: show, branches })
    } else if (step.op === 'share') {
      const branches = step.branches.map((b) => evaluateChain(b, values, refs, each, local))
      value = OPERATORS.share.apply(branches.map((b) => b.value))
      unit = step.unit ?? 'probability'
      push({ step, value, unit, inputs: show, branches })
    } else if (step.op === 'square') {
      value = value * value
      unit = step.unit ?? unit
      push({ step, value, unit, inputs: show })
    } else if (step.op === 'sqrt') {
      value = Math.sqrt(value)
      unit = step.unit ?? unit
      push({ step, value, unit, inputs: show })
    } else if (step.op === 'ifUnknown') {
      if (!Number.isFinite(value) || step.inputs.some((id) => !Number.isFinite(values[id] ?? NaN))) value = step.value
      unit = step.unit ?? unit
      push({ step, value, unit, inputs: [...step.inputs, ...show] })
    } else if (step.op === 'reciprocal') {
      value = 1 / value
      unit = step.unit
      push({ step, value, unit, inputs: show })
    } else {
      const o = operand(step.by, values, refs, each)
      // Its operand switched off: the operand is the step's identity, so the running value goes on as it came in.
      const off = typeof step.by === 'object' && 'ref' in step.by && values[offKey(step.by.ref)] === 1
      value = apply(step.op, value, off ? STEP_IDENTITY[step.op] : o.value)
      unit = step.unit ?? unit
      push({ step, value, unit, operand: off ? STEP_IDENTITY[step.op] : o.value, inputs: [...o.inputs, ...show], ref: o.ref as StepResult<L>['ref'], ...(off && { off: true }) })
    }
  })
  return { chain, steps, value, unit }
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
    if (s.step.id === id) return { chain: { ...r.chain, id, title: s.step.title, description: undefined, negate: undefined, steps: r.chain.steps.slice(0, n + 1) }, steps: r.steps.slice(0, n + 1), value: s.value, unit: s.unit }
    for (const b of s.branches ?? []) {
      const f = chainUpTo(b, id)
      if (f) return f
    }
  }
  return undefined
}

/** The value after a named step of an evaluated tree, for use as a ref, with the chain that works it out. */
function stepValue<L>(r: ChainResult<L>, id: string) {
  const s = findStep(r, id)!
  return { value: s.value, unit: s.unit, title: s.step.title, result: chainUpTo(r, id) as ChainResult<unknown> | undefined }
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

/** Runs every tree; a tree can use another's result, or a named step's value, through { ref: id }. Cycles are an error. */
export function evaluateTrees<L>(trees: CalcTree<L>[], values: Values): Record<string, TreeResult<L>> {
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
        return { value: x.value, unit: x.unit, title: x.tree.title, symbol: x.tree.symbol, result: x as ChainResult<unknown> }
      }),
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
    if (r) return { value: r.value, unit: r.unit, title: r.tree.title, symbol: r.tree.symbol, result: r as ChainResult<unknown> }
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
