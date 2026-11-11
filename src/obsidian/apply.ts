import { MarkdownView, TFile, type App } from 'obsidian'
import { applyChanges, type TextChange } from 'mywork-md-parser'

/** Obsidian のエディタの中の CodeMirror 6 の EditorView のうち、ここで使う分だけ */
interface CmLike {
  dispatch(spec: { changes: { from: number; to: number; insert: string }[] }): void
}

/** その path を開いている MarkdownView のエディタの CodeMirror（なければ null） */
function openEditorCm(app: App, path: string): CmLike | null {
  for (const leaf of app.workspace.getLeavesOfType('markdown')) {
    const view = leaf.view
    if (view instanceof MarkdownView && view.file?.path === path) {
      // Obsidian の Editor の中の EditorView。公開された型にはないので、型を限って取り出す
      const cm = (view.editor as unknown as { cm?: CmLike }).cm
      if (cm) return cm
    }
  }
  return null
}

/**
 * そのファイルの「いまの文字」。エディタで開いていれば、保存前の編集も含めたエディタの文字。
 * 開いていなければ Vault のファイルの文字。ファイルが無ければ null。
 * 書き換えの位置（TextChange）は、これと同じ文字から作る（索引の文字が古いとずれるため）。
 */
export async function readCurrentText(app: App, path: string): Promise<string | null> {
  for (const leaf of app.workspace.getLeavesOfType('markdown')) {
    const view = leaf.view
    if (view instanceof MarkdownView && view.file?.path === path) return view.editor.getValue()
  }
  const file = app.vault.getAbstractFileByPath(path)
  return file instanceof TFile ? app.vault.read(file) : null
}

/**
 * md への書き換えの入口（doc-20 の 1.5）。パーサーが返した TextChange[] を当てる。
 * そのファイルがエディタで開いていれば、エディタに 1 回の変更として当てる（Ctrl+Z で戻せる）。
 * 開いていなければ vault.process で当てる。ファイルが無ければ false。
 * TextChange の位置は「元の文字」のままなので、複数あっても 1 回の dispatch にまとめる。
 */
export async function applyToFile(app: App, path: string, changes: TextChange[]): Promise<boolean> {
  const file = app.vault.getAbstractFileByPath(path)
  if (!(file instanceof TFile)) return false
  if (changes.length === 0) return true

  const cm = openEditorCm(app, path)
  if (cm) {
    cm.dispatch({ changes: changes.map((c) => ({ from: c.from, to: c.to, insert: c.insert })) })
    return true
  }
  await app.vault.process(file, (text) => applyChanges(text, changes))
  return true
}
