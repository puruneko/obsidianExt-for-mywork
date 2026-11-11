import { statusText, pastReminders } from '../features/statusbar'
import { openAtLine } from './navigate'
import type MyworkPlugin from '../main'

/**
 * ステータスバーに「超過 n ・ 今日 n」を出す（押すと案件ボード）。
 * 過ぎて終わっていないリマインドがあれば、その左に「リマインド n」（押すと、いちばん古いタスクへ移る）。
 * 1 分ごとと、索引が変わったとき（200ms にまとめて）に作り直す。
 */
export function registerStatusBar(plugin: MyworkPlugin): void {
  const bar = plugin.addStatusBarItem()
  bar.addClass('mw-statusbar')

  const reminderEl = bar.createSpan({ cls: 'mw-status-reminder' })
  reminderEl.setAttr('data-testid', 'mw-status-reminder')
  const mainEl = bar.createSpan({ cls: 'mw-status-main' })
  mainEl.setAttr('data-testid', 'mw-status-main')

  mainEl.addEventListener('click', () => void plugin.openDashboard('board'))
  reminderEl.addEventListener('click', () => {
    const oldest = pastReminders(plugin.index.index, plugin.host.getClock())[0]
    if (oldest) void openAtLine(plugin.app, oldest.path, oldest.item.line)
  })

  const update = () => {
    const s = statusText(plugin.index.index, plugin.host.getClock())
    mainEl.setText(s.main)
    reminderEl.setText(s.reminders > 0 ? `リマインド ${s.reminders}` : '')
    reminderEl.toggleClass('is-hidden', s.reminders === 0)
  }
  update()
  plugin.register(plugin.index.onChange(update))
  plugin.registerInterval(window.setInterval(update, 60_000))
}
