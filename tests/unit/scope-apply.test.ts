import { describe, it, expect } from 'vitest'
import { VaultIndex, type Clock, type QueryConditions } from 'mywork-md-parser'
import type { CalendarItem } from 'svelte-calendar-lib'
import { mergeSettings } from '../../src/settings/settings'
import { toBoardVM, toMyViewVM, toNowVM, toWeeklyVM } from '../../src/bridge/dashboard'
import { toCalendarItems } from '../../src/bridge/calendar'
import { toKanbanCards } from '../../src/bridge/kanban'
import { narrowBoardVM, narrowCalendarItems, narrowKanbanCards, narrowMyViewVM, narrowNowVM, narrowWeeklyVM } from '../../src/bridge/scope-apply'
import { scopeKeys } from '../../src/features/scope'

const settings = mergeSettings(undefined).settings
const clock: Clock = { today: '2026-11-10', now: '2026-11-10T08:00' }
const range = { from: '2026-11-09', to: '2026-11-15' }
const ALWAYS = [settings.parser.otherFile, settings.parser.calendarFile]

const FILES: Record<string, string> = {
  '総務/行事.md': [
    '# 案件A',
    '- [>] A1 作業',
    '  - @実施日時: 2026-11-10T10:00/11:00',
    '- [ ] A2 作業',
    '  - @実施日時: 2026-11-10T13:00/14:00',
    '',
  ].join('\n'),
  '経理/年末.md': ['# 案件B', '- [>] B1 作業', '  - @実施日時: 2026-11-10T15:00/16:00', ''].join('\n'),
  '_calendar.md': ['## 2026-11', '- 小タスク枠 ##小タスク枠', '  - @実施日時: 2026-11-10T09:00/09:30', ''].join('\n'),
  '_その他.md': ['- [ ] O1 用事', '  - @実施日時: 2026-11-10T17:00/17:30', ''].join('\n'),
}

function makeIndex(): VaultIndex {
  const index = new VaultIndex(settings.parser)
  for (const [p, t] of Object.entries(FILES)) index.setFile(p, t)
  return index
}
const index = makeIndex()
const ICS = { id: 'ics:x', source: 'ics', title: '取り込んだ予定' } as unknown as CalendarItem
const titles = (items: { title: string }[]) => items.map((i) => i.title)

// TASK-90：持ち越しの真と写し（#carry）は、同じタスクの鍵で絞られるので、一緒に残り一緒に落ちる
describe('narrowCalendarItems：真と写し（#carry）（TASK-90）', () => {
  const carryIndex = new VaultIndex(settings.parser)
  carryIndex.setFile('総務/持ち越し.md', '# 総務の案件\n- [ ] 総務の持ち越し\n  - @実施日時: 2026-11-09T10:00/11:00\n')
  carryIndex.setFile('経理/持ち越し.md', '# 経理の案件\n- [ ] 経理の持ち越し\n  - @実施日時: 2026-11-09T10:00/11:00\n')
  const items = toCalendarItems(carryIndex, range, clock, [], settings)

  it('AC3: 範囲に入るタスクの真と写しが両方残り、範囲外のタスクの両方が落ちる', () => {
    expect(items.map((i) => i.id).sort()).toEqual(['経理/持ち越し.md#1', '経理/持ち越し.md#1#carry', '総務/持ち越し.md#1', '総務/持ち越し.md#1#carry'])
    const out = narrowCalendarItems(items, carryIndex, { type: 'folder', path: '総務/' }, clock, ALWAYS)
    expect(out.map((i) => i.id).sort()).toEqual(['総務/持ち越し.md#1', '総務/持ち越し.md#1#carry'])
  })
})

describe('narrowCalendarItems：カレンダー（TASK-53）', () => {
  const all = [...toCalendarItems(index, range, clock, [], settings), ICS]

  it('AC1: 範囲 folder 総務/ → A の予定と、_calendar.md の枠と、_その他.md の予定と、取り込んだ予定が残る。B の予定は消える', () => {
    const out = narrowCalendarItems(all, index, { type: 'folder', path: '総務/' }, clock, ALWAYS)
    const t = titles(out)
    expect(t).toEqual(expect.arrayContaining(['A1 作業', 'A2 作業', '小タスク枠', 'O1 用事', '取り込んだ予定']))
    expect(t).not.toContain('B1 作業')
  })

  it('AC1: 範囲 file 経理/年末.md → B の予定だけ（＋ いつも出すもの）', () => {
    const t = titles(narrowCalendarItems(all, index, { type: 'file', path: '経理/年末.md' }, clock, ALWAYS))
    expect(t).toContain('B1 作業')
    expect(t).not.toContain('A1 作業')
    expect(t).toContain('小タスク枠')
  })

  it('範囲が作れない（null）ときは、いつも出すものだけが残る', () => {
    const t = titles(narrowCalendarItems(all, index, null, clock, ALWAYS))
    expect(t).not.toContain('A1 作業')
    expect(t).toEqual(expect.arrayContaining(['小タスク枠', 'O1 用事', '取り込んだ予定']))
  })

  it('AC5: 範囲 vault は、絞る前と同じ中身', () => {
    expect(narrowCalendarItems(all, index, { type: 'vault' }, clock, ALWAYS)).toEqual(all)
  })
})

