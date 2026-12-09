import { describe, it, expect, vi } from 'vitest'
import { TFile } from 'obsidian'
import { EditorView } from '@codemirror/view'
import { focusedEmbeddedTarget } from '../../src/obsidian/embedded-commands'
import { createEmbeddedEditor, isEmbeddedEditor, releaseActiveEditorGuard } from '../../src/obsidian/embedded-editor'

const REQ = { path: '案件/a.md', text: '# a\n- 中\n', sourceMode: false }

/** 偽の埋め込み。showEditor で editMode（set・cm を持つ）を作る。元の save・requestSave は vault.modify を呼ぶ（止まっていることの確かめ用） */
function fakeEnv(opts: { throwOnShow?: boolean; noCm?: boolean } = {}) {
  const modify = vi.fn()
  const view = { destroy: vi.fn(), dispatch: vi.fn() }
  const embed: any = {
    editable: false,
    unload: vi.fn(),
    requestSave: () => modify('requestSave'),
    save: async () => modify('save'),
    showEditor() {
      if (opts.throwOnShow) throw new Error('壊れた')
      this.editMode = {
        set: vi.fn(),
        updateOptions: vi.fn(),
        editor: opts.noCm ? {} : { cm: view },
        requestSave: () => modify('editMode.requestSave'),
        save: async () => modify('editMode.save'),
      }
    },
  }
  const create = vi.fn(() => embed)
  const file = new TFile()
  const app: any = {
    embedRegistry: { embedByExtension: { md: create } },
    vault: { getAbstractFileByPath: (p: string) => (p === REQ.path ? file : null) },
  }
  return { app, embed, create, view, modify }
}

