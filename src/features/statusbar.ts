// ステータスバーの文字（Obsidian に触れない。単体テストする）。
import { STATES } from 'mywork-design-tokens'
import { isOverdue, todayEntries, type Clock, type TaskRef, type TimeValue, type VaultIndex } from 'mywork-md-parser'

/** 終わっていないタスク（完了・中止でない） */
const isOpen = (t: TaskRef): boolean => !t.item.state || !STATES[t.item.state].closed

const timeValueOf = (t: TaskRef, prop: 'due' | 'schedule'): TimeValue | null => {
  const v = t.item.props[prop]?.value
  return v && typeof v === 'object' && !Array.isArray(v) && 'type' in v ? (v as TimeValue) : null
}

/**
 * 過ぎて終わっていないリマインド（##リマインド のタスクで、一瞬の実施日時がいま以前のもの）。
 * いちばん古いものが先頭。
 */
export function pastReminders(index: VaultIndex, clock: Clock): TaskRef[] {
  const at = (t: TaskRef): string | null => {
    const v = timeValueOf(t, 'schedule')
    return v && v.type === 'instant' ? `${v.date}T${v.time}` : null
  }
  return index
    .tasks()
    .filter((t) => t.item.kind === 'remind' && isOpen(t))
    .flatMap((t) => {
      const when = at(t)
      return when !== null && when <= clock.now ? [{ t, when }] : []
    })
    .sort((a, b) => (a.when < b.when ? -1 : a.when > b.when ? 1 : 0))
    .map((x) => x.t)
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
