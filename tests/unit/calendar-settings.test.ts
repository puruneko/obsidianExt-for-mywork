import { describe, it, expect } from 'vitest'
import { applyCalendarSetting, calendarSettingItems } from '../../src/bridge/calendar-settings'
import { mergeSettings } from '../../src/settings/settings'

const fresh = () => mergeSettings(undefined).settings

describe('calendarSettingItems（設定の小窓の 9 行）', () => {
  it('TASK-111 AC2（TASK-100 AC2 の 8 行の期待を含む）: 既定の設定 → 9 行で、key の並びが businessHours・lunch・showLineTime・todoRows・monthRows・showTodo・showCarry・showAllday・overlapMore', () => {
    const items = calendarSettingItems(fresh())
    expect(items.map((i) => i.key)).toEqual(['businessHours', 'lunch', 'showLineTime', 'todoRows', 'monthRows', 'showTodo', 'showCarry', 'showAllday', 'overlapMore'])
    expect(items.map((i) => i.label)).toEqual([
      '営業時間',
      '昼休み',
      '線の予定に時刻を出す',
      '今日やるに出す行の数',
      '月の表示の 1 日に出す行の数',
      '今日やるを出す',
      '持ち越しを出す',
      '全日を出す',
      '重なりを＋nにまとめる',
    ])
    expect(items[8]).toEqual({ key: 'overlapMore', type: 'switch', label: '重なりを＋nにまとめる', value: false })
    expect(items[2]).toMatchObject({ type: 'switch', value: false })
    expect(items[3]).toMatchObject({ type: 'number', value: 5, min: 3, max: 8, step: 1 })
    expect(items[4]).toMatchObject({ type: 'number', min: 2, max: 8, step: 1 })
    expect(items[5]).toEqual({ key: 'showTodo', type: 'switch', label: '今日やるを出す', value: true })
    expect(items[6]).toEqual({ key: 'showCarry', type: 'switch', label: '持ち越しを出す', value: true })
    expect(items[7]).toEqual({ key: 'showAllday', type: 'switch', label: '全日を出す', value: true })
  })

  it('TASK-100 AC2: 持ち越しを false にすると、小窓の 7 行目の value が false', () => {
    const s = fresh()
    s.calendar.showCarry = false
    expect(calendarSettingItems(s)[6]).toEqual({ key: 'showCarry', type: 'switch', label: '持ち越しを出す', value: false })
  })

  it('営業時間は設定の workdayStart・workdayEnd。昼休みが null のときは 12:00〜13:00 を出す', () => {
    const s = fresh()
    s.parser.lunch = null
    const items = calendarSettingItems(s)
    expect(items[0]).toMatchObject({ type: 'timeRange', start: s.parser.workdayStart, end: s.parser.workdayEnd })
    expect(items[1]).toMatchObject({ start: '12:00', end: '13:00' })
  })

  it('設定の値（layoutRules・calendar）を読む', () => {
    const s = fresh()
    s.layoutRules = { allday: { todoRows: 7 }, month: { rows: 3 } }
    s.calendar.showLineTime = true
    const items = calendarSettingItems(s)
    expect(items[2]).toMatchObject({ value: true })
    expect(items[3]).toMatchObject({ value: 7 })
    expect(items[4]).toMatchObject({ value: 3 })
  })
})

