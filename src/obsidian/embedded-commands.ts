import { EditorView } from '@codemirror/view'

// 差し込みの中（Obsidian の埋め込みエディタ）にフォーカスがあるとき、ホットキーで動く Obsidian のエディタのコマンド（Ctrl+L など）を、
// 外のメモでなく中のエディタに作用させる（M96・TASK-152）。
// 原因：Obsidian のエディタのコマンドは workspace.activeEditor（外のメモ）に作用し、M94 の guardActiveEditor が埋め込みに activeEditor を取らせない。
// 採った案：app.commands.executeCommand を差し替え、押された時点のフォーカスが埋め込みの中なら、コマンドの callback を中の Editor・editMode で呼ぶ。
// 採らなかった案：activeEditor を中にする（getActiveFile() が差し込み元のファイルになる）。

/** Obsidian のコマンドのうち、ここで使う分だけの型 */
interface CmdLike {
  id: string
  editorCheckCallback?: (checking: boolean, editor: unknown, info: unknown) => boolean | void
  editorCallback?: (editor: unknown, info: unknown) => void
}
interface CommandsLike {
  executeCommand: (cmd: CmdLike, evt?: unknown) => boolean
}
interface Target {
  editor: unknown
  info: unknown
}

const targets = new WeakMap<EditorView, Target>()
const installed = new WeakMap<object, () => void>()

/** createEmbeddedEditor が、作った中の view と、その Editor・editMode を覚える */
export function rememberEmbeddedTarget(view: EditorView, editor: unknown, info: unknown): void {
  targets.set(view, { editor, info })
}

/** いまフォーカスがある埋め込みエディタの相手。なければ null */
export function focusedEmbeddedTarget(active: Element | null): Target | null {
  const dom = active?.closest?.('.cm-editor') as HTMLElement | null | undefined
  if (!dom) return null
  const view = EditorView.findFromDOM(dom)
  return view ? (targets.get(view) ?? null) : null
}

/** executeCommand を差し替える。戻す関数を返す。同じ commands には 1 回だけ（2 回目は同じ戻す関数を返す） */
export function installEmbeddedCommandRouter(commands: unknown, getActive: () => Element | null): () => void {
  const c = commands as CommandsLike | null | undefined
  if (!c || typeof c.executeCommand !== 'function') return () => {}
  const existing = installed.get(c)
  if (existing) return existing
  const original = c.executeCommand
  c.executeCommand = function (this: unknown, cmd: CmdLike, evt?: unknown): boolean {
    const passThrough = (): boolean => original.call(this, cmd, evt)
    if (!cmd || typeof cmd.id !== 'string' || cmd.id.startsWith('mywork:')) return passThrough()
    const target = focusedEmbeddedTarget(getActive())
    if (!target) return passThrough()
    try {
      if (cmd.editorCheckCallback) {
        // 中で使えないコマンドは、外へ回さない（外の行が変わるのを避ける）
        if (!cmd.editorCheckCallback(true, target.editor, target.info)) return true
        cmd.editorCheckCallback(false, target.editor, target.info)
        return true
      }
      if (cmd.editorCallback) {
        cmd.editorCallback(target.editor, target.info)
        return true
      }
    } catch (e) {
      console.error(e)
      return false
    }
    return passThrough()
  }
  let done = false
  const restore = (): void => {
    if (done) return
    done = true
    c.executeCommand = original
    installed.delete(c)
  }
  installed.set(c, restore)
  return restore
}
