import { describe, it, expect } from 'vitest'
import { DEFAULT_SETTINGS, mergeSettings } from '../../src/settings/settings'

describe('mergeSettings', () => {
  it('undefined なら既定と同じ値（並びの移行は済み扱い）で、errors は 0 件', () => {
    const { settings, errors } = mergeSettings(undefined)
    expect(settings).toEqual({ ...DEFAULT_SETTINGS, dashboard: { ...DEFAULT_SETTINGS.dashboard, sortModeMigrated: true } })
    expect(errors).toEqual([])
  })

  it('TASK-71 AC1: 既定の並びは priority・sortModeMigrated は false。保存なし（新しい利用者）は priority・true・migrated false', () => {
    expect(DEFAULT_SETTINGS.dashboard.sortMode).toBe('priority')
    expect(DEFAULT_SETTINGS.dashboard.sortModeMigrated).toBe(false)
    const r = mergeSettings(undefined)
    expect(r.settings.dashboard.sortMode).toBe('priority')
    expect(r.settings.dashboard.sortModeMigrated).toBe(true)
    expect(r.migrated).toBe(false)
  })

  it('TASK-71 AC2: sortModeMigrated のない保存の standard は priority に移る（migrated true）。nextMilestone は保つ', () => {
    const a = mergeSettings({ dashboard: { sortMode: 'standard' } })
    expect(a.settings.dashboard).toMatchObject({ sortMode: 'priority', sortModeMigrated: true })
    expect(a.migrated).toBe(true)
    const b = mergeSettings({ dashboard: { sortMode: 'nextMilestone' } })
    expect(b.settings.dashboard).toMatchObject({ sortMode: 'nextMilestone', sortModeMigrated: true })
    expect(b.migrated).toBe(true)
  })

  it('TASK-71 AC3: sortModeMigrated が true なら、standard のままでも priority に変えない（migrated false）', () => {
    const r = mergeSettings({ dashboard: { sortMode: 'standard', sortModeMigrated: true } })
    expect(r.settings.dashboard.sortMode).toBe('standard')
    expect(r.migrated).toBe(false)
  })

  it('TASK-71 AC4: 移行した設定をもう一度読むと migrated は false', () => {
    const first = mergeSettings({ dashboard: { sortMode: 'standard' } })
    expect(first.migrated).toBe(true)
    expect(mergeSettings(JSON.parse(JSON.stringify(first.settings))).migrated).toBe(false)
  })

  it('TASK-71 AC5: sortMode の不正な値は errors・既定の priority。sortModeMigrated が boolean でなければ errors で、移行を行う', () => {
    const a = mergeSettings({ dashboard: { sortMode: 'x', sortModeMigrated: true } })
    expect(a.errors.some((e) => e.startsWith('dashboard.sortMode'))).toBe(true)
    expect(a.settings.dashboard.sortMode).toBe('priority')
    const b = mergeSettings({ dashboard: { sortMode: 'standard', sortModeMigrated: 'yes' } })
    expect(b.errors.some((e) => e.startsWith('dashboard.sortModeMigrated'))).toBe(true)
    expect(b.settings.dashboard).toMatchObject({ sortMode: 'priority', sortModeMigrated: true })
    expect(b.migrated).toBe(true)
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
    expect(settings).toEqual({ ...DEFAULT_SETTINGS, dashboard: { ...DEFAULT_SETTINGS.dashboard, sortModeMigrated: true } })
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
    expect(settings.gantt).toEqual({ writeTarget: 'plan', scale: 'hour', look: {}, showFileRows: true, showSpecialProjects: false })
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

  it('AC4（TASK-103）: gantt.showFileRows は既定で true。false は読み、型違い（文字）は true のまま errors に 1 件入る', () => {
    expect(mergeSettings(undefined).settings.gantt.showFileRows).toBe(true)
    expect(mergeSettings({ gantt: { showFileRows: false } }).settings.gantt.showFileRows).toBe(false)
    const bad = mergeSettings({ gantt: { showFileRows: 'no' } })
    expect(bad.settings.gantt.showFileRows).toBe(true)
    expect(bad.errors).toHaveLength(1)
  })

  it('AC4（TASK-104）: gantt.showSpecialProjects は既定で false。true は読み、errors は空', () => {
    expect(mergeSettings(undefined).settings.gantt.showSpecialProjects).toBe(false)
    const on = mergeSettings({ gantt: { showSpecialProjects: true } })
    expect(on.settings.gantt.showSpecialProjects).toBe(true)
    expect(on.errors).toEqual([])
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

  it('TASK-75：保存された dateHintEnabled は知らない項目として捨て、errors に入れない', () => {
    const r = mergeSettings({ dateHintEnabled: false })
    expect(r.errors).toEqual([])
    expect('dateHintEnabled' in r.settings).toBe(false)
  })

  it('オブジェクトでない保存値（文字・配列）は既定のまま errors 1 件', () => {
    for (const bad of ['x', 3, [1]]) {
      const { settings, errors } = mergeSettings(bad)
      expect(settings).toEqual({ ...DEFAULT_SETTINGS, dashboard: { ...DEFAULT_SETTINGS.dashboard, sortModeMigrated: true } })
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
    expect('dateHintEnabled' in s).toBe(false) // TASK-75：設定の項目を消した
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

  it('TASK-83 AC1: parser.addDoneOnCheck は既定 false、保存した true が読まれ、boolean でない値は既定のまま errors 1 件', () => {
    expect(mergeSettings(undefined).settings.parser.addDoneOnCheck).toBe(false)
    const on = mergeSettings({ parser: { addDoneOnCheck: true } })
    expect(on.settings.parser.addDoneOnCheck).toBe(true)
    expect(on.errors).toHaveLength(0)
    const bad = mergeSettings({ parser: { addDoneOnCheck: 'yes' } })
    expect(bad.settings.parser.addDoneOnCheck).toBe(false)
    expect(bad.errors).toHaveLength(1)
    expect(bad.errors[0]).toContain('parser.addDoneOnCheck')
  })

  it('TASK-84 AC1: timeStepMinutes の既定は 15。5・10・15・30・60 の数は読み、ほかの数・文字は既定のまま errors 1 件', () => {
    expect(mergeSettings(undefined).settings.timeStepMinutes).toBe(15)
    expect(mergeSettings({ timeStepMinutes: 30 }).settings.timeStepMinutes).toBe(30)
    expect(mergeSettings({ timeStepMinutes: 30 }).errors).toHaveLength(0)
    const seven = mergeSettings({ timeStepMinutes: 7 })
    expect(seven.settings.timeStepMinutes).toBe(15)
    expect(seven.errors).toHaveLength(1)
    expect(seven.errors[0]).toContain('timeStepMinutes')
    const text = mergeSettings({ timeStepMinutes: '30' })
    expect(text.settings.timeStepMinutes).toBe(15)
    expect(text.errors).toHaveLength(1)
  })

  it('TASK-96 AC1: refreshDelayMs の既定は 150。50・1000 の数はその値のまま errors が空', () => {
    expect(mergeSettings(undefined).settings.refreshDelayMs).toBe(150)
    const fast = mergeSettings({ refreshDelayMs: 50 })
    expect(fast.settings.refreshDelayMs).toBe(50)
    expect(fast.errors).toHaveLength(0)
    const slow = mergeSettings({ refreshDelayMs: 1000 })
    expect(slow.settings.refreshDelayMs).toBe(1000)
    expect(slow.errors).toHaveLength(0)
  })

  it('TASK-96 AC2: refreshDelayMs が選べない数（120）や文字（150）なら、既定の 150 のまま errors 1 件（文に refreshDelayMs を含む）', () => {
    const odd = mergeSettings({ refreshDelayMs: 120 })
    expect(odd.settings.refreshDelayMs).toBe(150)
    expect(odd.errors).toHaveLength(1)
    expect(odd.errors[0]).toContain('refreshDelayMs')
    const text = mergeSettings({ refreshDelayMs: '150' })
    expect(text.settings.refreshDelayMs).toBe(150)
    expect(text.errors).toHaveLength(1)
    expect(text.errors[0]).toContain('refreshDelayMs')
  })

  it('TASK-100 AC1: calendar.showTodo・showCarry・showAllday の既定は true。false は読み、文字は既定の true のまま errors 1 件（文に calendar.showTodo を含む）', () => {
    expect(mergeSettings(undefined).settings.calendar).toEqual({ showWeekend: true, showLineTime: false, showTodo: true, showCarry: true, showAllday: true, overlapMore: false })
    const saved = mergeSettings({ calendar: { showCarry: false } })
    expect(saved.settings.calendar).toEqual({ showWeekend: true, showLineTime: false, showTodo: true, showCarry: false, showAllday: true, overlapMore: false })
    expect(saved.errors).toEqual([])
    const text = mergeSettings({ calendar: { showTodo: 'false' } })
    expect(text.settings.calendar.showTodo).toBe(true)
    expect(text.errors).toHaveLength(1)
    expect(text.errors[0]).toContain('calendar.showTodo')
  })

  it('TASK-111 AC1: calendar.overlapMore の既定は false。保存値 true は true で読み、文字 "true" は false のまま errors 1 件（文に calendar.overlapMore を含む）', () => {
    expect(mergeSettings(undefined).settings.calendar.overlapMore).toBe(false)
    const saved = mergeSettings({ calendar: { overlapMore: true } })
    expect(saved.settings.calendar.overlapMore).toBe(true)
    expect(saved.errors).toEqual([])
    const text = mergeSettings({ calendar: { overlapMore: 'true' } })
    expect(text.settings.calendar.overlapMore).toBe(false)
    expect(text.errors).toHaveLength(1)
    expect(text.errors[0]).toContain('calendar.overlapMore')
  })

  it('返した設定を書き換えても既定は変わらない', () => {
    const { settings } = mergeSettings(undefined)
    settings.parser.hiddenHeadings.push('X')
    settings.quickDays.push('d+1')
    expect(DEFAULT_SETTINGS.parser.hiddenHeadings).toEqual([])
    expect(DEFAULT_SETTINGS.quickDays).toHaveLength(4)
  })
})
