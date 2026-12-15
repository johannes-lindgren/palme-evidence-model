import type { Values } from './types'

/** A scenario the user made by changing an input: kept in this browser (IndexedDB), named "Custom n". */
export interface CustomScenario {
  id: string
  /** Its number in "Custom n"; the word itself is shown in the language of the page. */
  n: number
  /** Only the inputs that differ from the defaults; the rest keep their default. */
  values: Partial<Values>
  /** Evidence switched off (counted as ×1). */
  off?: string[]
}

/**
 * Whether a saved scenario still fits the model: every parameter it sets and everything it switches off must still
 * exist. The model may have changed since it was saved; part of a scenario would be another scenario, so one that
 * does not fit is not loaded. A parameter added since is no obstacle: it has its default. A value outside its range
 * is none either: the page marks it, as when it is typed.
 */
export function fitsModel(s: CustomScenario, defaults: Values, switches: ReadonlySet<string>): boolean {
  if (!s.values || typeof s.values !== 'object') return false
  if (s.off !== undefined && !Array.isArray(s.off)) return false
  return Object.entries(s.values).every(([id, x]) => Object.hasOwn(defaults, id) && typeof x === 'number') && (s.off ?? []).every((id) => switches.has(id))
}

const DB = 'palme-bayes'
const STORE = 'scenarios'
/** Where scenarios saved with the old "Save as…" button were kept. */
const OLD_KEY = 'palme-bayes-presets'

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' })
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

function run<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const req = f(db.transaction(STORE, mode).objectStore(STORE))
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => reject(req.error)
      }),
  )
}

/** Every custom scenario, oldest first. Scenarios saved under the old button are moved over once. */
export async function loadScenarios(): Promise<CustomScenario[]> {
  const raw = localStorage.getItem(OLD_KEY)
  if (raw) {
    const old = JSON.parse(raw) as { id: string; values: Partial<Values> }[]
    const have = await run('readonly', (s) => s.getAll() as IDBRequest<CustomScenario[]>)
    let n = Math.max(0, ...have.map((x) => x.n))
    for (const o of old) await saveScenario({ id: o.id, n: ++n, values: o.values })
    localStorage.removeItem(OLD_KEY)
  }
  const all = await run('readonly', (s) => s.getAll() as IDBRequest<CustomScenario[]>)
  return all.sort((a, b) => a.n - b.n)
}

/**
 * The saved scenarios together with what was changed here before they had loaded: a scenario changed here is kept as
 * it is here; a new one comes last, numbered after the saved ones when its number is taken ("Custom 2").
 */
export function mergeLoaded(loaded: CustomScenario[], here: CustomScenario[]): CustomScenario[] {
  const merged = loaded.map((s) => here.find((x) => x.id === s.id) ?? s)
  for (const s of here) {
    if (loaded.some((x) => x.id === s.id)) continue
    const taken = merged.some((x) => x.n === s.n)
    merged.push(taken ? { ...s, n: Math.max(...merged.map((x) => x.n)) + 1 } : s)
  }
  return merged
}

export const saveScenario = (s: CustomScenario) => run('readwrite', (store) => store.put(s)).then(() => undefined)

export const deleteScenario = (id: string) => run('readwrite', (store) => store.delete(id)).then(() => undefined)
