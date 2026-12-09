import { describe, it, expect, vi, afterEach } from 'vitest'
import { EditorView } from '@codemirror/view'
import { focusedEmbeddedTarget, installEmbeddedCommandRouter, rememberEmbeddedTarget } from '../../src/obsidian/embedded-commands'

afterEach(() => vi.restoreAllMocks())

/** 中のエディタ（.cm-editor を持つ要素）と、そこから引ける偽の view。外の要素は view を引けない */
function setup() {
  const view = {} as EditorView
  const editor = { name: '中の Editor' }
  const info = { name: '中の editMode' }
  rememberEmbeddedTarget(view, editor, info)
  const inner = document.createElement('div')
  inner.className = 'cm-editor'
  const focus = document.createElement('div')
  inner.appendChild(focus)
  const outerEl = document.createElement('div')
  outerEl.className = 'cm-editor'
  vi.spyOn(EditorView, 'findFromDOM').mockImplementation((dom: HTMLElement) => (dom === inner ? view : null))
  const original = vi.fn(() => true)
  const commands: { executeCommand: (cmd: any, evt?: unknown) => boolean } = { executeCommand: original }
  return { editor, info, focus, outerEl, original, commands }
}

describe('installEmbeddedCommandRouter（TASK-152）', () => {
  it('AC1：中にフォーカス・editorCheckCallback つき → 元を呼ばず、callback(false, 中の editor, 中の info) が 1 回・戻り値 true', () => {
    const s = setup()
    installEmbeddedCommandRouter(s.commands, () => s.focus)
    const cb = vi.fn((checking: boolean) => (checking ? true : undefined))
    const r = s.commands.executeCommand({ id: 'editor:toggle-checklist-status', editorCheckCallback: cb })
    expect(r).toBe(true)
    expect(s.original).not.toHaveBeenCalled()
    expect(cb).toHaveBeenCalledWith(true, s.editor, s.info)
    expect(cb).toHaveBeenCalledWith(false, s.editor, s.info)
    expect(cb.mock.calls.filter((c) => c[0] === false)).toHaveLength(1)
  })

  it('AC2：checking=true が false → どの callback も（false で）実行されず、元も呼ばれず、true', () => {
    const s = setup()
    installEmbeddedCommandRouter(s.commands, () => s.focus)
    const cb = vi.fn(() => false)
    expect(s.commands.executeCommand({ id: 'editor:x', editorCheckCallback: cb })).toBe(true)
    expect(cb.mock.calls.every((c) => (c as unknown as [boolean])[0] === true)).toBe(true)
    expect(s.original).not.toHaveBeenCalled()
  })

  it('AC2：editorCallback のみ → editorCallback(editor, info) が 1 回', () => {
    const s = setup()
    installEmbeddedCommandRouter(s.commands, () => s.focus)
    const cb = vi.fn()
    expect(s.commands.executeCommand({ id: 'editor:y', editorCallback: cb })).toBe(true)
    expect(cb).toHaveBeenCalledTimes(1)
    expect(cb).toHaveBeenCalledWith(s.editor, s.info)
    expect(s.original).not.toHaveBeenCalled()
  })

  it('AC3：外にフォーカス・mywork: の id・エディタのコマンドでないものは、元が 1 回だけ呼ばれる', () => {
    const s = setup()
    installEmbeddedCommandRouter(s.commands, () => s.focus)
    // mywork: の id（中にフォーカスでも元）
    s.commands.executeCommand({ id: 'mywork:cycle-check', editorCheckCallback: vi.fn(() => true) })
    expect(s.original).toHaveBeenCalledTimes(1)
    // エディタのコマンドでない
    s.commands.executeCommand({ id: 'app:open-settings' })
    expect(s.original).toHaveBeenCalledTimes(2)
    // 外にフォーカス
    const s2 = setup()
    installEmbeddedCommandRouter(s2.commands, () => s2.outerEl)
    const cb = vi.fn(() => true)
    s2.commands.executeCommand({ id: 'editor:z', editorCheckCallback: cb })
    expect(s2.original).toHaveBeenCalledTimes(1)
    expect(cb).not.toHaveBeenCalled()
  })

  it('AC4：戻す関数で元に戻る。2 回インストールしても二重にならず、2 回戻しても投げない', () => {
    const s = setup()
    const originalFn = s.commands.executeCommand
    const restore1 = installEmbeddedCommandRouter(s.commands, () => s.focus)
    const wrapped = s.commands.executeCommand
    expect(wrapped).not.toBe(originalFn)
    const restore2 = installEmbeddedCommandRouter(s.commands, () => s.focus)
    expect(s.commands.executeCommand).toBe(wrapped)
    restore1()
    expect(s.commands.executeCommand).toBe(originalFn)
    expect(() => {
      restore1()
      restore2()
    }).not.toThrow()
    expect(s.commands.executeCommand).toBe(originalFn)
  })

  it('AC4：commands が無い・executeCommand が関数でないときは何もせず投げない', () => {
    expect(() => installEmbeddedCommandRouter(undefined, () => null)()).not.toThrow()
    expect(() => installEmbeddedCommandRouter({ executeCommand: 1 }, () => null)()).not.toThrow()
  })

  it('callback が投げたら握りつぶさず console.error して false', () => {
    const s = setup()
    installEmbeddedCommandRouter(s.commands, () => s.focus)
    const err = vi.spyOn(console, 'error').mockImplementation(() => {})
    const r = s.commands.executeCommand({ id: 'editor:w', editorCallback: () => { throw new Error('x') } })
    expect(r).toBe(false)
    expect(err).toHaveBeenCalledTimes(1)
  })
})

describe('focusedEmbeddedTarget', () => {
  it('フォーカスがない・.cm-editor の外・覚えていない view は null', () => {
    const s = setup()
    expect(focusedEmbeddedTarget(null)).toBeNull()
    expect(focusedEmbeddedTarget(document.createElement('div'))).toBeNull()
    expect(focusedEmbeddedTarget(s.outerEl)).toBeNull()
    expect(focusedEmbeddedTarget(s.focus)).toEqual({ editor: s.editor, info: s.info })
  })
})
