import { TFile, type App } from 'obsidian'
import type { EditorView } from '@codemirror/view'
import type { EmbeddedEditorHandle, EmbeddedEditorRequest } from 'mywork-md-editor'

// 差し込みの中の編集欄を、Obsidian の埋め込みエディタ（app.embedRegistry の md の埋め込み）で出す（M94・TASK-142）。
// embedRegistry は Obsidian の非公開の仕組み。無い・形が違うときは null を返し、markdownEditor 自前の中のエディタに戻る。
// 実機で確かめた手順（doc-34）：showEditor() は同期で editMode と CodeMirror を作る。loadFile() は呼ばない
// （あとから元のファイルの全文で上書きされるため）。保存は止める（元のファイルへの書き戻しは markdownEditor の syncWithSource が範囲だけを書く）。

/** 埋め込みの、使う分だけの形（非公開なので、形はここで決めて、足りなければ null に倒す） */
interface EmbedLike {
  editable: boolean
  requestSave: () => void
  save: () => unknown
  showEditor: () => void
  unload?: () => void
  editMode?: {
    set: (text: string) => void
    editor?: { cm?: EditorView }
    requestSave?: () => void
    save?: () => unknown
    sourceMode?: boolean
  }
}

const noop = (): void => {}

/** 作った埋め込みを片づける（投げない）。unload は埋め込みの DOM と購読を外す */
function release(embed: EmbedLike | undefined, view: EditorView | undefined): void {
  try {
    embed?.unload?.()
  } catch {
    // 片づけの失敗は無視する
  }
  try {
    view?.destroy()
  } catch {
    // すでに壊れている
  }
}

/**
 * 埋め込みエディタを container の中に作る。作れない（非公開 API がない・ファイルがない・作る途中で投げた）ときは null。
 * 返す view は、Obsidian の中の CodeMirror の EditorView。dispose は 1 回だけ、unload → view.destroy()。
 */
export function createEmbeddedEditor(app: App, container: HTMLElement, req: EmbeddedEditorRequest): EmbeddedEditorHandle | null {
  const registry = (app as unknown as { embedRegistry?: { embedByExtension?: Record<string, unknown> } }).embedRegistry
  const create = registry?.embedByExtension?.md
  if (typeof create !== 'function') return null
  const file = app.vault.getAbstractFileByPath(req.path)
  if (!(file instanceof TFile)) return null

  let embed: EmbedLike | undefined
  let view: EditorView | undefined
  try {
    embed = create({ app, containerEl: container, state: {}, linktext: req.path }, file, '') as EmbedLike
    embed.editable = true
    // 保存を止める（作る前から。set が保存を起こさないように）
    embed.requestSave = noop
    embed.save = async () => {}
    embed.showEditor()
    const editMode = embed.editMode
    view = editMode?.editor?.cm
    if (!editMode || !view) throw new Error('埋め込みエディタの編集欄が作れない')
    editMode.requestSave = noop
    editMode.save = async () => {}
    editMode.set(req.text)
  } catch {
    release(embed, view)
    return null
  }

  const owned = embed
  const ownedView = view
  let disposed = false
  return {
    view: ownedView,
    dispose(): void {
      if (disposed) return
      disposed = true
      release(owned, ownedView)
    },
  }
}
