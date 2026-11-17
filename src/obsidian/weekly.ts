import { Notice, TFile } from 'obsidian'
import { weeklyReport } from 'mywork-md-parser'
import { weekMonday, weeklyReportPath } from '../features/weekly'
import { FOLDER_KEYS } from '../features/folders'
import { ConfirmModal } from './modals/confirm'
import { folderForCreate } from './modals/folder-field'
import { openAtLine } from './navigate'
import { syncOpenFiles } from './shelf-ops'
import { ensureFolders } from './templates'
import type MyworkPlugin from '../main'

/**
 * 週報を書き出す（コマンド「週報を書き出す」と、週次タブのボタンで同じ）：
 * 今週の月曜から、パーサーの weeklyReport の文字を `<週報のフォルダ>/<月曜の日付> 週報.md` に書き（フォルダがなければ作る）、開く。
 * ファイルがすでにあれば「<ファイル名> を上書きしますか」を聞く（はい → 上書き・いいえ → 何もしない）。
 */
export async function exportWeeklyReport(plugin: MyworkPlugin): Promise<void> {
  const { app } = plugin
  syncOpenFiles(plugin)
  const monday = weekMonday(plugin.host.getClock().today)
  // 初めて（覚えていない・フォルダがもうない）のときだけ、フォルダの候補の小窓を出す。選ばずに閉じたら何も作らない
  const folder = await folderForCreate(plugin, FOLDER_KEYS.weekly)
  if (folder === null) return
  const path = weeklyReportPath(folder, monday)
  const text = weeklyReport(plugin.index.index, monday)
  const existing = app.vault.getAbstractFileByPath(path)
  if (existing instanceof TFile) {
    // コマンドの Enter などの続きで「上書きする」が押されないよう、少し待ってから開く
    const modal = new ConfirmModal(app, `${path.split('/').pop()} を上書きしますか`, '上書きする', () => write(plugin, path, text))
    window.setTimeout(() => modal.open(), 100)
    return
  }
  await write(plugin, path, text)
}

async function write(plugin: MyworkPlugin, path: string, text: string): Promise<void> {
  const { app } = plugin
  const existing = app.vault.getAbstractFileByPath(path)
  if (existing instanceof TFile) await app.vault.modify(existing, text)
  else {
    await ensureFolders(app, path)
    await app.vault.create(path, text)
  }
  await openAtLine(app, path, 0)
  new Notice(`${path} を書き出しました`, 3000)
}
