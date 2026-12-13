import { describe, expect, it } from 'vitest'
import { entry } from '../library'
import { handoverModel as model } from '../model/handover'
import { INPUT_WHO_KNOWS, OPEN_QUESTIONS } from './openQuestions'

describe('open questions', () => {
  const inputIds = new Set(model.inputs.map((i) => i.id))
  const itemIds = new Set(model.items.map((i) => i.id))
  it('refer only to inputs, evidence and sources that exist', () => {
    const missing = [
      ...OPEN_QUESTIONS.flatMap((q) => (q.inputs ?? []).filter((id) => !inputIds.has(id))),
      ...OPEN_QUESTIONS.flatMap((q) => (q.items ?? []).filter((id) => !itemIds.has(id))),
      ...OPEN_QUESTIONS.flatMap((q) => (q.refs ?? []).filter((id) => !entry(id))),
      ...Object.keys(INPUT_WHO_KNOWS).filter((id) => !inputIds.has(id)),
    ]
    expect(missing).toEqual([])
  })
})
