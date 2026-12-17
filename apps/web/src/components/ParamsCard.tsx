import type { ReactNode } from 'react'
import { NodeTree } from '@repo/calc-view'
import { EditParams } from './evidenceSwitch'

/**
 * The Parameters card: its title and description in the tree, and under them an outlined button with words (the
 * pencil every other box has in its corner), which opens the card with the parameters it depends on (here all that
 * the suspect's probability depends on, each going straight into it) under the scenario picker.
 */
export default function ParamsCard({ title, description, ids, scenario, body }: { title: string; description: string; ids: string[]; scenario?: ReactNode; /** Shown on the card itself, under the description. */ body?: ReactNode }) {
  return <NodeTree root={{ key: 'parameters', params: ids, card: { value: true, title, description, body, links: <EditParams ids={ids} title={title} scenario={scenario} big /> }, inputs: [], folds: false, startOpen: true }} />
}
