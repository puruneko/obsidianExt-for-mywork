// パーサーの結果 → かんばん（svelte-kanban-lib）のカード（doc-20 の 1.4）。Obsidian に触れない。
import { KINDS, STATES } from 'mywork-design-tokens'
import {
  contextRows,
  doneChip,
  dueChip,
  endOfWeek,
  firstDate,
  planChip,
  scheduleChip,
  startOfWeek,
  type Clock,
  type TaskRef,
  type TimeValue,
  type VaultIndex,
} from 'mywork-md-parser'
import type { KanbanCard } from 'svelte-kanban-lib'
import type { MyworkSettings } from '../settings/settings'
import { taskKey } from './dashboard'

const isTimeValue = (v: unknown): v is TimeValue => typeof v === 'object' && v !== null && !Array.isArray(v) && 'type' in v

/** メタ行の時間の値（書き方が正しく、空でないときだけ） */
function timeOf(ref: TaskRef, prop: 'due' | 'schedule' | 'plan' | 'done'): TimeValue | null {
  const m = ref.item.props[prop]
  return m && m.valid && !m.empty && isTimeValue(m.value) ? m.value : null
}

/** 'YYYY-MM-DD' → 'M/D'（年が今年でなければ 'YYYY/M/D'） */
function monthDay(ymd: string, clock: Clock): string {
  const [y, m, d] = ymd.split('-').map(Number)
  return y === Number(clock.today.slice(0, 4)) ? `${m}/${d}` : `${y}/${m}/${d}`
}

/**
 * 日の範囲の文字（'11/11–11/13'）。パーサーの scheduleChip・planChip は日の範囲の始まりを「明日」などの言葉にしてしまい、
 * パーサー自身の説明（日の範囲は 11/5–11/12）と、かんばんのデモの文字（想定 11/11–11/13）と合わないので、日の範囲だけここで作る。
 */
const dateRangeText = (v: Extract<TimeValue, { type: 'dateRange' }>, clock: Clock): string => `${monthDay(v.start, clock)}–${monthDay(v.end, clock)}`

/** 日時のチップ 1 つ。期限→実施日時→想定期間の順で最初のもの。完了のカードは完了した日。なければ undefined */
function chipOf(ref: TaskRef, clock: Clock): KanbanCard['chip'] {
  const item = ref.item
  if (item.state === 'done') {
    const done = timeOf(ref, 'done')
    return done ? { text: doneChip(done), overdue: false } : undefined
  }
  const due = timeOf(ref, 'due')
  if (due) return dueChip(due, clock)
  const schedule = timeOf(ref, 'schedule')
  if (schedule) {
    const text = schedule.type === 'dateRange' ? dateRangeText(schedule, clock) : scheduleChip(schedule, clock, { kind: item.kind })
    return { text, overdue: false }
  }
  const plan = timeOf(ref, 'plan')
  if (plan) return { text: plan.type === 'dateRange' ? `想定 ${dateRangeText(plan, clock)}` : planChip(plan, clock), overdue: false }
  return undefined
}

/** 今週に完了したか（@DONE が今週。月曜〜日曜） */
function doneThisWeek(ref: TaskRef, clock: Clock): boolean {
  const done = timeOf(ref, 'done')
  if (!done) return false
  const d = firstDate(done)
  return d >= startOfWeek(clock.today) && d <= endOfWeek(clock.today)
}

/**
 * かんばんのカード：終わっていないタスクと、今週の完了。
 * 相手の名前（person）は、種類が依頼・他人の作業のときの @関係者 の最初の名前。
 * 所属の行（context）は、contextRows の題を ` › ` でつないだもの（タスク自身は入れない）。
 */
export function toKanbanCards(index: VaultIndex, clock: Clock, settings: MyworkSettings): KanbanCard[] {
  return index
    .tasks()
    .filter((ref) => ref.item.state !== null && (!STATES[ref.item.state].closed || (ref.item.state === 'done' && doneThisWeek(ref, clock))))
    .map((ref) => {
      const item = ref.item
      const people = item.props.people?.value
      const person = (item.kind === 'request' || item.kind === 'others') && Array.isArray(people) && people.length > 0 ? people[0] : undefined
      const chip = chipOf(ref, clock)
      const context = contextRows(ref, settings.parser).map((r) => r.title).join(' › ')
      return {
        id: taskKey(ref.path, item.line),
        title: item.title,
        state: item.state!,
        shape: KINDS[item.kind],
        ...(person !== undefined ? { person } : {}),
        ...(chip ? { chip } : {}),
        ...(context !== '' ? { context } : {}),
        ...(ref.project ? { project: ref.project.name } : {}),
      }
    })
}
