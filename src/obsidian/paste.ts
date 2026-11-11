import { pasteAdjust } from '../bridge/clip'
import type MyworkPlugin from '../main'

/**
 * 貼ったとき（A1 の 13）：貼った文字が、最後に写した文字（plugin.lastClip）と同じで、カーソルが行の頭の空白の後なら、
 * 貼った場所の字下げに合わせて 2 行目からの字下げを足し、カーソルを題の位置に置く。
 * そうでなければ何もせず、ふつうに貼る。
 */
export function registerPaste(plugin: MyworkPlugin): void {
  plugin.registerEvent(
    plugin.app.workspace.on('editor-paste', (evt, editor) => {
      if (evt.defaultPrevented) return
      const pasted = evt.clipboardData?.getData('text/plain')
      if (!pasted) return
      const from = editor.getCursor('from')
      const before = editor.getLine(from.line).slice(0, from.ch)
      const adjusted = pasteAdjust(pasted, plugin.lastClip, before)
      if (!adjusted) return
      evt.preventDefault()
      editor.replaceSelection(adjusted.text)
      // 1 行目は字下げを足していないので、カーソルは、貼りはじめの位置から cursorOffset だけ右
      editor.setCursor({ line: from.line, ch: from.ch + adjusted.cursorOffset })
    }),
  )
}
