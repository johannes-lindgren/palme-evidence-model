import { createContext, useContext, useState, type ReactNode } from 'react'
import { Box } from '@mui/material'
import { Fork } from './Fork'
import { ExpandAllContext, TreeNode } from './node'
import { DEF_ATTR } from './jump'

/**
 * The one drawing of a calculation. Every calculation, a graph (a suspect's tree) or a chain of steps (a shared
 * calculation), is turned into these nodes first, and only NodeView draws them: a node's inputs side by side above its
 * card, each with its value on its arrow, joined in the card. Closed or shown as its formula, the card stands alone.
 * A chain is a node per step, each with the step before it as its one input. Nothing else lays out boxes, so a rule
 * of the layout holds everywhere at once.
 */
export interface ViewNode {
  /** Unique in the drawing: keeps whether it is open and whether it shows its formula. */
  key: string
  /** What its card shows: title, description, chip, body, controls (the shared box's props, less fold and formula). */
  card: CardProps
  /** Drawn above it, joined in its card. */
  inputs: ViewNode[]
  /** Its value, on the arrow out of it into the node it goes into. */
  out?: ReactNode
  /** It has no value but an error: its badge and the arrow out of it are red. */
  error?: boolean
  /** The value is worked out (an operation): its badge sits on the arrow, clear of the card. */
  between?: boolean
  /** It closes (its inputs go) and switches to its formula. A step in a chain does not: its chain does. */
  folds: boolean
  /** Open at first. */
  startOpen: boolean
  /** It as one formula: its own switch, with or without inputs to fold. */
  formula?: ReactNode
  /** Marks where a named calculation is defined, so others can link to it. */
  def?: string
  /** The words on its switch. */
  toggleLabel?: (open: boolean) => string
  displayLabel?: (formula: boolean) => string
  /** An arrow comes into it from outside the drawing (a calculation drawn as an operation on the value above it). */
  arrowIn?: boolean
}

/** Its error came from a box above it, rather than arising in it. */
export const passedOn = (n: Pick<ViewNode, 'inputs'>): boolean => n.inputs.some((x) => x.error)

/** The shared box's props that a node sets; fold and formula are NodeView's. */
export interface CardProps {
  title?: ReactNode
  description?: ReactNode
  links?: ReactNode
  corner?: ReactNode
  value?: boolean
  body?: ReactNode
  leading?: ReactNode
  /** The inputs come in beside its chip (an operator joining several), not onto it. */
  arrowsBeside?: boolean
  stacked?: boolean
  /** Clicking the card (not its inputs) opens it elsewhere, e.g. its evidence; label names it for that. */
  onClick?: () => void
  label?: string
  sx?: object
}

/**
 * A node named by what it stands for (a calculation, a piece of evidence): the same node, its card with the given
 * title, description, controls or body. No card is added around it, which would only pass its value on.
 */
export function named(n: ViewNode, card: Partial<CardProps>, rest: Partial<Omit<ViewNode, 'card' | 'inputs'>> = {}): ViewNode {
  const given = Object.fromEntries(Object.entries(card).filter(([, v]) => v !== undefined && v !== null && v !== false))
  return { ...n, ...rest, card: { ...n.card, ...given } }
}

/** Which nodes are open, and which show as a formula, by key. */
export interface GraphFolds {
  /** `byDefault`: until toggled. */
  isOpen: (id: string, byDefault?: boolean) => boolean
  toggle: (id: string, open: boolean) => void
  isFormula: (id: string, byDefault?: boolean) => boolean
  setFormula: (id: string, formula: boolean) => void
}

/** Keeps which nodes are open and which show as a formula, for a whole drawing, so a fork widens the branch that opens. */
export function useGraphFolds(): GraphFolds {
  const [open, setOpen] = useState<ReadonlyMap<string, boolean>>(new Map())
  const [formula, setFormula] = useState<ReadonlyMap<string, boolean>>(new Map())
  const all = useContext(ExpandAllContext)
  return {
    isOpen: (id, byDefault = false) => all || (open.get(id) ?? byDefault),
    toggle: (id, x) => setOpen((s) => new Map(s).set(id, x)),
    isFormula: (id, byDefault = false) => formula.get(id) ?? byDefault,
    setFormula: (id, x) => setFormula((s) => new Map(s).set(id, x)),
  }
}

const FoldsContext = createContext<GraphFolds | undefined>(undefined)

/** Whether a node's inputs are drawn: it has some, and they are shown (whether its formula shows or not). */
const showsInputs = (n: ViewNode, folds: GraphFolds) =>
  n.inputs.length > 0 && (!n.folds || folds.isOpen(n.key, n.startOpen))

/** How many branch widths a node takes in a fork: a card one, a node drawn with its inputs the sum of theirs. */
export function nodeWidth(n: ViewNode, folds: GraphFolds): number {
  return showsInputs(n, folds) ? Math.max(1, n.inputs.reduce((a, x) => a + nodeWidth(x, folds), 0)) : 1
}

/** A drawing of nodes: keeps their folds (or uses the caller's), then draws the root. */
export function NodeTree({ root, folds }: { root: ViewNode; folds?: GraphFolds }) {
  const own = useGraphFolds()
  const outer = useContext(FoldsContext)
  return (
    <FoldsContext.Provider value={folds ?? outer ?? own}>
      <NodeView n={root} />
    </FoldsContext.Provider>
  )
}

export function NodeView({ n }: { n: ViewNode }) {
  const folds = useContext(FoldsContext)!
  const inputs = showsInputs(n, folds)
  // The operator's chip is where the arrows come in: with no arrow into the card, there is nothing for it to join.
  // The formula still shows the operation.
  const chip = inputs || n.arrowIn ? n.card.corner : undefined
  const card = (
    <TreeNode
      {...n.card}
      corner={chip}
      nodeKey={n.key}
      arrowsBeside={!!n.card.arrowsBeside && inputs}
      {...(n.inputs.length > 0 &&
        n.folds && {
          inputsAbove: true,
          open: folds.isOpen(n.key, n.startOpen),
          onToggle: (x: boolean) => folds.toggle(n.key, x),
          toggleLabel: n.toggleLabel,
        })}
      {...(n.formula && {
        formula: n.formula,
        asFormula: folds.isFormula(n.key),
        onFormula: (x: boolean) => folds.setFormula(n.key, x),
        displayLabel: n.displayLabel,
      })}
    />
  )
  const drawn = inputs ? (
    <Fork
      branches={n.inputs.map((x) => ({ node: <NodeView key={x.key} n={x} />, out: x.out, between: x.between, error: x.error }))}
      weights={n.inputs.map((x) => nodeWidth(x, folds))}
      join={card}
    />
  ) : (
    card
  )
  return n.def ? (
    <Box {...{ [DEF_ATTR]: n.def }} sx={{ width: '100%', scrollMarginTop: 80 }}>
      {drawn}
    </Box>
  ) : (
    drawn
  )
}
