import { MarkdownView } from 'obsidian'
import { cmOf } from './commands'
import type MyworkPlugin from '../main'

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
