import { MarkdownView, Notice, TFile } from 'obsidian'
import type { ProjectNode } from 'mywork-md-parser'
import { archivePathOf, planArchive, planMove, planSplitOut } from '../features/shelf'
import { appendBlock, newShelfPath } from '../features/templates'
import { applyToFile, readCurrentText } from './apply'
import { ensureFolders } from './templates'
import { SplitModal } from './modals/split'
import type MyworkPlugin from '../main'

/** 書き換えの 1 手順（path のファイルを変える） */
interface Step {
  path: string
  run: () => Promise<boolean>
}

/**
 * 手順を順に行う。1 つのファイルの変更は 1 回の applyToFile。途中で失敗したら、それより後のファイルは変えず、
 * Notice「<ファイル> を書き換えられませんでした」を出す（すでに変えたファイルは戻さない。その旨も Notice に書く）。
 */
async function runSteps(steps: Step[]): Promise<boolean> {
  const done: string[] = []
  for (const step of steps) {
    let ok = false
    try {
      ok = await step.run()
    } catch (e) {
      console.warn(`mywork: ${step.path} の書き換えに失敗`, e)
    }
    if (!ok) {
      const rest = done.length > 0 ? `（すでに書き換えた ${done.join('・')} は戻していません）` : ''
      new Notice(`${step.path} を書き換えられませんでした${rest}`, 8000)
      return false
    }
    done.push(step.path)
  }
  return true
}

/**
 * 開いているエディタの文字（保存前の編集を含む）を、索引に入れる。
 * 書き換えの位置は索引の文字から作るので、保存の前に索引が古いままだと、位置がずれるため。
 */
export function syncOpenFiles(plugin: MyworkPlugin): void {
  const index = plugin.index.index
  for (const leaf of plugin.app.workspace.getLeavesOfType('markdown')) {
    const view = leaf.view
    if (!(view instanceof MarkdownView) || !view.file) continue
    const text = view.editor.getValue()
    if (index.doc(view.file.path)?.text !== text) index.setFile(view.file.path, text)
  }
}

/** その行（0 始まり）が見出しの行になっている案件。なければ null */
function projectAtHeading(plugin: MyworkPlugin, path: string, line: number): ProjectNode | null {
  // ファイル名の案件（p.file。H1 のないファイル）は見出しの行を持たない（0 行目は見出しでない）。分ける・移すの対象にしない
  return plugin.index.index.projects().find((p) => !p.file && p.path === path && p.line === line) ?? null
}

/** 移す先の案件ファイルの末尾に足す。ファイルがなければ（フォルダも）作る。空行 1 つで区切る */
async function appendToShelf(plugin: MyworkPlugin, path: string, text: string): Promise<boolean> {
  const { app } = plugin
  if (app.vault.getAbstractFileByPath(path) instanceof TFile) {
    const now = await readCurrentText(app, path)
    if (now === null) return false
    const add = appendBlock(now, text)
    return applyToFile(app, path, [{ from: now.length, to: now.length, insert: add.insert }])
  }
  await ensureFolders(app, path)
  await app.vault.create(path, text)
  return true
}

