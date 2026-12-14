import { describe, expect, it } from 'vitest'
import { evaluateTrees } from '@repo/calc'
import { treeNode, type ViewNode } from '@repo/calc-view'
import { valuesOf } from './bayes'
import { handoverModel as m } from './handover'

/** Every node of a drawing, the root first. */
const nodes = (n: ViewNode): ViewNode[] => [n, ...n.inputs.flatMap(nodes)]

describe('no card only passes a value on', () => {
  const trees = evaluateTrees((m.facts ?? []).flatMap((s) => s.trees), valuesOf(m))
  const drawn = Object.values(trees).map((r) => treeNode(r, { label: (l) => String(l), format: (x) => String(x) }))

  it('draws the shared calculations', () => expect(drawn.length).toBeGreaterThan(5))

  it('names a calculation on its last step: every node with inputs shows the operation that works its value out', () => {
    // A card with one input and no operation would only repeat that input's value (a title card around a chain).
    const found = drawn.flatMap(nodes).filter((n) => n.inputs.length > 0 && (n.card.corner === undefined || n.card.corner === null))
    expect(found.map((n) => n.key)).toEqual([])
  })
})
