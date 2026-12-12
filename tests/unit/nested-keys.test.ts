import { describe, it, expect } from 'vitest'
import { COMMAND_DEFS } from '../../src/bridge/commands'
import { cmKeyOf, matchesHotkey, nestedBindings, nestedKeymap } from '../../src/obsidian/nested-keys'
import { EDITOR_COMMANDS } from '../../src/obsidian/editor-commands'

describe('nested-keys：差し込みの中のエディタに入れるキー', () => {
  const bindings = nestedBindings()

  it('TASK-4 のキーの表の、エディタの中のコマンドの既定のキーを、すべて持つ（ソースモードの切り替えは除く。TASK-66）', () => {
    // ソースモードの切り替えは、差し込みの中の小さなエディタのキーにしない（Obsidian の画面のモードを切り替えるため）
    const expected = COMMAND_DEFS.filter((d) => d.scope === 'editor' && d.hotkey && d.id !== 'toggle-source-mode').map((d) => d.id)
    expect(bindings.map((b) => b.id)).toEqual(expected)
    // 表にある 12 個：Alt+P・Alt+T・Alt+1〜4・Alt+C・Alt+Shift+C・Alt+X・Ctrl+Shift+Space・Ctrl+Space・Ctrl+Shift+M
    expect(expected).toEqual([
      'open-property-panel',
      'toggle-list-task',
      'lens-all',
      'lens-headings',
      'lens-tasks',
      'lens-focus',
      'state-next',
      'state-prev',
      'cycle-check',
      'open-helper',
      'open-suggest',
      'toggle-meta-lines',
    ])
  })

  it('AC2: 中のキーの id は、COMMAND_DEFS のエディタのコマンドで既定のキーがあり EDITOR_COMMANDS にあるものと一致する（定義から導く。M26 のあとも）', () => {
    // 期待の一覧（上の it）とは別に、定義から導く。Obsidian のコマンドの対応が、中のキーで 1 対 1 になっていることを固定する
    const derived = COMMAND_DEFS.filter((d) => d.scope === 'editor' && d.hotkey && d.id in EDITOR_COMMANDS).map((d) => d.id)
    expect(bindings.map((b) => b.id)).toEqual(derived)
    expect(derived).not.toContain('toggle-source-mode')
  })

  it('キーは CodeMirror の書き方（Alt-p・Alt-t・Alt-1〜4・Alt-c・Alt-Shift-c・Alt-x・Ctrl-Shift-Space・Ctrl-Space・Ctrl-Shift-m）', () => {
    expect(Object.fromEntries(bindings.map((b) => [b.id, b.key]))).toEqual({
      'open-property-panel': 'Alt-p',
      'toggle-list-task': 'Alt-t',
      'lens-all': 'Alt-1',
      'lens-headings': 'Alt-2',
      'lens-tasks': 'Alt-3',
      'lens-focus': 'Alt-4',
      'state-next': 'Alt-c',
      'state-prev': 'Alt-Shift-c',
      'cycle-check': 'Alt-x',
      'open-helper': 'Ctrl-Shift-Space',
      'open-suggest': 'Ctrl-Space',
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

  it('matchesHotkey：修飾キーが過不足なく一致し、Mod は Ctrl か Cmd。Space は空白', () => {
    const ev = (key: string, m: Partial<Record<'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey', boolean>> = {}) => ({ key, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...m })
    expect(matchesHotkey(ev(' ', { ctrlKey: true }), { modifiers: ['Ctrl'], key: ' ' })).toBe(true)
    expect(matchesHotkey(ev(' ', { ctrlKey: true, shiftKey: true }), { modifiers: ['Ctrl'], key: ' ' })).toBe(false)
    // iPad などで変えたキー（Alt+Space）
    expect(matchesHotkey(ev(' ', { altKey: true }), { modifiers: ['Alt'], key: 'Space' })).toBe(true)
    expect(matchesHotkey(ev(' ', { ctrlKey: true }), { modifiers: ['Alt'], key: 'Space' })).toBe(false)
    expect(matchesHotkey(ev('k', { metaKey: true }), { modifiers: ['Mod'], key: 'K' })).toBe(true)
    expect(matchesHotkey(ev('k', { ctrlKey: true }), { modifiers: ['Mod'], key: 'k' })).toBe(true)
    expect(matchesHotkey(ev('k'), { modifiers: ['Mod'], key: 'k' })).toBe(false)
  })

  it('nestedKeymap（設定を引く形）も拡張を返す', () => {
    expect(nestedKeymap(() => [])).toBeDefined()
  })
})
