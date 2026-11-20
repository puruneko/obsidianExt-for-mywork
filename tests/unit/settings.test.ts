import { describe, it, expect } from 'vitest'
import { DEFAULT_SETTINGS, mergeSettings } from '../../src/settings/settings'

describe('mergeSettings', () => {
  it('undefined なら既定と同じ値で、errors は 0 件', () => {
    const { settings, errors } = mergeSettings(undefined)
    expect(settings).toEqual(DEFAULT_SETTINGS)
    expect(errors).toEqual([])
  })

  it('型の違う項目（parser.otherFile が数）は既定のまま、errors 1 件', () => {
    const { settings, errors } = mergeSettings({ parser: { otherFile: 3 } })
    expect(settings.parser.otherFile).toBe('_その他.md')
    expect(errors).toHaveLength(1)
    expect(errors[0]).toContain('parser.otherFile')
  })

  it('AC7: 古い設定（parser.projectFolder・parser.meetingFolder・weeklyReportFolder を含む）を読んでも Error にならず、ほかの項目が読める', () => {
    const { settings, errors } = mergeSettings({
      parser: { projectFolder: '案件/', meetingFolder: '会議/', workdayStart: '08:30' },
      weeklyReportFolder: '週報/',
      shelfOpenLimit: 7,
    })
    expect(errors).toEqual([])
    expect(settings.parser.workdayStart).toBe('08:30')
    expect(settings.shelfOpenLimit).toBe(7)
    expect(settings).not.toHaveProperty('weeklyReportFolder')
    expect(settings.parser).not.toHaveProperty('projectFolder')
    expect(settings.parser).not.toHaveProperty('meetingFolder')
  })

  it('知らない項目は捨てて、既定と同じ値・errors 0 件', () => {
    const { settings, errors } = mergeSettings({ foo: 1 })
    expect(settings).toEqual(DEFAULT_SETTINGS)
    expect(settings).not.toHaveProperty('foo')
    expect(errors).toEqual([])
  })

  it('正しい値は既定に重なる（入れ子・配列・昼休みなし）', () => {
    const { settings, errors } = mergeSettings({
      shelfOpenLimit: 5,
      parser: { workdayStart: '08:30', lunch: null, extraHolidays: ['2026-12-29'] },
      gantt: { scale: 'hour' },
      ics: { folder: '予定/' },
    })
    expect(errors).toEqual([])
    expect(settings.shelfOpenLimit).toBe(5)
    expect(settings.parser.workdayStart).toBe('08:30')
    expect(settings.parser.workdayEnd).toBe('19:00') // 書かなかった項目は既定
    expect(settings.parser.lunch).toBeNull()
    expect(settings.parser.extraHolidays).toEqual(['2026-12-29'])
    expect(settings.gantt).toEqual({ writeTarget: 'plan', scale: 'hour', look: {} })
    expect(settings.ics).toEqual({ mode: 'manual', folder: '予定/', url: '' })
  })

  it('AC6: gantt.look は範囲に入る数だけ使い、範囲の外・数でない値・壊れた形は既定（{}）として読む', () => {
    expect(mergeSettings({ gantt: { look: { rowPx: 28, fontPx: 14, indentPx: 8 } } }).settings.gantt.look).toEqual({ rowPx: 28, fontPx: 14, indentPx: 8 })
    expect(mergeSettings({ gantt: { look: { rowPx: 100 } } }).settings.gantt.look).toEqual({})
    expect(mergeSettings({ gantt: { look: { rowPx: '28', fontPx: 9, indentPx: NaN, other: 1 } } }).settings.gantt.look).toEqual({})
    expect(mergeSettings({ gantt: { look: { rowPx: 28, fontPx: 99 } } }).settings.gantt.look).toEqual({ rowPx: 28 })
    expect(mergeSettings({ gantt: { look: 'x' } }).settings.gantt.look).toEqual({})
    expect(mergeSettings({ gantt: { look: [1] } }).settings.gantt.look).toEqual({})
  })

  it('決まった値以外（gantt.scale）・配列の中身の型違いは既定のまま errors に入る', () => {
    const { settings, errors } = mergeSettings({
      gantt: { scale: 'week' },
      quickDays: ['today', 1],
    })
    expect(settings.gantt.scale).toBe('day')
    expect(settings.quickDays).toEqual(DEFAULT_SETTINGS.quickDays)
    expect(errors).toHaveLength(2)
  })

  it('オブジェクトでない保存値（文字・配列）は既定のまま errors 1 件', () => {
    for (const bad of ['x', 3, [1]]) {
      const { settings, errors } = mergeSettings(bad)
      expect(settings).toEqual(DEFAULT_SETTINGS)
      expect(errors).toHaveLength(1)
    }
  })

  it('既定の値は doc-20 の 1.2 の表のとおり', () => {
    const s = DEFAULT_SETTINGS
    expect(s.parser.otherFile).toBe('_その他.md')
    expect(s.parser.workdayStart).toBe('09:00')
    expect(s.parser.workdayEnd).toBe('19:00')
    expect(s.parser.lunch).toEqual({ start: '12:00', end: '13:00' })
    expect(s.parser.defaultDurationMin).toBe(30)
    expect(s.quickDays).toEqual(['today', 'tomorrow', 'bd+5', 'bd+10'])
    expect(s.dateHintEnabled).toBe(true)
    expect(s.askGoalOnStart).toBe(true)
    expect(s.shelfOpenLimit).toBe(10)
    expect(s.parser.hiddenHeadings).toEqual([]) // markdownParser の M9 で既定が空になった
    expect(s.templateFolder).toBe('')
    expect(s.projectTemplateFile).toBe('')
    expect(s.tagStyles.map((t) => t.tag)).toEqual(['MTGメモ', 'メモ'])
    expect(s.layoutRules).toEqual({})
    expect(s.notifications).toBe(true)
    expect(s.ics).toEqual({ mode: 'manual', folder: '外部予定/', url: '' })
  })

  it('返した設定を書き換えても既定は変わらない', () => {
    const { settings } = mergeSettings(undefined)
    settings.parser.hiddenHeadings.push('X')
    settings.quickDays.push('d+1')
    expect(DEFAULT_SETTINGS.parser.hiddenHeadings).toEqual([])
    expect(DEFAULT_SETTINGS.quickDays).toHaveLength(4)
  })
})