describe('narrowKanbanCards：かんばん', () => {
  const all = toKanbanCards(index, clock, settings)

  it('AC2: 範囲 file 経理/年末.md → B のタスクのカードだけ', () => {
    const out = narrowKanbanCards(all, index, { type: 'file', path: '経理/年末.md' }, clock)
    expect(titles(out)).toEqual(['B1 作業'])
  })

  it('AC5: 範囲 vault は、絞る前と同じ', () => {
    expect(narrowKanbanCards(all, index, { type: 'vault' }, clock)).toEqual(all)
  })
})

describe('ダッシュボードの絞り込み', () => {
  const board = toBoardVM(index, clock, settings)

  it('AC3: 案件のタブ・範囲 folder 経理/ → projects が B だけ。unowned は空', () => {
    const out = narrowBoardVM(board, index, { type: 'folder', path: '経理/' }, clock)
    expect(out.projects.map((p) => p.name)).toEqual(['案件B'])
    expect(out.projects[0].tasks.map((t) => t.title)).toEqual(['B1 作業'])
    expect(out.unowned).toEqual([])
    // closedCount・emptyTasks・allCopyText は今の値のまま
    expect(out.closedCount).toBe(board.closedCount)
    expect(out.allCopyText).toBe(board.allCopyText)
  })

  it('AC3: 範囲 file 総務/行事.md → A だけ', () => {
    const out = narrowBoardVM(board, index, { type: 'file', path: '総務/行事.md' }, clock)
    expect(out.projects.map((p) => p.name)).toEqual(['案件A'])
  })

  it('範囲が作れない（null）ときは、案件も案件に属さないタスクも空', () => {
    const out = narrowBoardVM(board, index, null, clock)
    expect(out.projects).toEqual([])
    expect(out.unowned).toEqual([])
  })

  it('AC3: 「いま」・週次も、範囲のタスク・案件だけ', () => {
    const now = narrowNowVM(toNowVM(index, clock, settings), index, { type: 'folder', path: '経理/' }, clock)
    for (const list of [now.reminders, now.today, now.doing, now.doneToday]) expect(list.every((t) => t.sourcePath.startsWith('経理/'))).toBe(true)
    const weekly = narrowWeeklyVM(toWeeklyVM(index, clock, settings), index, { type: 'folder', path: '経理/' }, clock)
    expect(weekly.needMilestone.every((m) => m.name === '案件B')).toBe(true)
    expect(weekly.unowned).toEqual([])
  })

  it('AC4: マイビューは、マイビューの条件に当たり、かつ範囲に当たるタスクだけ', () => {
    // マイビューの条件は「全部のタスク」（条件なし）にして、範囲だけで絞られることを確かめる
    const vm = toMyViewVM(index, clock, settings, {} as QueryConditions)
    const out = narrowMyViewVM(vm, index, { type: 'folder', path: '経理/' }, clock)
    const ids = out.groups.flatMap((g) => g.tasks.map((t) => t.sourcePath))
    expect(ids.every((p) => p.startsWith('経理/'))).toBe(true)
    // 範囲の外のタスクが、マイビューにあった（絞る前は 経理/ の外もある）
    const before = vm.groups.flatMap((g) => g.tasks.map((t) => t.sourcePath))
    expect(before.some((p) => !p.startsWith('経理/'))).toBe(true)
  })

  it('AC5: 範囲 vault は、絞る前と同じ中身（案件・いま・週次）', () => {
    const v = { type: 'vault' } as const
    expect(narrowBoardVM(board, index, v, clock).projects).toEqual(board.projects)
    expect(narrowNowVM(toNowVM(index, clock, settings), index, v, clock)).toEqual(toNowVM(index, clock, settings))
  })
})

describe('scopeKeys', () => {
  it('folder は、そのフォルダのパスと alwaysPaths が paths に入る。vault・query は paths が null', () => {
    const k = scopeKeys(index, { type: 'folder', path: '総務/' }, clock, ALWAYS)
    expect([...k.paths!].sort()).toEqual(['_calendar.md', '_その他.md', '総務/行事.md'].sort())
    expect(scopeKeys(index, { type: 'vault' }, clock, ALWAYS).paths).toBeNull()
    const q = scopeKeys(index, { type: 'query', name: 'x', conditions: { states: ['todo'] } as unknown as QueryConditions }, clock, [])
    expect(q.paths).toBeNull()
  })
})
