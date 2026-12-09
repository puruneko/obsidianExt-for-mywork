import { describe, it, expect, vi } from 'vitest'
import { COMMAND_DEFS, hotkeyId } from '../../src/bridge/commands'
import { EDITOR_COMMANDS } from '../../src/obsidian/editor-commands'
import { registerCommands } from '../../src/obsidian/commands'

// TASK-85 AC4：cycle-check を押したとき、差し込みの中を考えた対象（commandTarget）に toggleDoneCommand を動かす（2026-11-30 に cycleCheckCommand から替えた）。
// 部品の toggleDoneCommand と commandTarget は差し替えて、「どの対象に動かしたか」だけを確かめる。
const { toggleSpy, targetView } = vi.hoisted(() => ({ toggleSpy: vi.fn((_view: unknown) => true), targetView: { tag: 'target' } }))

vi.mock('mywork-md-editor', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  toggleDoneCommand: () => toggleSpy,
}))
vi.mock('../../src/obsidian/nested-keys', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  commandTarget: () => targetView,
}))
// 読み込みで継承される Obsidian の名前（モーダル・ビューの基底など）を、何もしない class にそろえる（views-add-done.test.ts と同じ）
vi.mock('obsidian', async (importOriginal) => {
  const base = await importOriginal<Record<string, unknown>>()
  class StubClass {
    constructor(..._args: unknown[]) {}
  }
  const names = ['FuzzySuggestModal', 'ItemView', 'KeymapEventHandler', 'MarkdownRenderChild', 'MarkdownRenderer', 'Menu', 'MenuItem', 'Modal', 'PluginSettingTab', 'Scope', 'Setting', 'SuggestModal', 'TFolder', 'ToggleComponent']
  const out: Record<string, unknown> = { ...base }
  for (const n of names) if (!(n in out)) out[n] = StubClass
  return out
})

