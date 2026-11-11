// 週報を書き出す先（Obsidian に触れない）。
import { startOfWeek } from 'mywork-md-parser'

/** 今日を含む週の月曜（YYYY-MM-DD） */
export const weekMonday = (today: string): string => startOfWeek(today)

/**
 * 週報のファイルのパス：`<設定の週報のフォルダ>/<月曜の日付> 週報.md`。
 * フォルダは、末尾の `/` があってもなくてもよい。空ならファイルは Vault の直下。
 */
export function weeklyReportPath(folder: string, monday: string): string {
  const dir = folder.trim().replace(/^\/+|\/+$/g, '')
  const name = `${monday} 週報.md`
  return dir === '' ? name : `${dir}/${name}`
}
