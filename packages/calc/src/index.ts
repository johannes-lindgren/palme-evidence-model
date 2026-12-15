/** Calculation trees: the model (types and evaluation). No React; the renderer is @repo/calc-view. */
export * from './types'
export { averagePoints, branchKey, evaluateChain, evaluateTrees, inlined, inputsUsed, normal, refsIn, offKey, refsFrom, totalOf } from './evaluate'
export { chipLatex, constantOf, countedShareLatex, formulaOf, symbolsFor, toLatex, variablesOf, varKey, type Expr, type LatexLeaves, type Var } from './formula'
export { applyOp, canSwitch, operatorOf, graphSymbols, graphExpr, opExpr, opLatex, evaluateGraph, findNode, graphNodes, type GraphNode, type GraphOp, type GraphResult } from './graph'
export { COMBINE_OPS, OPERATORS, STEP_IDENTITY, VECTOR_OPERATORS, VECTOR_OPS, type Combine, type Entry, type Operator, type OperandOp, type VectorOp, type VectorOperator } from './operators'
export { switchable } from './switchable'
export { scoped } from './scope'
export * from './resolve'
