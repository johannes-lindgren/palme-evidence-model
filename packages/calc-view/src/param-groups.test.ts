import { describe, expect, it } from 'vitest'
import { paramGroups, type ViewNode } from './view-node'

/**
 * What a box's pencil lists: every parameter the box depends on, each once, by the box it goes straight into. First
 * the box's own inputs, then the boxes above it, the nearest first.
 */

const node = (key: string, inputs: ViewNode[] = [], params: string[] = [], titled = true): ViewNode => ({
  key,
  card: { title: titled ? key : undefined },
  inputs,
  folds: inputs.length > 0,
  startOpen: true,
  params,
})
/** A parameter given in a box of its own: where the arrows end. */
const given = (id: string) => node(`input:${id}`, [], [id], false)
const shape = (n: ViewNode) => paramGroups(n).map((g) => [g.via?.key ?? '', g.params])

describe('paramGroups', () => {
  it('lists the parameters that go straight into the box first, in the order it reads them', () => {
    const n = node('root', [given('b'), node('step', [given('x')]), given('a')])
    expect(shape(n)).toEqual([
      ['', ['b', 'a']],
      ['step', ['x']],
    ])
  })

  it('then each box above it, the nearest first, left to right at the same distance', () => {
    const far = node('far', [given('z')])
    const n = node('root', [node('left', [far, given('l')]), node('right', [given('r')])])
    expect(shape(n)).toEqual([
      ['left', ['l']],
      ['right', ['r']],
      ['far', ['z']],
    ])
  })

  it('lists a parameter once, with the nearest box it goes into', () => {
    const n = node('root', [node('deep', [node('deeper', [given('shared')])]), node('near', [given('shared')])])
    expect(shape(n)).toEqual([['near', ['shared']]])
  })

  it('lists what goes into a box with no title with the nearest box above it that has one', () => {
    const untitled = node('plain', [given('p')], [], false)
    expect(shape(node('root', [node('named', [untitled])]))).toEqual([['named', ['p']]])
    // Straight under the box itself: with the box.
    expect(shape(node('root', [untitled]))).toEqual([['', ['p']]])
  })

  it('counts the parameters a box holds itself, and leaves out boxes with nothing new', () => {
    const n = node('root', [node('value', [], ['v']), node('same', [given('v')])], ['own'])
    expect(shape(n)).toEqual([['', ['own', 'v']]])
  })

  it('is empty for a box that depends on no parameter', () => {
    expect(paramGroups(node('root', [node('data', [], [], false)]))).toEqual([])
  })
})
