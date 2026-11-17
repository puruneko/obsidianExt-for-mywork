import { describe, it, expect } from 'vitest'
import { isSourceState } from '../../src/features/source-mode'

describe('isSourceState（AC1：MarkdownView の state からソースモードを決める）', () => {
  it('source が true のとき、ソースモード', () => {
    expect(isSourceState({ mode: 'source', source: true })).toBe(true)
  })

  it('mode が source でも source が false なら、ライブプレビュー', () => {
    expect(isSourceState({ mode: 'source', source: false })).toBe(false)
  })

  it('読むビュー（preview）は、ソースモードではない', () => {
    expect(isSourceState({ mode: 'preview', source: false })).toBe(false)
  })

  it('state がない・形が違うときは、ライブプレビュー（false）', () => {
    expect(isSourceState(undefined)).toBe(false)
    expect(isSourceState(null)).toBe(false)
    expect(isSourceState({})).toBe(false)
    expect(isSourceState('source')).toBe(false)
    expect(isSourceState({ source: 'true' })).toBe(false)
  })
})
