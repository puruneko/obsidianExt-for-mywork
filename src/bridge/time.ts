// 時間の値（パーサーの TimeValue）→ 各ビューの時間の形（Obsidian に触れない）。
import { firstDate, lastDate, type TimeValue } from 'mywork-md-parser'
import type { CalRole, CalTime, MoveTarget } from 'svelte-calendar-lib'
import type { GanttSpan } from 'svelte-gantt-lib'

/** パーサーの時間の値を、ガントの期間の値にする（仮の印 tentative は外す。形は同じ） */
export function toGanttSpan(v: TimeValue): GanttSpan {
  switch (v.type) {
    case 'date':
      return { type: 'date', date: v.date }
    case 'instant':
      return { type: 'instant', date: v.date, time: v.time }
    case 'timeRange':
      return { type: 'timeRange', date: v.date, start: v.start, end: v.end }
    case 'dateRange':
      return { type: 'dateRange', start: v.start, end: v.end }
    case 'dateTimeRange':
      return { type: 'dateTimeRange', start: { ...v.start }, end: { ...v.end } }
  }
}

/** ガントの期間の値を、パーサーの時間の値にする（仮ではない） */
export function fromGanttSpan(s: GanttSpan): TimeValue {
  switch (s.type) {
    case 'date':
      return { type: 'date', date: s.date, tentative: false }
    case 'instant':
      return { type: 'instant', date: s.date, time: s.time, tentative: false }
    case 'timeRange':
      return { type: 'timeRange', date: s.date, start: s.start, end: s.end, tentative: false }
    case 'dateRange':
      return { type: 'dateRange', start: s.start, end: s.end, tentative: false }
    case 'dateTimeRange':
      return { type: 'dateTimeRange', start: { ...s.start }, end: { ...s.end }, tentative: false }
  }
}

/** カレンダーの動かし先（MoveTarget）を、パーサーの時間の値にする（仮ではない） */
export function fromMoveTarget(t: MoveTarget): TimeValue {
  switch (t.type) {
    case 'date':
      return { type: 'date', date: t.date, tentative: false }
    case 'range':
      return { type: 'timeRange', date: t.date, start: t.start, end: t.end, tentative: false }
    case 'instant':
      return { type: 'instant', date: t.date, time: t.time, tentative: false }
    case 'dateRange': // 帯を動かしたとき（calendar の TASK-28 で増えた。終わりの日を含む）
      return { type: 'dateRange', start: t.start, end: t.end, tentative: false }
  }
}

/** '09:00' → '9:00'（ラベル用。先頭の 0 を除く） */
const shortTime = (hhmm: string): string => `${Number(hhmm.slice(0, 2))}:${hhmm.slice(3, 5)}`

/**
 * TimeValue を、カレンダーの役割（role）に合う時間の形にする。
 * - todo・deadlineChip：日付だけ（始まりの日）
 * - band：1 日なら日付、日の範囲なら dateRange（終わりの日を含む）。日をまたぐ時刻の範囲は、
 *   dateRange にして label に始まりの時刻（'9:00〜'）を添える
 * - block・quickSlot：同じ日の時刻の範囲（一瞬は、始まりと終わりが同じ）
 * - line・deadline：一瞬（時刻の範囲は始まりの時刻）
 * 時刻のない値を時刻が要る role に渡したときは、日付だけの時刻（00:00）として扱う。
 */
export function toCalTime(v: TimeValue, role: CalRole): CalTime {
  const date = firstDate(v)
  const start = v.type === 'instant' ? v.time : v.type === 'timeRange' ? v.start : v.type === 'dateTimeRange' ? v.start.time : '00:00'

  switch (role) {
    case 'todo':
    case 'deadlineChip':
      return { type: 'date', date }
    case 'band':
      if (v.type === 'dateRange') return { type: 'dateRange', start: v.start, end: v.end }
      if (v.type === 'dateTimeRange') return { type: 'dateRange', start: v.start.date, end: v.end.date, label: `${shortTime(v.start.time)}〜` }
      return firstDate(v) === lastDate(v) ? { type: 'date', date } : { type: 'dateRange', start: date, end: lastDate(v) }
    case 'block':
    case 'quickSlot':
      if (v.type === 'timeRange') return { type: 'range', date, start: v.start, end: v.end }
      return { type: 'range', date, start, end: start }
    case 'line':
    case 'deadline':
      return { type: 'instant', date, time: start }
  }
}
