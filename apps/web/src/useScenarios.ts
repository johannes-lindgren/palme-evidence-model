import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { deleteScenario, fitsModel, loadScenarios, mergeLoaded, saveScenario, type CustomScenario } from './model/scenarioStore'
import type { Preset, Values } from './model/types'

const NONE: ReadonlySet<string> = new Set()

/**
 * The parameters' values and which evidence is switched off, as a scenario. A built-in scenario is never changed:
 * changing a value or a switch while one is picked starts a new custom scenario from it, which is picked and saved;
 * later changes update that one. A saved one that no longer fits the model (see fitsModel) stays in the list, but
 * cannot be picked. `switches`: the ids of all that can be switched off.
 */
export function useScenarios(builtIn: Preset[], defaults: Values, switches: ReadonlySet<string>) {
  const full = (v: Partial<Values>): Values => ({ ...defaults, ...v }) as Values
  const [custom, setCustom] = useState<CustomScenario[]>([])
  const [current, setCurrent] = useState(builtIn[0].id)
  const [values, setValues] = useState<Values>(() => full(builtIn[0].values))
  const [off, setOff] = useState<ReadonlySet<string>>(NONE)
  // The latest state, for changes that come in before a render.
  const state = useRef({ custom, current, values, off })
  useLayoutEffect(() => {
    state.current = { custom, current, values, off }
  })

  // Deleted here: not brought back by a load that was already on its way.
  const deleted = useRef(new Set<string>())

  useEffect(() => {
    loadScenarios()
      .then((loaded) => {
        // Changes made before this are kept: the picked scenario stays in the list.
        const here = state.current.custom
        const list = mergeLoaded(loaded.filter((s) => !deleted.current.has(s.id)), here)
        setCustom(list)
        state.current = { ...state.current, custom: list }
        for (const s of list) if (here.some((x) => x.id === s.id && x.n !== s.n)) saveScenario(s).catch(() => undefined)
      })
      .catch(() => undefined)
  }, [])

  const fits = (c: CustomScenario) => fitsModel(c, defaults, switches)

  const select = (id: string) => {
    const b = builtIn.find((p) => p.id === id)
    const c = state.current.custom.find((x) => x.id === id)
    if (!b && !(c && fits(c))) return
    const v = full((b ?? c)!.values)
    const o: ReadonlySet<string> = c?.off ? new Set(c.off) : NONE
    setCurrent(id)
    setValues(v)
    setOff(o)
    state.current = { ...state.current, current: id, values: v, off: o }
  }

  /** Puts the new values and switches in the current custom scenario, or in a new one if a built-in is picked. */
  const change = (next: Values, nextOff: ReadonlySet<string>) => {
    const { custom, current } = state.current
    const changed = Object.fromEntries(Object.keys(next).filter((k) => !Object.is(next[k], defaults[k])).map((k) => [k, next[k]])) as Partial<Values>
    const mine = custom.find((c) => c.id === current)
    const fields = { values: changed, off: [...nextOff] }
    const s: CustomScenario = mine ? { ...mine, ...fields } : { id: `custom-${Date.now()}`, n: Math.max(0, ...custom.map((c) => c.n)) + 1, ...fields }
    const list = mine ? custom.map((c) => (c.id === s.id ? s : c)) : [...custom, s]
    setValues(next)
    setOff(nextOff)
    setCustom(list)
    setCurrent(s.id)
    state.current = { custom: list, current: s.id, values: next, off: nextOff }
    saveScenario(s).catch(() => undefined)
  }

  const setValue = (id: string, x: number) => change({ ...state.current.values, [id]: x }, state.current.off)

  /** Switches pieces of evidence off (×1) or back on. */
  const switchOff = (ids: string[], isOff: boolean) => {
    const next = new Set(state.current.off)
    for (const id of ids) {
      if (isOff) next.add(id)
      else next.delete(id)
    }
    change(state.current.values, next)
  }
  const toggle = (id: string) => switchOff([id], !state.current.off.has(id))

  const remove = (id: string) => {
    deleted.current.add(id)
    const list = state.current.custom.filter((c) => c.id !== id)
    setCustom(list)
    state.current = { ...state.current, custom: list }
    if (state.current.current === id) select(builtIn[0].id)
    deleteScenario(id).catch(() => undefined)
  }

  return { values, setValue, off, toggle, switchOff, custom, fits, current, select, remove }
}
