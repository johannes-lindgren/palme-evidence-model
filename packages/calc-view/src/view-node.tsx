import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Box } from '@mui/material'
import { Fork } from './Fork'
import { InputsArrow, type InputsToggle } from './InputsButton'
import { ExpandAllContext, TreeNode } from './node'
import { DEF_ATTR, showBox } from './jump'
import { Connector, NestRoot } from './parts'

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
  /** The value is a number you can type in: `out` is its field. */
  editable?: boolean
  /** It closes (its inputs go) and switches to its formula. A step in a chain does not: its chain does. */
  folds: boolean
  /** Open at first. */
  startOpen: boolean
  /** It as one formula: its own switch, with or without inputs to fold. */
  formula?: ReactNode
  /** Its formula shows at first (a card opened on its own); everywhere else a reader switches it on. */
  startFormula?: boolean
  /**
   * The parameters that go straight into it, by id, in the order it reads them: not those of the boxes above it. Its
   * pencil lists these first, then those of each box above it (paramGroups).
   */
  params?: string[]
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
  /** Its on/off switch, top left. */
  leading?: ReactNode
  /** Its pencil, top right beside the boxes/formula switch. */
  edit?: ReactNode
  stacked?: boolean
  /** Clicking the card (not its inputs) opens it elsewhere, e.g. its evidence; label names it for that. */
  onClick?: () => void
  label?: string
  sx?: object
}

/**
 * A box's own controls, as an app gives them: its on/off switch (leading), and the pencil that opens it (edit). The
 * box places them, the switch in its top left corner and the pencil in its top right, beside the boxes/formula switch.
 */
export type CardControls = Pick<CardProps, 'leading' | 'edit'>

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

/** The node a card is drawn for. Its controls read it: a pencil opens this card, with every parameter it depends on. */
const CardNodeContext = createContext<ViewNode | undefined>(undefined)
export const useCardNode = (): ViewNode | undefined => useContext(CardNodeContext)

/** A card opened on its own (see OpenedCard): which node it is, and how to close it again. */
export interface Opened {
  key: string
  close?: () => void
}
const OpenedContext = createContext<Opened | undefined>(undefined)
/** The card opened on its own that this is drawn in, if any: its own pencil has nothing more to open, and a link out of it closes it. */
export const useOpenedCard = (): Opened | undefined => useContext(OpenedContext)

/**
 * Shows a box that a node is worked out from, for a link in the node's formula: the boxes on the way to it are opened
 * if they were closed, and the box is scrolled to and flashed. The box is named by the calculation it is (its `def`)
 * or by its key. False when no box above the node is named so, so the link can look for it elsewhere.
 */
const InputJumpContext = createContext<((id: string) => boolean) | undefined>(undefined)
/** How a link in a node's formula shows the box it names; undefined outside a node of the one drawing. */
export const useInputJump = () => useContext(InputJumpContext)

/**
 * The way from a node up to the box a link names: the boxes passed, the named one last. Usually it is one of the
 * node's own inputs; a formula that writes out an input's own formula (Bayes' rule: its weight as p times F) names an
 * input's input. The nearest is taken, an input before an input's input. Undefined when there is none.
 */
export function pathToInput(n: ViewNode, id: string): ViewNode[] | undefined {
  let level = n.inputs.map((x) => [x])
  while (level.length > 0) {
    const hit = level.find((p) => p[p.length - 1].def === id) ?? level.find((p) => p[p.length - 1].key === id)
    if (hit) return hit
    level = level.flatMap((p) => p[p.length - 1].inputs.map((x) => [...p, x]))
  }
  return undefined
}

/** Parameters that a node depends on, all going into the same box. */
export interface ParamGroup {
  /** The box they go straight into, on the way to the node; undefined: the node itself. */
  via?: ViewNode
  /** The titled box that one goes into, on the way to the node; undefined: the node itself. */
  into?: ViewNode
  /** Their ids, in the order the box reads them. */
  params: string[]
}

/**
 * Every parameter a node depends on, each once, by the box it goes straight into: first the node's own inputs, then
 * the boxes above it, the nearest first (a box at the same distance in the order it is drawn, left to right). A
 * parameter that goes into more than one box is listed with the nearest. A box with no title of its own has nothing
 * to be named by: what goes into it is listed with the nearest box above it that has one, or with the node itself.
 * Boxes with nothing new are left out. It reads the drawing, which is made from the calculation itself, box for box.
 */
export function paramGroups(n: ViewNode): ParamGroup[] {
  const groups: ParamGroup[] = [{ params: [] }]
  const seen = new Set<string>()
  const add = (g: ParamGroup, ids: readonly string[] | undefined) => {
    for (const id of ids ?? []) {
      if (seen.has(id)) continue
      seen.add(id)
      g.params.push(id)
    }
  }
  // A value that is given (it has no inputs) goes straight into the box it is drawn above; any other box is a step of
  // its own, visited a level further up.
  let level: { node: ViewNode; group: ParamGroup }[] = [{ node: n, group: groups[0] }]
  while (level.length > 0) {
    const next: typeof level = []
    for (const { node, group } of level) {
      add(group, node.params)
      for (const x of node.inputs) if (x.inputs.length === 0) add(group, x.params)
      for (const x of node.inputs) {
        if (x.inputs.length === 0) continue
        const named: ParamGroup = hasTitle(x) ? { via: x, into: group.via, params: [] } : group
        if (named !== group) groups.push(named)
        next.push({ node: x, group: named })
      }
    }
    level = next
  }
  return groups.filter((g) => g.params.length > 0)
}