describe('コマンドの表（doc-20 の 1.3）', () => {
  it('id と名前に重なりがない', () => {
    expect(new Set(COMMAND_DEFS.map((d) => d.id)).size).toBe(COMMAND_DEFS.length)
    expect(new Set(COMMAND_DEFS.map((d) => d.name)).size).toBe(COMMAND_DEFS.length)
  })

  it('AC3（TASK-136）：ピックアップの一覧を開く（open-pickup）は名前「ピックアップの一覧を開く」・scope app・ホットキーなし', () => {
    const def = COMMAND_DEFS.find((d) => d.id === 'open-pickup')
    expect(def).toMatchObject({ name: 'ピックアップの一覧を開く', scope: 'app' })
    expect(def!.hotkey).toBeUndefined()
  })

  it('AC3（TASK-125）：通知の一覧を開く（open-inbox）は名前「通知の一覧を開く」・scope app・ホットキーなし', () => {
    const def = COMMAND_DEFS.find((d) => d.id === 'open-inbox')
    expect(def).toMatchObject({ name: '通知の一覧を開く', scope: 'app' })
    expect(def!.hotkey).toBeUndefined()
  })

  it('既定のキーが、mywork のコマンドの間でぶつかっていない', () => {
    const keys = COMMAND_DEFS.filter((d) => d.hotkey).map((d) => hotkeyId(d.hotkey!))
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('TASK-139：会議を始める（start-meeting・Alt+M）は廃止。定義・名前・Alt+m のキーがない', () => {
    expect(COMMAND_DEFS.some((d) => d.id === 'start-meeting')).toBe(false)
    expect(COMMAND_DEFS.some((d) => d.name === '会議を始める')).toBe(false)
    expect(COMMAND_DEFS.filter((d) => d.hotkey && hotkeyId(d.hotkey) === 'Alt+m')).toHaveLength(0)
  })

  it('表のキー（Alt+P・B・J・T・1〜4・S・Shift+S・K、Ctrl+Shift+M）が付いている', () => {
    const byId = Object.fromEntries(COMMAND_DEFS.map((d) => [d.id, d.hotkey ? hotkeyId(d.hotkey) : null]))
    expect(byId['open-property-panel']).toBe('Alt+p')
    expect(byId['open-board']).toBe('Alt+b')
    expect(byId['project-jump']).toBe('Alt+j')
    expect(byId['start-meeting']).toBeUndefined()
    expect(byId['toggle-list-task']).toBe('Alt+t')
    expect(['lens-all', 'lens-headings', 'lens-tasks', 'lens-focus'].map((i) => byId[i])).toEqual(['Alt+1', 'Alt+2', 'Alt+3', 'Alt+4'])
    expect(byId['state-next']).toBe('Alt+c')
    expect(byId['state-prev']).toBe('Alt+Shift+c')
    expect(byId['cycle-check']).toBe('Alt+x')
    expect(byId['keyword-suggest']).toBeUndefined()
    expect(byId['toggle-meta-lines']).toBe('Ctrl+Shift+m')
  })

  it('AC1（TASK-66）：補助・候補・ソースモードの 3 つが、エディタのコマンドで、キーは Space（キーの値は空白の文字）', () => {
    const byId = Object.fromEntries(COMMAND_DEFS.map((d) => [d.id, d]))
    expect(byId['open-helper']).toMatchObject({ scope: 'editor', hotkey: { modifiers: ['Ctrl', 'Shift'], key: ' ' } })
    expect(byId['open-suggest']).toMatchObject({ scope: 'editor', hotkey: { modifiers: ['Ctrl'], key: ' ' } })
    expect(byId['toggle-source-mode']).toMatchObject({ scope: 'editor', hotkey: { modifiers: ['Alt'], key: 'q' } })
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

  it('TASK-85 AC2：EDITOR_COMMANDS["cycle-check"] があり、関数である', () => {
    expect(typeof EDITOR_COMMANDS['cycle-check']).toBe('function')
  })
})

describe('TASK-85 AC4：registerCommands の cycle-check', () => {
  it('editorCheckCallback は、押したときだけ commandTarget(cm) に対して cycle-check を動かす（checking では動かさない）。既定のキーは Alt+X（2026-12-09 に Alt+Q から）', () => {
    const added: Array<{ id: string; hotkeys?: Array<{ modifiers: string[]; key: string }>; editorCheckCallback?: (checking: boolean, editor: unknown) => boolean }> = []
    registerCommands({ addCommand: (c: (typeof added)[number]) => added.push(c) } as never)
    const cmd = added.find((c) => c.id === 'cycle-check')
    expect(cmd).toBeDefined()
    expect(cmd?.hotkeys).toEqual([{ modifiers: ['Alt'], key: 'x' }])

    const outer = { tag: 'outer' }
    const editor = { cm: outer }
    toggleSpy.mockClear()
    // 候補の確かめ（checking）では動かさない
    expect(cmd?.editorCheckCallback?.(true, editor)).toBe(true)
    expect(toggleSpy).not.toHaveBeenCalled()
    // 押したとき：外のエディタではなく、commandTarget が返した対象に動かす
    expect(cmd?.editorCheckCallback?.(false, editor)).toBe(true)
    expect(toggleSpy).toHaveBeenCalledTimes(1)
    expect(toggleSpy).toHaveBeenCalledWith(targetView)
    expect(toggleSpy.mock.calls[0][0]).not.toBe(outer)
  })

  it('TASK-113 AC1：cycle-check の名前は「完了を切り替える（完了 ↔ まだ）」で、キーは Alt+x（2026-12-09 に Alt+q から）', () => {
    const def = COMMAND_DEFS.find((d) => d.id === 'cycle-check')
    expect(def?.name).toBe('完了を切り替える（完了 ↔ まだ）')
    expect(def?.hotkey && hotkeyId(def.hotkey)).toBe('Alt+x')
  })

  it('TASK-151：COMMAND_DEFS の全 hotkey の hotkeyId に重複がない', () => {
    const ids = COMMAND_DEFS.filter((d) => d.hotkey).map((d) => hotkeyId(d.hotkey!))
    expect(new Set(ids).size).toBe(ids.length)
  })
})
