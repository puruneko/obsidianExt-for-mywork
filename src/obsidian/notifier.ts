import { Notice } from 'obsidian'
import { dueReminders, markNotified, pruneNotified, type DueReminder } from '../features/reminders'
import type MyworkPlugin from '../main'

/** 'YYYY-MM-DDTHH:MM' → 'H:MM'（9:00・15:00） */
const clockText = (at: string): string => `${Number(at.slice(11, 13))}:${at.slice(14, 16)}`

/** 知らせの言葉（種類で変える。リマインドは「リマインド：」、@通知は「通知：」） */
const LABEL: Record<DueReminder['kind'], string> = { remind: 'リマインド', notify: '通知' }

/** 1 つのリマインド・通知を知らせる：Notice（10 秒）と、許可があれば OS の通知 */
function notify(r: DueReminder): void {
  const time = clockText(r.at)
  new Notice(`${LABEL[r.kind]}：${r.title}（${time}）`, 10_000)
  if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    new Notification(r.title, { body: time })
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
    for (const r of due) notify(r)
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
