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

export const saveScenario = (s: CustomScenario) => run('readwrite', (store) => store.put(s)).then(() => undefined)

export const deleteScenario = (id: string) => run('readwrite', (store) => store.delete(id)).then(() => undefined)
