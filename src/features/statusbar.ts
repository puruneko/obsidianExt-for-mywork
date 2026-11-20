// ステータスバーの文字（Obsidian に触れない。単体テストする）。
import { STATES } from 'mywork-design-tokens'
import { isOverdue, notifiesOf, todayEntries, type Clock, type TaskRef, type TimeValue, type VaultIndex } from 'mywork-md-parser'

/** 終わっていないタスク（完了・中止でない） */
const isOpen = (t: TaskRef): boolean => !t.item.state || !STATES[t.item.state].closed

const timeValueOf = (t: TaskRef, prop: 'due' | 'schedule'): TimeValue | null => {
  const v = t.item.props[prop]?.value
  return v && typeof v === 'object' && !Array.isArray(v) && 'type' in v ? (v as TimeValue) : null
}

/**
 * 過ぎて終わっていないリマインド・通知。数えるのは次の 2 つ（doc-20 の 1.12）：
 * - リマインド（##リマインド のタスクで、一瞬の実施日時がいま以前のもの）。
 * - 通知（@通知 のうち、時刻がいま以前で、日付が今日より前のもの。今日の分は dueReminders が知らせるので数えない）。
 * 同じタスクは 1 件（過ぎたものが複数あっても。いちばん古い時刻で数える）。いちばん古いタスクが先頭。
 */
export function pastReminders(index: VaultIndex, clock: Clock): TaskRef[] {
  const oldest = new Map<string, { t: TaskRef; when: string }>()
  const add = (t: TaskRef, when: string): void => {
    const key = `${t.path}#${t.item.line}`
    const prev = oldest.get(key)
    if (!prev || when < prev.when) oldest.set(key, { t, when })
  }
  for (const t of index.tasks()) {
    if (!isOpen(t)) continue
    if (t.item.kind === 'remind') {
      const v = timeValueOf(t, 'schedule')
      if (v && v.type === 'instant' && `${v.date}T${v.time}` <= clock.now) add(t, `${v.date}T${v.time}`)
    }
    for (const n of notifiesOf(t.item)) {
      if (n.at.slice(0, 10) < clock.today && n.at <= clock.now) add(t, n.at)
    }
  }
  return [...oldest.values()].sort((a, b) => (a.when < b.when ? -1 : a.when > b.when ? 1 : 0)).map((x) => x.t)
}

/**
 * ステータスバーの文字。
 * main：「超過 n ・ 今日 n」（超過＝期限が過ぎた終わっていないタスクの数、今日＝今日の今日やるの数）。
 * reminders：過ぎて終わっていないリマインドの数（0 のときは出さない）。
 */
export function statusText(index: VaultIndex, clock: Clock): { main: string; reminders: number } {
  const overdue = index.tasks().filter((t) => {
    const due = timeValueOf(t, 'due')
    return isOpen(t) && due !== null && isOverdue(due, clock)
  }).length
  const today = todayEntries(index, clock.today, clock).length
  return { main: `超過 ${overdue} ・ 今日 ${today}`, reminders: pastReminders(index, clock).length }
}
