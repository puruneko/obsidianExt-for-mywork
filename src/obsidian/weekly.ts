import { Notice, TFile } from 'obsidian'
import { weeklyReport } from 'mywork-md-parser'
import { weekMonday, weeklyReportPath } from '../features/weekly'
import { ConfirmModal } from './modals/confirm'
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
  const { app, settings } = plugin
  syncOpenFiles(plugin)
  const monday = weekMonday(plugin.host.getClock().today)
  const path = weeklyReportPath(settings.weeklyReportFolder, monday)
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
