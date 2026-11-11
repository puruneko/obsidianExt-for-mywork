import { describe, it, expect } from 'vitest'
import { COMMAND_DEFS } from '../../src/bridge/commands'
import { cmKeyOf, nestedBindings, nestedKeymap } from '../../src/obsidian/nested-keys'

describe('nested-keys：差し込みの中のエディタに入れるキー', () => {
  const bindings = nestedBindings()

  it('TASK-4 のキーの表の、エディタの中のコマンドの既定のキーを、すべて持つ', () => {
    const expected = COMMAND_DEFS.filter((d) => d.scope === 'editor' && d.hotkey).map((d) => d.id)
    expect(bindings.map((b) => b.id)).toEqual(expected)
    // 表にある 10 個：Alt+P・Alt+T・Alt+1〜4・Alt+S・Alt+Shift+S・Alt+K・Ctrl+Shift+M
    expect(expected).toEqual([
      'open-property-panel',
      'toggle-list-task',
      'lens-all',
      'lens-headings',
      'lens-tasks',
      'lens-focus',
      'state-next',
      'state-prev',
      'keyword-suggest',
      'toggle-meta-lines',
    ])
  })

  it('キーは CodeMirror の書き方（Alt-p・Alt-t・Alt-1〜4・Alt-s・Alt-Shift-s・Alt-k・Ctrl-Shift-m）', () => {
    expect(Object.fromEntries(bindings.map((b) => [b.id, b.key]))).toEqual({
      'open-property-panel': 'Alt-p',
      'toggle-list-task': 'Alt-t',
      'lens-all': 'Alt-1',
      'lens-headings': 'Alt-2',
      'lens-tasks': 'Alt-3',
      'lens-focus': 'Alt-4',
      'state-next': 'Alt-s',
      'state-prev': 'Alt-Shift-s',
      'keyword-suggest': 'Alt-k',
      'toggle-meta-lines': 'Ctrl-Shift-m',
    })
  })

  it('同じキーが 2 つの割り当てにならない。どの割り当ても関数を持つ', () => {
    expect(new Set(bindings.map((b) => b.key)).size).toBe(bindings.length)
    for (const b of bindings) expect(typeof b.run).toBe('function')
  })

  it('cmKeyOf は修飾キーを Ctrl・Alt・Shift・Mod の順にして `-` でつなぐ', () => {
    expect(cmKeyOf({ modifiers: ['Shift', 'Alt'], key: 's' })).toBe('Alt-Shift-s')
    expect(cmKeyOf({ modifiers: ['Mod'], key: 'k' })).toBe('Mod-k')
  })

  it('nestedKeymap は拡張を返す', () => {
    expect(nestedKeymap()).toBeDefined()
  })
})