describe('createEmbeddedEditor（TASK-142）', () => {
  it('AC1：embedRegistry がない・md の作り手が関数でない・ファイルがないとき null（投げない）', () => {
    const c = document.createElement('div')
    const { app } = fakeEnv()
    expect(createEmbeddedEditor({ ...app, embedRegistry: undefined }, c, REQ)).toBeNull()
    expect(createEmbeddedEditor({ ...app, embedRegistry: { embedByExtension: { md: 1 } } }, c, REQ)).toBeNull()
    expect(createEmbeddedEditor({ ...app, embedRegistry: { embedByExtension: {} } }, c, REQ)).toBeNull()
    expect(createEmbeddedEditor(app, c, { ...REQ, path: 'ない.md' })).toBeNull()
  })

  it('AC2：作る途中で投げたら、unload して null を返す。編集欄が作れないときも null', () => {
    const c = document.createElement('div')
    const a = fakeEnv({ throwOnShow: true })
    expect(createEmbeddedEditor(a.app, c, REQ)).toBeNull()
    expect(a.embed.unload).toHaveBeenCalledTimes(1)
    const b = fakeEnv({ noCm: true })
    expect(createEmbeddedEditor(b.app, c, REQ)).toBeNull()
    expect(b.embed.unload).toHaveBeenCalledTimes(1)
  })

  it('AC3：正常なら view を返し、req.text を入れる。dispose は unload と view.destroy を 1 回ずつ。2 回呼んでも投げない', () => {
    const c = document.createElement('div')
    const { app, embed, view, create } = fakeEnv()
    const h = createEmbeddedEditor(app, c, REQ)!
    expect(h.view).toBe(view)
    expect(embed.editable).toBe(true)
    expect(embed.editMode.set).toHaveBeenCalledWith(REQ.text)
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ containerEl: c, linktext: REQ.path }), expect.any(TFile), '')
    h.dispose()
    h.dispose()
    expect(embed.unload).toHaveBeenCalledTimes(1)
    expect(view.destroy).toHaveBeenCalledTimes(1)
  })

  it('TASK-143 AC1：setSourceMode(true) で editMode.sourceMode が true・空の取引が 1 回。false で戻る', () => {
    const c = document.createElement('div')
    const { app, embed, view } = fakeEnv()
    const h = createEmbeddedEditor(app, c, REQ)!
    const before = view.dispatch.mock.calls.length // 印を足す取引
    h.setSourceMode!(true)
    expect(embed.editMode.sourceMode).toBe(true)
    expect(embed.editMode.updateOptions).toHaveBeenCalledTimes(1)
    expect(view.dispatch).toHaveBeenCalledTimes(before + 1)
    expect(view.dispatch).toHaveBeenLastCalledWith({})
    h.setSourceMode!(false)
    expect(embed.editMode.sourceMode).toBe(false)
    expect(view.dispatch).toHaveBeenCalledTimes(before + 2)
  })

  it('TASK-143 AC3：req.sourceMode が true なら、作った直後からソースモード。false ならライブプレビューのまま', () => {
    const c = document.createElement('div')
    const a = fakeEnv()
    createEmbeddedEditor(a.app, c, { ...REQ, sourceMode: true })
    expect(a.embed.editMode.sourceMode).toBe(true)
    const b = fakeEnv()
    createEmbeddedEditor(b.app, c, REQ)
    expect(b.embed.editMode.sourceMode).toBeUndefined()
  })

  it('TASK-144：作った埋め込みの editor・editMode・embed は isEmbeddedEditor で見分けられる（editor-change を索引に入れないため）', () => {
    const c = document.createElement('div')
    const { app, embed } = fakeEnv()
    createEmbeddedEditor(app, c, REQ)
    expect(isEmbeddedEditor(embed.editMode.editor)).toBe(true)
    expect(isEmbeddedEditor({}, embed.editMode)).toBe(true)
    expect(isEmbeddedEditor({ getValue: () => '' }, { file: 1 })).toBe(false)
    expect(isEmbeddedEditor(undefined, null)).toBe(false)
  })

  it('TASK-142 追加：埋め込みは workspace.activeEditor を取れない（作る途中・フォーカスのあと）。ほかのエディタの代入は通り、止めると元に戻る', () => {
    const c = document.createElement('div')
    const outer = { name: 'outer' }
    const workspace: { activeEditor: unknown } = { activeEditor: outer }
    const { app, embed } = fakeEnv()
    app.workspace = workspace
    // 作る途中で、埋め込みが自分を activeEditor にする（実機の動き）
    const show = embed.showEditor
    embed.showEditor = function (this: typeof embed) {
      show.call(this)
      workspace.activeEditor = this
    }
    createEmbeddedEditor(app, c, REQ)
    expect(workspace.activeEditor).toBe(outer)
    // フォーカスのあとの代入も捨てる
    workspace.activeEditor = embed
    expect(workspace.activeEditor).toBe(outer)
    workspace.activeEditor = embed.editMode
    expect(workspace.activeEditor).toBe(outer)
    // ほかのエディタ（外のメモへの切り替え）は通る
    const other = { name: 'other' }
    workspace.activeEditor = other
    expect(workspace.activeEditor).toBe(other)
    // 止めると、見張りが外れて、ふつうの代入に戻る
    releaseActiveEditorGuard(workspace)
    workspace.activeEditor = embed
    expect(workspace.activeEditor).toBe(embed)
  })

  it('TASK-152 AC5：作った中の view で focusedEmbeddedTarget が答える（相手は editMode.editor と editMode）', () => {
    const c = document.createElement('div')
    const { app, embed, view } = fakeEnv()
    createEmbeddedEditor(app, c, REQ)
    const inner = document.createElement('div')
    inner.className = 'cm-editor'
    vi.spyOn(EditorView, 'findFromDOM').mockImplementation((dom: HTMLElement) => (dom === inner ? (view as never) : null))
    expect(focusedEmbeddedTarget(inner)).toEqual({ editor: embed.editMode.editor, info: embed.editMode })
    vi.restoreAllMocks()
  })

  it('AC4：埋め込みの requestSave・save・editMode の保存を呼んでも、元のファイルへ書く処理（modify）は動かない', async () => {
    const c = document.createElement('div')
    const { app, embed, modify } = fakeEnv()
    createEmbeddedEditor(app, c, REQ)
    embed.requestSave()
    await embed.save()
    embed.editMode.requestSave()
    await embed.editMode.save()
    expect(modify).not.toHaveBeenCalled()
  })
})
