import { TFile, type App } from 'obsidian'
import { EditorState, Facet, StateEffect, Transaction } from '@codemirror/state'
import type { EditorView } from '@codemirror/view'
import type { EmbeddedEditorHandle, EmbeddedEditorRequest } from 'mywork-md-editor'
import { rememberEmbeddedTarget } from './embedded-commands'

// 差し込みの中の編集欄を、Obsidian の埋め込みエディタ（app.embedRegistry の md の埋め込み）で出す（M94・TASK-142）。
// embedRegistry は Obsidian の非公開の仕組み。無い・形が違うときは null を返し、markdownEditor 自前の中のエディタに戻る。
// 実機で確かめた手順（doc-34）：showEditor() は同期で editMode と CodeMirror を作る。loadFile() は呼ばない
// （あとから元のファイルの全文で上書きされるため）。保存は止める（元のファイルへの書き戻しは markdownEditor の syncWithSource が範囲だけを書く）。

/** 埋め込みの、使う分だけの形（非公開なので、形はここで決めて、足りなければ null に倒す） */
interface EmbedLike {
  editable: boolean
  requestSave: () => void
  save: () => unknown
  loadFile: () => unknown
  showEditor: () => void
  unload?: () => void
  editMode?: {
    set: (text: string) => void
    editor?: { cm?: EditorView }
    requestSave?: () => void
    save?: () => unknown
    sourceMode?: boolean
    updateOptions?: () => void
  }
}

const noop = (): void => {}

/**
 * 作った埋め込みエディタの持ち物（embed・editMode・editMode.editor）。Obsidian の editor-change は、埋め込みの編集でも、元のファイルを持ち主として
 * 起こり、editor.getValue() は範囲の文字だけ。これを索引にファイルの全文として入れると、索引が壊れる（実機で確かめた。差し込みの範囲が引けなくなり、
 * 書き戻しが止まる）ので、索引（IndexService）は isEmbeddedEditor で見分けて読まない。
 */
const embeddedOwners = new WeakSet<object>()

/**
 * workspace.activeEditor を、埋め込みエディタに取らせない（TASK-142 の追加）。Obsidian の埋め込みは、作ったとき・フォーカスしたときに自分を activeEditor にし、
 * getActiveFile()・activeEditor.editor が差し込みの元のファイル・範囲の編集欄を指す（外のメモを開いているのに、利用者のコマンド・ジャンプ・保存が元のファイルへ向く。
 * 実機で確かめた）。外側の葉の持ち主のまま保つため、activeEditor の代入のうち、埋め込みのものを捨てる。
 */
const guardedWorkspaces = new WeakMap<object, () => void>()
/** 埋め込みを作っている間（同期の間）は、activeEditor へのどの代入も捨てる（作る途中の埋め込みは、まだ見分けの印がない） */
let suspendActiveEditor = 0

export function guardActiveEditor(workspace: unknown): void {
  if (typeof workspace !== 'object' || workspace === null || guardedWorkspaces.has(workspace)) return
  const target = workspace as { activeEditor?: unknown }
  const original = Object.getOwnPropertyDescriptor(target, 'activeEditor')
  let current = target.activeEditor
  Object.defineProperty(target, 'activeEditor', {
    configurable: true,
    enumerable: true,
    get: () => current,
    set: (value: unknown) => {
      if (suspendActiveEditor > 0 || isEmbeddedEditor(value, (value as { editMode?: unknown } | null)?.editMode)) return
      current = value
    },
  })
  guardedWorkspaces.set(workspace, () => {
    if (original) Object.defineProperty(target, 'activeEditor', 'value' in original ? { ...original, value: current } : original)
    else {
      delete target.activeEditor
      target.activeEditor = current
    }
  })
}

/** プラグインを止めるとき、activeEditor の見張りを外して、元の形に戻す */
export function releaseActiveEditorGuard(workspace: unknown): void {
  if (typeof workspace !== 'object' || workspace === null) return
  guardedWorkspaces.get(workspace)?.()
  guardedWorkspaces.delete(workspace)
}

/** editor-change の（editor・info）が、埋め込みエディタのものか */
export function isEmbeddedEditor(...candidates: unknown[]): boolean {
  return candidates.some((c) => typeof c === 'object' && c !== null && embeddedOwners.has(c))
}
/** 埋め込みエディタの編集欄の印（TASK-143）。持ち主が MarkdownView でない編集欄でも、ライブプレビューの値（editorLivePreviewField）でモードを答えるために付ける */
export const embeddedEditorMark = Facet.define<boolean, boolean>({ combine: (values) => values.some(Boolean) })

