/** Calculation trees: the model (types and evaluation). No React; the renderer is @repo/calc-view. */
export * from './types'
export { averagePoints, evaluateChain, evaluateTrees, normal, refsFrom } from './evaluate'
export { formulaOf, symbolsFor, toLatex, variablesOf, varKey, type Expr, type LatexLeaves, type Var } from './formula'
