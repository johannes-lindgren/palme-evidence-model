import type { CalcTree, Chain, ChainResult, Operand, RefLookup, Step, StepResult, TreeResult, Unit } from './types'

type Values = Record<string, number>

const noRefs: RefLookup = (id) => {
  throw new Error(`Unknown tree: ${id}`)
}

function operand(o: Operand, values: Values, refs: RefLookup): { value: number; unit?: Unit; inputs: string[]; ref?: { title?: unknown; value: number; unit: Unit; oneMinus?: boolean; symbol?: string } } {
  if (typeof o === 'number') return { value: o, inputs: [] }
  if ('ref' in o) {
    const r = refs(o.ref)
    const value = o.oneMinus ? 1 - r.value : r.value
    return { value, unit: r.unit, inputs: [], ref: { title: r.title, value: r.value, unit: r.unit, oneMinus: o.oneMinus, symbol: r.symbol } }
  }
  const x = values[o.input] ?? NaN
  return { value: o.oneMinus ? 1 - x : x, inputs: [o.input] }
}

function apply(op: 'times' | 'divide' | 'plus' | 'minus', a: number, b: number): number {
  if (op === 'times') return a * b
  if (op === 'divide') return a / b
  if (op === 'plus') return a + b
  return a - b
}

/** Runs a chain top to bottom. A chain must begin with 'start' or 'sum'. */
export function evaluateChain<L>(chain: Chain<L>, values: Values, refs: RefLookup = noRefs): ChainResult<L> {
  const steps: StepResult<L>[] = []
  let value = NaN
  let unit: Unit = ''
  chain.steps.forEach((step: Step<L>, n) => {
    const show = step.show ?? []
    if (n === 0 && step.op !== 'start' && step.op !== 'sum') throw new Error('A chain must begin with start or sum')
    if (n > 0 && (step.op === 'start' || step.op === 'sum')) throw new Error('start and sum can only begin a chain')
    if (step.op === 'start') {
      const o = operand(step.value, values, refs)
      value = o.value
      unit = step.unit
      steps.push({ step, value, unit, operand: o.value, inputs: [...o.inputs, ...show], ref: o.ref as StepResult<L>['ref'] })
    } else if (step.op === 'sum') {
      const branches = step.branches.map((b) => evaluateChain(b, values, refs))
      value = branches.reduce((s, b) => s + b.value, 0)
      unit = step.unit ?? branches[0]?.unit ?? ''
      steps.push({ step, value, unit, inputs: show, branches })
    } else if (step.op === 'square') {
      value = value * value
      unit = step.unit ?? unit
      steps.push({ step, value, unit, inputs: show })
    } else if (step.op === 'sqrt') {
      value = Math.sqrt(value)
      unit = step.unit ?? unit
      steps.push({ step, value, unit, inputs: show })
    } else if (step.op === 'reciprocal') {
      value = 1 / value
      unit = step.unit
      steps.push({ step, value, unit, inputs: show })
    } else {
      const o = operand(step.by, values, refs)
      value = apply(step.op, value, o.value)
      unit = step.unit ?? unit
      steps.push({ step, value, unit, operand: o.value, inputs: [...o.inputs, ...show], ref: o.ref as StepResult<L>['ref'] })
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
const stepIds = <L>(c: Chain<L>): string[] => c.steps.flatMap((s) => [...(s.id ? [s.id] : []), ...(s.op === 'sum' ? s.branches.flatMap(stepIds) : [])])

/** The value after a named step of an evaluated tree, for use as a ref. */
function stepValue<L>(r: ChainResult<L>, id: string) {
  const s = findStep(r, id)!
  return { value: s.value, unit: s.unit, title: s.step.title }
}

/** Runs every tree; a tree can use another's result, or a named step's value, through { ref: id }. Cycles are an error. */
export function evaluateTrees<L>(trees: CalcTree<L>[], values: Values): Record<string, TreeResult<L>> {
  const byId = new Map(trees.map((t) => [t.id, t]))
  const stepOwner = new Map(trees.flatMap((t) => stepIds(t).map((s) => [s, t.id] as const)))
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
        return { value: x.value, unit: x.unit, title: x.tree.title, symbol: x.tree.symbol }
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
    if (r) return { value: r.value, unit: r.unit, title: r.tree.title, symbol: r.tree.symbol }
    const owner = Object.values(results).find((t) => findStep(t, id))
    if (!owner) throw new Error(`Unknown tree: ${id}`)
    return stepValue(owner, id)
  }
