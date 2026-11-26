import { MarkdownView, Notice } from 'obsidian'
import { ChangeSet } from '@codemirror/state'
import { applyTextChanges, openDatePicker } from 'mywork-md-editor'
import { parseDocument } from 'mywork-md-parser'
import type { ExternalDrop } from 'svelte-calendar-lib'
import { cmOf } from './commands'
import { openAtLine } from './navigate'
import { ownerOfLine, scheduleChangesFor } from '../features/external-drop'
import type MyworkPlugin from '../main'

/** 覚えたドラッグがないとき（エディタの外からのドラッグなど）の知らせ */
export const MSG_NO_DRAG = 'エディタで文字を選んで、そのままドラッグしてください'
/** 落とした行の持ち主がないときの知らせ */
export const MSG_NOT_TASK = 'タスクの行を選んでください'
/** 落とした日時を取り消したとき、文書が変わっていて戻せなかったときの知らせ */
export const MSG_CANNOT_REVERT = '落とした日時を戻せませんでした（文書が変わっています）'

/**
 * カレンダー・ガントに、エディタの選んだ文字が落とされたとき（TASK-78）。
 * 覚えたドラッグのファイルを前に出し、選んだ範囲の始まりの行の持ち主に @実施日時 を 1 回の変更で書き、
 * その行で日時ヘルパーを開く。ヘルパーを取り消したら、書いたものを元に戻す（書いた直後のままのときだけ）。
 */
export async function handleExternalDrop(plugin: MyworkPlugin, drop: ExternalDrop): Promise<void> {
  const mem = plugin.dragMemory.get()
  if (!mem) {
    new Notice(MSG_NO_DRAG)
    return
  }
  const view = await openAtLine(plugin.app, mem.path, mem.line)
  const cm = view ? cmOf(view.editor) : null
  if (!cm) return

  // 選んだ文字がまだ同じ場所にあれば、その位置の行を使う（ドラッグのあとに編集されていたら、覚えた行のまま）
  const unchanged = mem.to <= cm.state.doc.length && cm.state.sliceDoc(mem.from, mem.to) === mem.text
  const line = unchanged ? cm.state.doc.lineAt(mem.from).number - 1 : mem.line
  const doc = parseDocument(cm.state.doc.toString(), mem.path)
  const found = ownerOfLine(doc, line)
  const changes = scheduleChangesFor(doc, line, drop)
  if (!found || !changes) {
    new Notice(MSG_NOT_TASK)
    return
  }

  // 1 回の変更で書き、取り消しも 1 回で戻せるように、逆の変更を作っておく
  const before = cm.state.doc
  applyTextChanges(cm, changes, 'input.mywork.drop')
  const after = cm.state.doc.toString()
  const inverse = ChangeSet.of(changes, before.length).invert(before)

  cm.dispatch({ selection: { anchor: cm.state.doc.line(found.line + 1).to } })
  cm.focus()
  openDatePicker(cm, found.line, 'schedule', {
    onCancel: () => {
      if (cm.state.doc.toString() === after) cm.dispatch({ changes: inverse, userEvent: 'input.mywork.drop-revert' })
      else new Notice(MSG_CANNOT_REVERT)
    },
  })
}

/**
 * エディタで選んだ文字のドラッグを覚える（TASK-77）。
 * document の dragstart（捕捉）で、対象が Markdown のエディタ（.cm-content）の中で、そのエディタの選択が空でないとき、
 * ファイル・選んだ範囲・始まりの行・文字を plugin.dragMemory に入れる。dragend で消す。
 * ドラッグ元の文字は変えない・消さない（覚えるだけ）。読む画面・別のビュー・選択が空・パスが取れないときは入れない。
 */
export function registerDragMemory(plugin: MyworkPlugin): void {
  plugin.registerDomEvent(
    document,
    'dragstart',
    (event: DragEvent) => {
      const raw = event.target
      const target = raw instanceof Element ? raw : raw instanceof Node ? raw.parentElement : null
      if (!target?.closest('.cm-content')) return
      const view = plugin.app.workspace
        .getLeavesOfType('markdown')
        .map((leaf) => leaf.view)
        .find((v): v is MarkdownView => v instanceof MarkdownView && v.containerEl.contains(target))
      const path = view?.file?.path
      const cm = view ? cmOf(view.editor) : null
      if (!view || !path || !cm) return
      const { from, to } = cm.state.selection.main
      if (from === to) return
      plugin.dragMemory.set({ path, from, to, line: cm.state.doc.lineAt(from).number - 1, text: cm.state.sliceDoc(from, to) })
    },
    true,
  )
  plugin.registerDomEvent(document, 'dragend', () => plugin.dragMemory.clear(), true)
  // 無効にするときも消す
  plugin.register(() => plugin.dragMemory.clear())
}
