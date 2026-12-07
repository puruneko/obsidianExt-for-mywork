import type { MyworkSettings } from './settings/settings'

/** プラグインのデータ（data.json）の形（doc-21 の 3.2） */
export interface PluginData {
  settings: MyworkSettings
  /** 覚えておく値（ビューの表示の切り替えなど）。Memory が読み書きする */
  remember: Record<string, unknown>
  /** 通知を出した記録（キー → 日時）。TASK-9 で使う */
  notified: Record<string, string>
  /** 読んだ通知の記録（id → 通知の日時 'YYYY-MM-DDTHH:MM'）。14 日より前は保存のたびに捨てる。notified（知らせた記録）とは別 */
  notifyRead: Record<string, string>
}
