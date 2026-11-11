import { MarkdownView, Notice, TFile, type App } from 'obsidian'

/**
 * ファイルを開き、line（0 始まり）の行にカーソルを移す。
 * ビューの中から呼ぶと、ビュー自身が置き換わってしまうので、すでに開いている md のタブがあればそこを使い、
 * なければ新しいタブに開く。ファイルが無ければ Notice を出して null。
 */
export async function openAtLine(app: App, path: string, line: number): Promise<MarkdownView | null> {
  const file = app.vault.getAbstractFileByPath(path)
  if (!(file instanceof TFile)) {
    new Notice(`ファイルが見つかりません: ${path}`)
    return null
  }
  const leaves = app.workspace.getLeavesOfType('markdown')
  const leaf =
    leaves.find((l) => l.view instanceof MarkdownView && l.view.file?.path === path) ?? leaves[0] ?? app.workspace.getLeaf('tab')
  await leaf.openFile(file)
  app.workspace.setActiveLeaf(leaf, { focus: true })
  const view = leaf.view
  if (!(view instanceof MarkdownView)) return null
  const pos = { line: Math.min(line, view.editor.lastLine()), ch: 0 }
  view.editor.setCursor(pos)
  view.editor.scrollIntoView({ from: pos, to: pos }, true)
  return view
}
