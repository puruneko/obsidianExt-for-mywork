import { Notice } from 'obsidian'
import { clockText, dueReminders, markNotified, noticeText, pruneNotified, type DueReminder } from '../features/reminders'
import { openThenMarkRead } from '../features/inbox'
import { openAtLine } from './navigate'
import type MyworkPlugin from '../main'

/** 通知のクリック（Notice・OS 通知の両方）：該当の行へ移り、既読にする。ファイルが無くても既読にする（利用者は通知を見て操作した） */
async function openReminder(plugin: MyworkPlugin, r: DueReminder): Promise<void> {
  await openThenMarkRead(
    () => openAtLine(plugin.app, r.path, r.line),
    () => plugin.markRead(r.id, r.at),
  )
}

/** 1 つのリマインド・通知を知らせる：Notice（10 秒。クリックで該当の行へ）と、許可があれば OS の通知（クリックも同じ） */
function notify(r: DueReminder, plugin: MyworkPlugin): void {
  const n = new Notice(noticeText(r), 10_000)
  const el = n.noticeEl
  el.addClass('mw-notice-jump')
  el.setAttribute('data-testid', 'mw-notice')
  el.setAttribute('aria-label', 'クリックで該当の行へ移る')
  el.addEventListener('click', () => {
    void openReminder(plugin, r)
    n.hide()
  })
  if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    const os = new Notification(r.title, { body: clockText(r.at) })
    os.onclick = () => {
      window.focus()
      void openReminder(plugin, r)
      os.close()
    }
  }
}

/**
 * リマインド（##リマインド）と通知（@通知）を、その時刻に 1 回知らせる（元の spec の A2・doc-20 の 1.12）。通知の設定（settings.notifications）は見ない（必ず知らせる）。
 * プラグインを読んだとき（onLayoutReady の後）と、1 分ごと（分の頭にそろえる）に確かめる。
 * 知らせたものは notified（プラグインのデータ）に id と時刻で覚え、同じものを 2 回知らせない。
 */
export function registerNotifier(plugin: MyworkPlugin): void {
  const check = () => {
    const clock = plugin.host.getClock()
    const pruned = pruneNotified(plugin.getNotified(), clock.today)
    const due = dueReminders(plugin.index.index, clock, pruned)
    for (const r of due) notify(r, plugin)
    const next = markNotified(pruned, due)
    // 変わったときだけ保存する
    if (due.length > 0 || Object.keys(next).length !== Object.keys(plugin.getNotified()).length) void plugin.setNotified(next)
  }

  plugin.app.workspace.onLayoutReady(check)

  // 1 分ごと。分の頭（00 秒の少し後）にそろえて、リマインドの時刻から 1 秒ほどで知らせる
  const msToNextMinute = 60_000 - (Date.now() % 60_000) + 500
  const first = window.setTimeout(() => {
    check()
    plugin.registerInterval(window.setInterval(check, 60_000))
  }, msToNextMinute)
  plugin.register(() => window.clearTimeout(first))
}