const hasTitle = (n: ViewNode) => n.card.title !== undefined && n.card.title !== null && n.card.title !== false && n.card.title !== ''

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
  const open = folds.isOpen(n.key, n.startOpen)
  // The inputs as drawn: they slide open when shown, and stay drawn while they slide shut when hidden.
  const [drawnOpen, setDrawnOpen] = useState(open)
  const [slidIn, setSlidIn] = useState(false)
  if (open && !drawnOpen) {
    setDrawnOpen(true)
    setSlidIn(true)
  }
  const inputs = n.inputs.length > 0 && (!n.folds || open || drawnOpen)
  // An input asked for by a link in the formula: its box is looked up once it is drawn (the inputs may just have opened).
  const fork = useRef<HTMLDivElement>(null)
  const [asked, setAsked] = useState<string>()
  useEffect(() => {
    if (asked === undefined) return
    const box = [...(fork.current?.querySelectorAll('[data-node]') ?? [])].find((e) => e.getAttribute('data-node') === asked)
    if (box) showBox(box)
    setAsked(undefined)
  }, [asked])
  const showInput = (id: string): boolean => {
    const path = pathToInput(n, id)
    if (!path) return false
    // Every box on the way shows its inputs, so the named box is drawn.
    for (const x of [n, ...path.slice(0, -1)]) if (x.folds && !folds.isOpen(x.key, x.startOpen)) folds.toggle(x.key, true)
    setAsked(path[path.length - 1].key)
    return true
  }
  // The operator's chip is where the arrow comes in: from its inputs, open or folded (then from the button that shows
  // them), or from outside the drawing. With no arrow into the card, there is nothing for it to join; the formula
  // still shows the operation.
  const chip = n.inputs.length > 0 || n.arrowIn ? n.card.corner : undefined
  // A box whose inputs fold: the chevron on the arrow into it shows them (pointing up) and hides them again (down).
  const label = n.toggleLabel ?? ((x: boolean) => (x ? 'Hide the inputs' : 'Show the inputs'))
  const toggle: InputsToggle | undefined = n.inputs.length > 0 && n.folds ? { open, set: (x) => folds.toggle(n.key, x), label: label(open), of: n.key } : undefined
  const card = (
    <TreeNode
      {...n.card}
      corner={chip}
      nodeKey={n.key}
      {...(toggle && { inputsAbove: true, open })}
      {...(n.formula && {
        // A link in the formula to one of the node's inputs opens the inputs and goes to its box.
        formula: <InputJumpContext.Provider value={showInput}>{n.formula}</InputJumpContext.Provider>,
        asFormula: folds.isFormula(n.key, n.startFormula),
        onFormula: (x: boolean) => folds.setFormula(n.key, x),
        displayLabel: n.displayLabel,
      })}
    />
  )
  const drawn = inputs ? (
    <Fork
      branches={n.inputs.map((x) => ({ node: <NodeView key={x.key} n={x} />, out: x.out, between: x.between, error: x.error, editable: x.editable }))}
      weights={n.inputs.map((x) => nodeWidth(x, folds))}
      join={card}
      rootRef={fork}
      toggle={toggle}
      slide={toggle && { in: open, appear: slidIn, onExited: () => setDrawnOpen(false) }}
    />
  ) : toggle ? (
    // Folded: a short arrow into the card, the button that shows its inputs at its tail.
    <Box ref={fork} sx={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <InputsArrow toggle={toggle} error={passedOn(n)} />
      {card}
    </Box>
  ) : (
    card
  )
  // Its card's controls read the node (its inputs' cards read theirs: each node sets its own).
  const own = <CardNodeContext.Provider value={n}>{drawn}</CardNodeContext.Provider>
  return n.def ? (
    <Box {...{ [DEF_ATTR]: n.def }} sx={{ width: '100%', scrollMarginTop: 80 }}>
      {own}
    </Box>
  ) : (
    own
  )
}

/**
 * A node opened on its own, as its pencil does (the app puts it in a dialog): the same card, drawn by the same
 * drawing, so it has everything it has in its tree. Its formula shows at first and its inputs are folded: the card
 * itself, with what it is worked out from one click away. Its value is on the line out of it. Which boxes are open
 * here is kept apart from the tree it was opened from.
 */
export function OpenedCard({ node, onClose }: { node: ViewNode; /** Closes it: a link out of it (to where a value is defined) does. */ onClose?: () => void }) {
  const folds = useGraphFolds()
  // The full width is its own: its controls sit in its corners, not in a row above the title as in a narrow branch.
  const root: ViewNode = { ...node, card: { ...node.card, stacked: false }, startOpen: false, startFormula: true }
  return (
    <OpenedContext.Provider value={{ key: node.key, close: onClose }}>
      <NestRoot>
        <Box data-opened-card={node.key} sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <NodeTree root={root} folds={folds} />
          {/* Its value: on the line out of its card, with no arrow into nothing. */}
          {root.out !== undefined && root.out !== null && root.out !== false && <Connector label={root.out} head={false} between={root.between} error={root.error} editable={root.editable} />}
        </Box>
      </NestRoot>
    </OpenedContext.Provider>
  )
}
