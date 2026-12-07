import { MarkdownView, Notice } from 'obsidian'
import { applyTextChanges } from 'mywork-md-editor'
import { parseDocument } from 'mywork-md-parser'
import type { ExternalDrop } from 'svelte-calendar-lib'
import { cmOf } from './commands'
import { openAtLine } from './navigate'
import { MSG_LOCKED_DROP, MSG_NOT_TASK, MSG_NO_DRAG, decideDrop } from '../features/external-drop'
import type MyworkPlugin from '../main'

// 知らせの文は判定（純粋な関数）と同じ所で定義し、ここから使えるようにまとめて出す
export { MSG_LOCKED_DROP, MSG_NOT_TASK, MSG_NO_DRAG }
/**
 * カレンダー・ガントに、エディタの選んだ文字が落とされたとき（TASK-78）。
 * 覚えたドラッグのファイルを前に出し、選んだ範囲の始まりの行の持ち主に @実施日時 を 1 回の変更で書く。
 * 日時ヘルパーは開かない（2026-12-07 の要望で、TASK-78 の「開く・取消で戻す」を廃止）。取り消しは通常の Ctrl+Z（1 回の変更）。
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
  const unchanged = mem.to <= cm.state.doc.length && mem.from <= mem.to && cm.state.sliceDoc(mem.from, mem.to) === mem.text
  const line = unchanged ? cm.state.doc.lineAt(mem.from).number - 1 : mem.line
  const doc = parseDocument(cm.state.doc.toString(), mem.path)
  // 書けるかどうかは、変更を作る前にここで決める（書けないときは md を 1 文字も変えない）
  const decision = decideDrop(mem, doc, line, drop)
  if (decision.type === 'notice') {
    new Notice(decision.message)
    return
  }
  const { changes, ownerLine } = decision

  // 1 回の変更で書く（Ctrl+Z 1 回で戻る）
  applyTextChanges(cm, changes, 'input.mywork.drop')
  cm.dispatch({ selection: { anchor: cm.state.doc.line(ownerLine + 1).to } })
  cm.focus()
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
