import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { deleteScenario, loadScenarios, saveScenario, type CustomScenario } from './model/scenarioStore'
import type { Preset, Values } from './model/types'

/**
 * The inputs' values, as a scenario. A built-in scenario is never changed: changing an input while one is
 * picked starts a new custom scenario from it, which is picked and saved; later changes update that one.
 */
export function useScenarios(builtIn: Preset[], defaults: Values) {
  const full = (v: Partial<Values>): Values => ({ ...defaults, ...v }) as Values
  const [custom, setCustom] = useState<CustomScenario[]>([])
  const [current, setCurrent] = useState(builtIn[0].id)
  const [values, setValues] = useState<Values>(() => full(builtIn[0].values))
  // The latest state, for changes that come in before a render.
  const state = useRef({ custom, current, values })
  useLayoutEffect(() => {
    state.current = { custom, current, values }
  })

  useEffect(() => {
    loadScenarios()
      .then(setCustom)
      .catch(() => undefined)
  }, [])

  const select = (id: string) => {
    const s = builtIn.find((p) => p.id === id) ?? state.current.custom.find((c) => c.id === id)
    if (!s) return
    setCurrent(id)
    setValues(full(s.values))
    state.current = { ...state.current, current: id, values: full(s.values) }
  }

  const setValue = (id: string, x: number) => {
    const { custom, current, values } = state.current
    const next = { ...values, [id]: x }
    const changed = Object.fromEntries(Object.keys(next).filter((k) => !Object.is(next[k], defaults[k])).map((k) => [k, next[k]])) as Partial<Values>
    const mine = custom.find((c) => c.id === current)
    const s: CustomScenario = mine ? { ...mine, values: changed } : { id: `custom-${Date.now()}`, n: Math.max(0, ...custom.map((c) => c.n)) + 1, values: changed }
    const list = mine ? custom.map((c) => (c.id === s.id ? s : c)) : [...custom, s]
    setValues(next)
    setCustom(list)
    setCurrent(s.id)
    state.current = { custom: list, current: s.id, values: next }
    saveScenario(s).catch(() => undefined)
  }

  const remove = (id: string) => {
    const list = state.current.custom.filter((c) => c.id !== id)
    setCustom(list)
    state.current = { ...state.current, custom: list }
    if (state.current.current === id) select(builtIn[0].id)
    deleteScenario(id).catch(() => undefined)
  }

  return { values, setValue, custom, current, select, remove }
}
