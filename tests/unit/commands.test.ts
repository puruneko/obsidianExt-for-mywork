import { describe, it, expect } from 'vitest'
import { COMMAND_DEFS, hotkeyId } from '../../src/bridge/commands'

describe('コマンドの表（doc-20 の 1.3）', () => {
  it('id と名前に重なりがない', () => {
    expect(new Set(COMMAND_DEFS.map((d) => d.id)).size).toBe(COMMAND_DEFS.length)
    expect(new Set(COMMAND_DEFS.map((d) => d.name)).size).toBe(COMMAND_DEFS.length)
  })

  it('既定のキーが、mywork のコマンドの間でぶつかっていない', () => {
    const keys = COMMAND_DEFS.filter((d) => d.hotkey).map((d) => hotkeyId(d.hotkey!))
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('表のキー（Alt+P・B・J・M・T・1〜4・S・Shift+S・K、Ctrl+Shift+M）が付いている', () => {
    const byId = Object.fromEntries(COMMAND_DEFS.map((d) => [d.id, d.hotkey ? hotkeyId(d.hotkey) : null]))
    expect(byId['open-property-panel']).toBe('Alt+p')
    expect(byId['open-board']).toBe('Alt+b')
    expect(byId['project-jump']).toBe('Alt+j')
    expect(byId['start-meeting']).toBe('Alt+m')
    expect(byId['toggle-list-task']).toBe('Alt+t')
    expect(['lens-all', 'lens-headings', 'lens-tasks', 'lens-focus'].map((i) => byId[i])).toEqual(['Alt+1', 'Alt+2', 'Alt+3', 'Alt+4'])
    expect(byId['state-next']).toBe('Alt+s')
    expect(byId['state-prev']).toBe('Alt+Shift+s')
    expect(byId['cycle-check']).toBe('Alt+q')
    expect(byId['keyword-suggest']).toBeUndefined()
    expect(byId['toggle-meta-lines']).toBe('Ctrl+Shift+m')
  })

  it('AC1（TASK-66）：補助・候補・ソースモードの 3 つが、エディタのコマンドで、キーは Space（キーの値は空白の文字）', () => {
    const byId = Object.fromEntries(COMMAND_DEFS.map((d) => [d.id, d]))
    expect(byId['open-helper']).toMatchObject({ scope: 'editor', hotkey: { modifiers: ['Ctrl', 'Shift'], key: ' ' } })
    expect(byId['open-suggest']).toMatchObject({ scope: 'editor', hotkey: { modifiers: ['Ctrl'], key: ' ' } })
    expect(byId['toggle-source-mode']).toMatchObject({ scope: 'editor', hotkey: { modifiers: ['Ctrl'], key: 'q' } })
    // Alt+K・Alt+Space・Ctrl+Alt+Space を持つコマンドはない（TASK-73）
    const ids = COMMAND_DEFS.filter((d) => d.hotkey).map((d) => hotkeyId(d.hotkey!))
    expect(ids).not.toContain('Alt+k')
    expect(ids).not.toContain('Alt+ ')
    expect(ids).not.toContain('Alt+Ctrl+ ')
  })

  it('キーのないコマンドは、新しい案件・テンプレート・差し込み・書き留める など', () => {
    const none = COMMAND_DEFS.filter((d) => !d.hotkey).map((d) => d.id)
    expect(none).toEqual(
      expect.arrayContaining(['new-project', 'insert-template', 'insert-include', 'quick-capture', 'normalize-style', 'insert-memo']),
    )
  })

  it('通知を追加・リマインドタスクを追加は、エディタのコマンドで、キーは付けない（TASK-56）', () => {
    const byId = Object.fromEntries(COMMAND_DEFS.map((d) => [d.id, d]))
    expect(byId['add-notify']).toMatchObject({ name: '通知を追加', scope: 'editor' })
    expect(byId['add-notify'].hotkey).toBeUndefined()
    expect(byId['add-reminder-task']).toMatchObject({ name: 'リマインドタスクを追加', scope: 'editor' })
    expect(byId['add-reminder-task'].hotkey).toBeUndefined()
  })

  it('hotkeyId は Mod を Ctrl として、修飾キーの順に関わらず同じ文字にする', () => {
    expect(hotkeyId({ modifiers: ['Shift', 'Mod'], key: 'M' })).toBe(hotkeyId({ modifiers: ['Ctrl', 'Shift'], key: 'm' }))
  })
})
