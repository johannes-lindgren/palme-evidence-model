// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CustomScenario } from './model/scenarioStore'
import { fitsModel, mergeLoaded } from './model/scenarioStore'
import { useScenarios } from './useScenarios'

/** The saved scenarios, in memory, with a load that finishes when the test lets it. */
const store = vi.hoisted(() => ({ saved: new Map<string, unknown>(), finish: undefined as undefined | (() => void), hold: false }))
vi.mock('./model/scenarioStore', async (original) => ({
  ...(await original<typeof import('./model/scenarioStore')>()),
  loadScenarios: () => {
    const all = [...store.saved.values()] as CustomScenario[]
    if (!store.hold) return Promise.resolve(all)
    return new Promise<CustomScenario[]>((resolve) => (store.finish = () => resolve(all)))
  },
  saveScenario: (s: CustomScenario) => {
    store.saved.set(s.id, s)
    return Promise.resolve()
  },
  deleteScenario: (id: string) => {
    store.saved.delete(id)
    return Promise.resolve()
  },
}))

const builtIn = [{ id: 'realistic', name: 'Realistic', note: '', values: {} }]
const defaults = { share: 0.5, people: 100 }
const old: CustomScenario = { id: 'custom-old', n: 1, values: { people: 7 }, off: ['gun'] }
const start = () => renderHook(() => useScenarios(builtIn, defaults, new Set(['gun'])))
const settle = () => act(async () => {})

beforeEach(() => {
  store.saved.clear()
  store.hold = false
  store.finish = undefined
})
afterEach(cleanup)

describe('scenarios', () => {
  it('a change while a built-in one is picked starts a new one, picked and saved; the next change updates it', async () => {
    const { result } = start()
    await settle()
    act(() => result.current.setValue('share', 0.2))
    const id = result.current.current
    expect(id).not.toBe('realistic')
    expect(result.current.custom.map((c) => c.id)).toEqual([id])
    act(() => result.current.toggle('gun'))
    expect(result.current.current).toBe(id)
    expect(result.current.values).toEqual({ share: 0.2, people: 100 })
    // Only what differs from the defaults is saved.
    expect([...store.saved.values()]).toEqual([{ id, n: 1, values: { share: 0.2 }, off: ['gun'] }])
  })

  it('picked again after a reload, it has its values and its switches; the built-in one is untouched', async () => {
    store.saved.set(old.id, old)
    const { result } = start()
    await waitFor(() => expect(result.current.custom).toHaveLength(1))
    expect(result.current.values).toEqual(defaults)
    act(() => result.current.select(old.id))
    expect(result.current.values).toEqual({ share: 0.5, people: 7 })
    expect([...result.current.off]).toEqual(['gun'])
    act(() => result.current.select('realistic'))
    expect(result.current.values).toEqual(defaults)
    expect(result.current.off.size).toBe(0)
  })

  it('one that no longer fits the model stays in the list, is not loaded, and can be deleted', async () => {
    store.saved.set(old.id, { ...old, values: { people: 7, gone: 1 } })
    const { result } = start()
    await waitFor(() => expect(result.current.custom).toHaveLength(1))
    expect(result.current.fits(result.current.custom[0])).toBe(false)
    act(() => result.current.select(old.id))
    expect(result.current.current).toBe('realistic')
    expect(result.current.values).toEqual(defaults)
    expect(store.saved.size).toBe(1)
    act(() => result.current.remove(old.id))
    expect(store.saved.size).toBe(0)
  })

  it('deleted while picked, the built-in one is picked instead, and it is gone from the store', async () => {
    store.saved.set(old.id, old)
    const { result } = start()
    await waitFor(() => expect(result.current.custom).toHaveLength(1))
    act(() => result.current.select(old.id))
    act(() => result.current.remove(old.id))
    expect(result.current.current).toBe('realistic')
    expect(result.current.custom).toEqual([])
    expect(store.saved.size).toBe(0)
  })

  it('a change made before the saved ones have loaded is kept, picked, and numbered after them', async () => {
    store.saved.set(old.id, old)
    store.hold = true
    const { result } = start()
    act(() => result.current.setValue('share', 0.2))
    const id = result.current.current
    expect(result.current.custom.map((c) => [c.id, c.n])).toEqual([[id, 1]])
    await act(async () => store.finish!())
    expect(result.current.custom.map((c) => [c.id, c.n])).toEqual([[old.id, 1], [id, 2]])
    expect(result.current.current).toBe(id)
    expect(result.current.values.share).toBe(0.2)
    expect((store.saved.get(id) as CustomScenario).n).toBe(2)
    // And the next change still updates it.
    act(() => result.current.setValue('people', 3))
    expect(result.current.custom).toHaveLength(2)
  })

  it('one deleted before they have loaded does not come back', async () => {
    const { result, unmount } = start()
    await settle()
    act(() => result.current.setValue('share', 0.2))
    unmount()
    store.hold = true
    const again = start()
    const id = [...store.saved.keys()][0]
    act(() => again.result.current.remove(id))
    await act(async () => store.finish!())
    expect(again.result.current.custom).toEqual([])
  })
})

describe('fitsModel', () => {
  const fits = (x: object) => fitsModel({ id: 'a', n: 1, values: {}, ...x } as CustomScenario, defaults, new Set(['gun']))
  it('needs every parameter and switch it names to exist; a parameter it does not name is no obstacle', () => {
    expect(fits({})).toBe(true)
    expect(fits({ values: { share: 0.2 }, off: ['gun'] })).toBe(true)
    expect(fits({ values: { share: NaN } })).toBe(true)
    expect(fits({ values: { gone: 1 } })).toBe(false)
    expect(fits({ values: { toString: 1 } })).toBe(false)
    expect(fits({ off: ['gone'] })).toBe(false)
  })
  it('is false for data of another shape, without stopping the page', () => {
    for (const x of [{ values: undefined }, { values: null }, { values: { share: '0.2' } }, { off: 'gun' }]) expect(fits(x)).toBe(false)
  })
})

describe('mergeLoaded', () => {
  const s = (id: string, n: number, share = 0): CustomScenario => ({ id, n, values: { share } })
  it('keeps what is here of the same scenario, and numbers new ones after the taken ones', () => {
    expect(mergeLoaded([s('a', 1), s('b', 2)], [s('b', 2, 0.9), s('c', 1), s('d', 2)])).toEqual([s('a', 1), s('b', 2, 0.9), s('c', 3), s('d', 4)])
    expect(mergeLoaded([], [s('c', 1)])).toEqual([s('c', 1)])
    expect(mergeLoaded([s('a', 1)], [])).toEqual([s('a', 1)])
  })
})
