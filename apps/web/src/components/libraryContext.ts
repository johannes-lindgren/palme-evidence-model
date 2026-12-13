import { createContext, useContext, useState } from 'react'

/** Opens a library entry (write-up or source) in the library dialog, or the whole library with "all". */
export const OpenRefContext = createContext<(id: string) => void>(() => {})

export const useOpenRef = () => useContext(OpenRefContext)

/** State for the library dialog: a stack of opened entries, so Back returns to the previous one. */
export function useLibraryStack() {
  const [stack, setStack] = useState<string[]>([])
  return {
    stack,
    open: (id: string) => setStack((s) => (s[s.length - 1] === id ? s : [...s, id])),
    back: () => setStack((s) => s.slice(0, -1)),
    close: () => setStack([]),
  }
}