/** ファイルの名前に使えない文字（案件の名前をファイルの名前にするとき） */
const BAD_FILE_CHARS = /[\\/:*?"<>|]/

/**
 * しまう：閉じた案件（##終了）を `<同じフォルダ>完了/<案件ファイルの名前>` の末尾へ移し、Vault のその案件へのリンクを書き直す。
 * 順番は、ほかのファイルのリンク → 移す先 → 元の案件ファイル（案件を消すのは最後。途中で失敗しても案件は消えない）。
 */
export async function archiveProject(plugin: MyworkPlugin, path: string, line: number): Promise<void> {
  syncOpenFiles(plugin)
  const p = projectAtHeading(plugin, path, line)
  if (!p) return void new Notice('案件の見出しではありません')
  if (!p.closed) return void new Notice('閉じた案件（##終了）だけをしまえます')
  const plan = planArchive(plugin.index.index, p)
  const { app } = plugin
  const ok = await runSteps([
    ...plan.links.map((l) => ({ path: l.path, run: () => applyToFile(app, l.path, l.changes) })),
    { path: plan.appendTo.path, run: () => appendToShelf(plugin, plan.appendTo.path, plan.appendTo.text) },
    { path: plan.removeFrom.path, run: () => applyToFile(app, plan.removeFrom.path, plan.removeFrom.changes) },
  ])
  if (ok) new Notice(`「${p.name}」を ${archivePathOf(path)} にしまいました`)
}

/**
 * 自分のファイルにする：案件の範囲を `案件/<案件名>.md` へ移し、元の場所に差し込みの囲みを 1 つ残す。
 * 同じ名前のファイルがあれば、何もしない。
 */
export async function ownFile(plugin: MyworkPlugin, path: string, line: number): Promise<void> {
  syncOpenFiles(plugin)
  const p = projectAtHeading(plugin, path, line)
  if (!p) return void new Notice('案件の見出しではありません')
  if (BAD_FILE_CHARS.test(p.name)) return void new Notice('案件の名前にファイルの名前に使えない文字があります')
  const plan = planSplitOut(plugin.index.index, p)
  const { app } = plugin
  if (app.vault.getAbstractFileByPath(plan.newFile.path)) return void new Notice('同じ名前のファイルがあります')
  const ok = await runSteps([
    { path: plan.newFile.path, run: () => appendToShelf(plugin, plan.newFile.path, plan.newFile.text) },
    { path: plan.removeFrom.path, run: () => applyToFile(app, plan.removeFrom.path, plan.removeFrom.changes) },
  ])
  if (ok) new Notice(`「${p.name}」を ${plan.newFile.path} にしました`)
}

/** 分ける：開いている案件の一覧（チェック）と新しいファイルの名前を聞き、選んだ案件を新しいファイルへ移す */
export function openSplit(plugin: MyworkPlugin, shelfPath: string): void {
  syncOpenFiles(plugin)
  const open = plugin.index.index.projects().filter((p) => p.path === shelfPath && !p.closed && !p.file)
  new SplitModal(plugin.app, shelfPath, open.map((p) => ({ name: p.name, line: p.line })), (lines, rawName) =>
    splitShelf(plugin, shelfPath, lines, rawName),
  ).open()
}

/** 選んだ案件（見出しの行）を、新しいファイルへ移す。使えない名前・同じ名前のファイルはエラーの文（画面に出す）。できたら null */
async function splitShelf(plugin: MyworkPlugin, shelfPath: string, lines: number[], rawName: string): Promise<string | null> {
  const { app } = plugin
  // 何も選ばずに決めたら、何もしない
  if (lines.length === 0) {
    new Notice('案件が選ばれていません')
    return null
  }
  // 新しいファイルは、元のファイルと同じフォルダに作る（フォルダは聞かない）
  const slash = shelfPath.lastIndexOf('/')
  const made = newShelfPath(rawName, slash < 0 ? '' : shelfPath.slice(0, slash + 1))
  if (!made.ok) return made.message
  if (app.vault.getAbstractFileByPath(made.path)) return '同じ名前のファイルがあります'

  syncOpenFiles(plugin)
  const projects = lines.map((l) => projectAtHeading(plugin, shelfPath, l)).filter((p): p is ProjectNode => p !== null)
  if (projects.length === 0) return '案件が見つかりません（ファイルが書き換わりました）'
  const plan = planMove(plugin.index.index, projects, made.path)
  const ok = await runSteps([
    ...plan.links.map((l) => ({ path: l.path, run: () => applyToFile(app, l.path, l.changes) })),
    { path: made.path, run: () => appendToShelf(plugin, made.path, plan.moved) },
    { path: plan.removeFrom.path, run: () => applyToFile(app, plan.removeFrom.path, plan.removeFrom.changes) },
  ])
  if (ok) new Notice(`${projects.length} 件を ${made.path} に分けました`)
  return null
}