/** その state が、埋め込みエディタの編集欄のものか（偽の state（facet を持たないもの）は false） */
export function isEmbeddedState(state: EditorState): boolean {
  return (state as { facet?: EditorState['facet'] }).facet?.(embeddedEditorMark) ?? false
}

/** 作った埋め込みを片づける（投げない）。unload は埋め込みの DOM と購読を外す */
function release(embed: EmbedLike | undefined, view: EditorView | undefined): void {
  try {
    embed?.unload?.()
  } catch {
    // 片づけの失敗は無視する
  }
  try {
    // markdownEditor は child.destroy を、dispose を呼ぶだけの関数に差し替える（本物の破棄は呼ばない約束）。view.destroy() をそのまま呼ぶと、
    // 差し替えのものに戻って何も壊れず、入れかけの変更の書き出し（ViewPlugin の destroy）が動かない（実機で確かめた）。EditorView の本物の destroy を呼ぶ
    if (view) {
      const real = (Object.getPrototypeOf(view) as { destroy?: () => void } | null)?.destroy ?? view.destroy
      real.call(view)
    }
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

  guardActiveEditor((app as unknown as { workspace?: unknown }).workspace)
  let embed: EmbedLike | undefined
  let view: EditorView | undefined
  // 埋め込みは、作るときにフォーカスを取ることがある（外で打っている最中に枠ができると、続きの文字が中に入ってしまう。実機で確かめた）。作る前のフォーカスを覚えて戻す
  const previousFocus = typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null
  suspendActiveEditor += 1
  try {
    embed = create({ app, containerEl: container, state: {}, linktext: req.path }, file, '') as EmbedLike
    embed.editable = true
    // 元のファイルの全文の読み込みを止める（あとで非同期に呼ばれると、範囲の文字が全文で上書きされる。実機で確かめた）
    embed.loadFile = async () => {}
    // 保存を止める（作る前から。set が保存を起こさないように）
    embed.requestSave = noop
    embed.save = async () => {}
    embed.showEditor()
    const editMode = embed.editMode
    view = editMode?.editor?.cm
    if (!editMode || !view) throw new Error('埋め込みエディタの編集欄が作れない')
    editMode.requestSave = noop
    editMode.save = async () => {}
    for (const owner of [embed, editMode, editMode.editor]) if (owner) embeddedOwners.add(owner)
    // ホットキーで動くエディタのコマンドを、中に作用させるための相手（embedded-commands.ts。M96）
    rememberEmbeddedTarget(view, editMode.editor, editMode)
    // 最初の文字を入れる変更は、元に戻す履歴に入れない（入れると Ctrl+Z で枠の中身が全部消える。2026-12-12 の要望）
    let initializing = true
    view.dispatch({
      effects: StateEffect.appendConfig.of(EditorState.transactionExtender.of(() => (initializing ? { annotations: Transaction.addToHistory.of(false) } : null))),
    })
    try {
      editMode.set(req.text)
    } finally {
      initializing = false
    }
    view.dispatch({ effects: StateEffect.appendConfig.of(embeddedEditorMark.of(true)) })
  } catch {
    release(embed, view)
    return null
  } finally {
    suspendActiveEditor -= 1
  }
  try {
    const now = typeof document !== 'undefined' ? document.activeElement : null
    if (previousFocus && previousFocus !== now && now && container.contains(now)) previousFocus.focus()
  } catch {
    // フォーカスを戻せなくても続ける
  }

  const owned = embed
  const ownedView = view
  let disposed = false
  /** ソースモードの切り替え：editMode.sourceMode を変え、空の取引でライブプレビューの装飾を付け替える（実機で確かめた手順。doc-34） */
  const setSourceMode = (on: boolean): void => {
    if (disposed || !owned.editMode) return
    owned.editMode.sourceMode = on
    // updateOptions がライブプレビューの印（is-live-preview）と装飾を付け替える（実機で確かめた。sourceMode と空の取引だけでは付け替わらない）
    owned.editMode.updateOptions?.()
    ownedView.dispatch({})
  }
  // 作った直後の外のモードを反映する（ライブプレビューが初めの状態）
  if (req.sourceMode) setSourceMode(true)
  return {
    view: ownedView,
    setSourceMode,
    dispose(): void {
      if (disposed) return
      disposed = true
      release(owned, ownedView)
    },
  }
}