describe('applyCalendarSetting（小窓で変えた値を設定に入れる）', () => {
  it('TASK-100 AC3: showTodo・showCarry・showAllday は false で false になり、真偽でない値では変わらない', () => {
    const s = fresh()
    for (const key of ['showTodo', 'showCarry', 'showAllday'] as const) {
      applyCalendarSetting(s, key, false)
      expect(s.calendar[key]).toBe(false)
      applyCalendarSetting(s, key, 'no')
      applyCalendarSetting(s, key, 1)
      expect(s.calendar[key]).toBe(false)
      applyCalendarSetting(s, key, true)
      expect(s.calendar[key]).toBe(true)
    }
  })

  it('TASK-111 AC3: overlapMore は true で true、false で false になり、真偽でない値（yes）では変わらない', () => {
    const s = fresh()
    applyCalendarSetting(s, 'overlapMore', true)
    expect(s.calendar.overlapMore).toBe(true)
    expect(calendarSettingItems(s)[8]).toMatchObject({ key: 'overlapMore', value: true })
    applyCalendarSetting(s, 'overlapMore', 'yes')
    expect(s.calendar.overlapMore).toBe(true)
    applyCalendarSetting(s, 'overlapMore', false)
    expect(s.calendar.overlapMore).toBe(false)
  })

  it('AC3: todoRows 7 → layoutRules.allday.todoRows が 7。99 は変わらない', () => {
    const s = fresh()
    applyCalendarSetting(s, 'todoRows', 7)
    expect(s.layoutRules.allday?.todoRows).toBe(7)
    applyCalendarSetting(s, 'todoRows', 99)
    expect(s.layoutRules.allday?.todoRows).toBe(7)
    applyCalendarSetting(s, 'todoRows', 2.5)
    applyCalendarSetting(s, 'todoRows', '6')
    expect(s.layoutRules.allday?.todoRows).toBe(7)
  })

  it('monthRows は 2〜8。layoutRules のほかの値は消さない', () => {
    const s = fresh()
    s.layoutRules = { allday: { bandRows: 4 } }
    applyCalendarSetting(s, 'monthRows', 6)
    applyCalendarSetting(s, 'todoRows', 4)
    expect(s.layoutRules).toEqual({ allday: { bandRows: 4, todoRows: 4 }, month: { rows: 6 } })
    applyCalendarSetting(s, 'monthRows', 1)
    expect(s.layoutRules.month?.rows).toBe(6)
  })

  it('businessHours → parser.workdayStart・workdayEnd。始めが終わり以後・形の違う値は何もしない', () => {
    const s = fresh()
    applyCalendarSetting(s, 'businessHours', { start: '08:00', end: '18:00' })
    expect([s.parser.workdayStart, s.parser.workdayEnd]).toEqual(['08:00', '18:00'])
    applyCalendarSetting(s, 'businessHours', { start: '19:00', end: '09:00' })
    applyCalendarSetting(s, 'businessHours', { start: 'あ', end: '09:00' })
    applyCalendarSetting(s, 'businessHours', 5)
    expect([s.parser.workdayStart, s.parser.workdayEnd]).toEqual(['08:00', '18:00'])
  })

  it('lunch → parser.lunch（null のときも { start, end } を作る）', () => {
    const s = fresh()
    s.parser.lunch = null
    applyCalendarSetting(s, 'lunch', { start: '12:30', end: '13:30' })
    expect(s.parser.lunch).toEqual({ start: '12:30', end: '13:30' })
    applyCalendarSetting(s, 'lunch', { start: '14:00', end: '13:00' })
    expect(s.parser.lunch).toEqual({ start: '12:30', end: '13:30' })
  })

  it('showLineTime は真偽だけ受ける', () => {
    const s = fresh()
    applyCalendarSetting(s, 'showLineTime', true)
    expect(s.calendar.showLineTime).toBe(true)
    applyCalendarSetting(s, 'showLineTime', 'false')
    expect(s.calendar.showLineTime).toBe(true)
  })

  it('知らない key は何も変えない', () => {
    const s = fresh()
    const before = structuredClone(s)
    applyCalendarSetting(s, 'ない key', 1)
    expect(s).toEqual(before)
  })
})

describe('mergeSettings：calendar', () => {
  it('既定は { showWeekend: true, showLineTime: false, showTodo・showCarry・showAllday: true }。真偽でない保存値は既定のまま', () => {
    expect(fresh().calendar).toEqual({ showWeekend: true, showLineTime: false, showTodo: true, showCarry: true, showAllday: true, overlapMore: false })
    const { settings, errors } = mergeSettings({ calendar: { showWeekend: 'no', showLineTime: true } })
    expect(settings.calendar).toEqual({ showWeekend: true, showLineTime: true, showTodo: true, showCarry: true, showAllday: true, overlapMore: false })
    expect(errors).toHaveLength(1)
  })
})
