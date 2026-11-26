import { MarkdownView, Notice } from 'obsidian'
import { ChangeSet } from '@codemirror/state'
import type { EditorView } from '@codemirror/view'
import { applyTextChanges, cancelOverlays, openDatePicker } from 'mywork-md-editor'
import { parseDocument } from 'mywork-md-parser'
import type { ExternalDrop } from 'svelte-calendar-lib'
import { cmOf } from './commands'
import { openAtLine } from './navigate'
import { MSG_LOCKED_DROP, MSG_NOT_TASK, MSG_NO_DRAG, decideDrop } from '../features/external-drop'
import type MyworkPlugin from '../main'

// 知らせの文は判定（純粋な関数）と同じ所で定義し、ここから使えるようにまとめて出す
export { MSG_LOCKED_DROP, MSG_NOT_TASK, MSG_NO_DRAG }
/** 落とした日時を取り消したとき、文書が変わっていて戻せなかったときの知らせ */
export const MSG_CANNOT_REVERT = '落とした日時を戻せませんでした（文書が変わっています）'

/** この機能が日時ヘルパーを開いているエディタ（続けて落とすとき、先のヘルパーだけを取り消すのに使う） */
let openedBy: EditorView | null = null
/** 直前に「落とした日時」を元に戻したときの、エディタと逆の変更（続けて落とすとき、覚えた位置をずらすのに使う） */
let lastRevert: { cm: EditorView; inverse: ChangeSet } | null = null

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
  // 前の落としのヘルパーが開いたままなら、先に取り消す（onCancel が走って元に戻る）。そのあとで新しい落としを処理する
  // 閉じるのは、この機能が開いたヘルパーのあるエディタだけ（ほかのビューのサジェスト・パネルは閉じない）
  lastRevert = null
  if (openedBy) cancelOverlays(openedBy)
  openedBy = null
  const view = await openAtLine(plugin.app, mem.path, mem.line)
  const cm = view ? cmOf(view.editor) : null
  if (!cm) return

  // 覚えた範囲は、ヘルパーが書いた行を含む文書での位置。先の落としを戻したなら、その戻しで位置をずらす
  const revert = lastRevert as { cm: EditorView; inverse: ChangeSet } | null
  const from = revert?.cm === cm ? revert.inverse.mapPos(mem.from, 1) : mem.from
  const to = revert?.cm === cm ? revert.inverse.mapPos(mem.to, -1) : mem.to
  // 選んだ文字がまだ同じ場所にあれば、その位置の行を使う（ドラッグのあとに編集されていたら、覚えた行のまま）
  const unchanged = to <= cm.state.doc.length && from <= to && cm.state.sliceDoc(from, to) === mem.text
  const line = unchanged ? cm.state.doc.lineAt(from).number - 1 : mem.line
  const doc = parseDocument(cm.state.doc.toString(), mem.path)
  // 書けるかどうかは、変更を作る前にここで決める（書けないときは md を 1 文字も変えず、ヘルパーも開かない）
  const decision = decideDrop(mem, doc, line, drop)
  if (decision.type === 'notice') {
    new Notice(decision.message)
    return
  }
  const { changes, ownerLine } = decision

  // 1 回の変更で書き、取り消しも 1 回で戻せるように、逆の変更を作っておく
  const before = cm.state.doc
  applyTextChanges(cm, changes, 'input.mywork.drop')
  const after = cm.state.doc.toString()
  const inverse = ChangeSet.of(changes, before.length).invert(before)

  cm.dispatch({ selection: { anchor: cm.state.doc.line(ownerLine + 1).to } })
  cm.focus()
  openedBy = cm
  openDatePicker(cm, ownerLine, 'schedule', {
    onCancel: () => {
      if (openedBy === cm) openedBy = null
      if (cm.state.doc.toString() === after) {
        cm.dispatch({ changes: inverse, userEvent: 'input.mywork.drop-revert' })
        lastRevert = { cm, inverse }
      } else new Notice(MSG_CANNOT_REVERT)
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
