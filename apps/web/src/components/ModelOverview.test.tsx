import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { I18nContext, makeI18n } from '../i18n'
import ModelOverview from './ModelOverview'

const draw = () =>
  renderToStaticMarkup(
    <I18nContext.Provider value={makeI18n('en', () => {})}>
      <ModelOverview />
    </I18nContext.Provider>,
  )

describe('how the model works', () => {
  it('shows the boxes’ own controls in its key: the switch, the inputs and the formula buttons', () => {
    const html = draw()
    const legend = html.slice(html.indexOf('data-calc-legend'), html.indexOf('</aside>'))
    expect(legend).toContain('data-button="evidence"')
    expect(legend).toContain('data-button="inputs"')
    expect(legend).toContain('data-button="formula"')
  })

  it('gives the demo evidence its on/off switch', () => {
    const html = draw()
    const demo = html.slice(html.indexOf('</aside>'))
    // Only Suspect A's evidence is in sight until "everyone else" is opened.
    expect(demo.match(/data-button="evidence"/g)?.length).toBe(1)
  })
})
