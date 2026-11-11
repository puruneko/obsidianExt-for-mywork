import { MarkdownView, Notice, TFile } from 'obsidian'
import { boardRow, sortBoardRows, type BoardRow, type ProjectNode } from 'mywork-md-parser'
import { headingChoices, includeBlock, planIncludeInsert } from '../features/jump'
import { applyToFile } from './apply'
import { HeadingPickModal, ProjectJumpModal, type JumpAction } from './modals/jump'
import type MyworkPlugin from '../main'

/** 案件の一覧（閉じた案件を除く）を、ボードの並び（設定の dashboard.sortMode）で */
function boardRows(plugin: MyworkPlugin): BoardRow[] {
  const index = plugin.index.index
  const clock = plugin.host.getClock()
  const rows = index.projects().filter((p) => !p.closed).map((p) => boardRow(index, p, clock))
  return sortBoardRows(rows, plugin.settings.dashboard.sortMode)
}

/**
 * 案件の見出しを開く。split なら横に開く（元のタブはそのまま）。
 * 今のタブで開くとき、今のタブが md でなければ（カレンダーなど。置き換えないために）新しいタブに開く。
 */
async function openProject(plugin: MyworkPlugin, p: ProjectNode, how: 'open' | 'split'): Promise<void> {
  const { app } = plugin
  const file = app.vault.getAbstractFileByPath(p.path)
  if (!(file instanceof TFile)) return void new Notice(`ファイルが見つかりません: ${p.path}`)
  const active = app.workspace.getActiveViewOfType(MarkdownView)
  const leaf = how === 'split' ? app.workspace.getLeaf('split', 'vertical') : active ? active.leaf : app.workspace.getLeaf('tab')
  await leaf.openFile(file)
  app.workspace.setActiveLeaf(leaf, { focus: true })
  const view = leaf.view
  if (view instanceof MarkdownView) {
    const pos = { line: Math.min(p.line, view.editor.lastLine()), ch: 0 }
    view.editor.setCursor(pos)
    view.editor.scrollIntoView({ from: pos, to: pos }, true)
  }
}

/**
 * Alt+J：案件ジャンプ。mode が insert のときは「案件を差し込む」（Enter で、見出しの一覧へ進む）。
 * 差し込む先は、一覧を開いたときのエディタのカーソルの行。
 */
export function openProjectJump(plugin: MyworkPlugin, mode: 'jump' | 'insert'): void {
  const target = plugin.app.workspace.getActiveViewOfType(MarkdownView)
  const cursorLine = target?.editor.getCursor().line ?? 0
  new ProjectJumpModal(plugin.app, boardRows(plugin), mode, (row, action: JumpAction) => {
    if (action === 'insert') pickHeadingAndInsert(plugin, row.project, target, cursorLine)
    else void openProject(plugin, row.project, action)
  }).open()
}

/** 見出しの一覧を出し、選んだ見出しの差し込みの囲みを、エディタのカーソルの行に入れる */
function pickHeadingAndInsert(plugin: MyworkPlugin, p: ProjectNode, target: MarkdownView | null, line: number): void {
  if (!target?.file) return void new Notice('差し込むファイルを開いてください')
  const doc = plugin.index.index.doc(p.path)
  if (!doc) return
  new HeadingPickModal(plugin.app, p.name, headingChoices(doc, p), (choice) => {
    const file = target.file
    if (!file) return
    const change = planIncludeInsert(target.editor.getValue(), line, includeBlock(choice.link))
    void applyToFile(plugin.app, file.path, [change])
  }).open()
}
