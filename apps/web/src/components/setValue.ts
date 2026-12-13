import { createContext } from 'react'

/**
 * Changes an input's value. Inside a provider, the input values written in the trees (in boxes and
 * under formulas) are small fields you can type in; without one they are plain text.
 */
export const SetValueContext = createContext<((id: string, x: number) => void) | undefined>(undefined)
