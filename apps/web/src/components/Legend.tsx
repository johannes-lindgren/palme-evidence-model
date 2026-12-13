import { ValueLegend } from '@repo/calc-view'
import { useI18n } from '../i18n'

/** Above a tree: the grey pill is what a box does to the number, the outlined badge the number that comes out. */
export default function Legend() {
  const { ui, f } = useI18n()
  return <ValueLegend op={{ example: f.factor(20), text: ui.legendOp }} value={{ example: f.chance(0.001), text: ui.legendValue }} />
}
