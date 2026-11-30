// カレンダーの「設定」の小窓の行と、小窓で変えた値を設定に入れる変換（TASK-59）。Obsidian に触れない。
// 値は plugin.settings の 1 か所だけが持つ。小窓のための写しは作らない（Obsidian の設定ページと同じデータを読み書きする）。
import { DEFAULT_LAYOUT_RULES } from 'mywork-design-tokens'
import type { CalendarSettingItem } from 'svelte-calendar-lib'
import { checkTimeRange } from '../features/settings-input'
import type { MyworkSettings } from '../settings/settings'

/** 昼休みが「なし」（null）のとき、小窓に出す時刻 */
const DEFAULT_LUNCH = { start: '12:00', end: '13:00' }

/** 数の項目の範囲（今日やるに出す行の数・月の表示の 1 日に出す行の数） */
const TODO_ROWS = { min: 3, max: 8 }
const MONTH_ROWS = { min: 2, max: 8 }

/** 小窓の 9 行（この順）。値は設定から読む */
export function calendarSettingItems(s: MyworkSettings): CalendarSettingItem[] {
  const lunch = s.parser.lunch ?? DEFAULT_LUNCH
  return [
    { key: 'businessHours', type: 'timeRange', label: '営業時間', start: s.parser.workdayStart, end: s.parser.workdayEnd },
    { key: 'lunch', type: 'timeRange', label: '昼休み', start: lunch.start, end: lunch.end },
    { key: 'showLineTime', type: 'switch', label: '線の予定に時刻を出す', value: s.calendar.showLineTime },
    {
      key: 'todoRows',
      type: 'number',
      label: '今日やるに出す行の数',
      value: s.layoutRules.allday?.todoRows ?? DEFAULT_LAYOUT_RULES.allday.todoRows,
      ...TODO_ROWS,
      step: 1,
    },
    {
      key: 'monthRows',
      type: 'number',
      label: '月の表示の 1 日に出す行の数',
      value: s.layoutRules.month?.rows ?? DEFAULT_LAYOUT_RULES.month.rows,
      ...MONTH_ROWS,
      step: 1,
    },
    { key: 'showTodo', type: 'switch', label: '今日やるを出す', value: s.calendar.showTodo },
    { key: 'showCarry', type: 'switch', label: '持ち越しを出す', value: s.calendar.showCarry },
    { key: 'showAllday', type: 'switch', label: '全日を出す', value: s.calendar.showAllday },
    { key: 'overlapMore', type: 'switch', label: '重なりを＋nにまとめる', value: s.calendar.overlapMore },
  ]
}

const isRange = (v: unknown): v is { start: string; end: string } =>
  typeof v === 'object' && v !== null && typeof (v as { start?: unknown }).start === 'string' && typeof (v as { end?: unknown }).end === 'string'

const isIntIn = (v: unknown, r: { min: number; max: number }): v is number => typeof v === 'number' && Number.isInteger(v) && v >= r.min && v <= r.max

/** 小窓で変えた値を、設定に入れる（s を書き換える）。知らない key・型の違う value・範囲の外は、何もしない */
export function applyCalendarSetting(s: MyworkSettings, key: string, value: unknown): void {
  switch (key) {
    case 'businessHours': {
      if (!isRange(value)) return
      const r = checkTimeRange(value.start, value.end)
      if (!r.ok) return
      s.parser.workdayStart = r.start
      s.parser.workdayEnd = r.end
      return
    }
    case 'lunch': {
      if (!isRange(value)) return
      const r = checkTimeRange(value.start, value.end)
      if (!r.ok) return
      s.parser.lunch = { start: r.start, end: r.end }
      return
    }
    case 'showLineTime':
      if (typeof value === 'boolean') s.calendar.showLineTime = value
      return
    case 'showTodo':
      if (typeof value === 'boolean') s.calendar.showTodo = value
      return
    case 'showCarry':
      if (typeof value === 'boolean') s.calendar.showCarry = value
      return
    case 'showAllday':
      if (typeof value === 'boolean') s.calendar.showAllday = value
      return
    case 'overlapMore':
      if (typeof value === 'boolean') s.calendar.overlapMore = value
      return
    case 'todoRows':
      if (isIntIn(value, TODO_ROWS)) s.layoutRules = { ...s.layoutRules, allday: { ...s.layoutRules.allday, todoRows: value } }
      return
    case 'monthRows':
      if (isIntIn(value, MONTH_ROWS)) s.layoutRules = { ...s.layoutRules, month: { ...s.layoutRules.month, rows: value } }
      return
  }
}
