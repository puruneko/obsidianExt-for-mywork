import { describe, it, expect } from 'vitest'
import { applyChanges, formatTime, parseDocument } from 'mywork-md-parser'
import { DragMemoryStore, dropValueOf, ownerOfLine, scheduleChangesFor } from '../../src/features/external-drop'

// 行の番号（0 始まり）
const DOC = [
  '# 案件', // 0
  '## タスク', // 1
  '- [ ] 見積もりを出す', // 2
  '  - メモの行', // 3
  '- [ ] 日付のある作業', // 4
  '  - @実施日時: 2026-11-20', // 5
  '- 項目だけの行', // 6
  '普通の文', // 7
  '', // 8
  '# 11/12 会議 ##会議', // 9
  '- @実施日時: 2026-11-12T10:00/11:30', // 10
  '', // 11
  '# 生の見出し ##raw', // 12
  '- [ ] 生の中のタスク', // 13
  '',
].join('\n')

describe('ownerOfLine（TASK-77 AC1）', () => {
  const doc = parseDocument(DOC, '落とし/確かめ.md')

  it('タスクの行は、タスクの項目と行を返す。子のメタ行は親のタスクをたどる', () => {
    const found = ownerOfLine(doc, 2)
    expect(found?.line).toBe(2)
    expect(found?.owner).toEqual({ item: doc.items.find((i) => i.line === 2)!.id })
    expect(ownerOfLine(doc, 5)?.line).toBe(4)
  })

  it('ふつうの項目（子の項目を含む）の行は、その項目', () => {
    expect(ownerOfLine(doc, 3)?.line).toBe(3)
    expect(ownerOfLine(doc, 6)?.line).toBe(6)
  })

  it('見出し 1 の行と直下のメタ行は、見出しを返す', () => {
    const idx = doc.headings.find((h) => h.line === 9)!.index
    expect(ownerOfLine(doc, 9)).toEqual({ owner: { heading: idx }, line: 9 })
    expect(ownerOfLine(doc, 10)?.line).toBe(9)
  })

  it('見出し 2 以下・どこにも属さない行・空の行・raw の配下は null', () => {
    expect(ownerOfLine(doc, 1)).toBeNull()
    expect(ownerOfLine(doc, 7)).toBeNull()
    expect(ownerOfLine(doc, 8)).toBeNull()
    expect(ownerOfLine(doc, 12)).toBeNull()
    expect(ownerOfLine(doc, 13)).toBeNull()
  })
})

describe('dropValueOf（TASK-77 AC2）', () => {
  it('start があれば 30 分の範囲', () => {
    const v = dropValueOf({ date: '2026-11-26', start: '11:00' })
    expect(v).toEqual({ type: 'timeRange', date: '2026-11-26', start: '11:00', end: '11:30', tentative: false })
    expect(formatTime(v)).toBe('2026-11-26T11:00/11:30')
  })

  it('23:30 は 0 時をまたぐ範囲', () => {
    const v = dropValueOf({ date: '2026-11-26', start: '23:30' })
    expect(v).toEqual({
      type: 'dateTimeRange',
      start: { date: '2026-11-26', time: '23:30' },
      end: { date: '2026-11-27', time: '00:00' },
      tentative: false,
    })
    expect(formatTime(v)).toBe('2026-11-26T23:30/2026-11-27T00:00')
  })

  it('start がなければ日付だけ', () => {
    const v = dropValueOf({ date: '2026-11-26' })
    expect(v).toEqual({ type: 'date', date: '2026-11-26', tentative: false })
    expect(formatTime(v)).toBe('2026-11-26')
  })
})

describe('scheduleChangesFor（TASK-77 AC3）', () => {
  const doc = parseDocument(DOC, '落とし/確かめ.md')
  const drop = { date: '2026-11-26', start: '11:00' }

  it('@実施日時 がなければ、子のメタ行を足す', () => {
    const changes = scheduleChangesFor(doc, 2, drop)!
    const lines = applyChanges(DOC, changes).split('\n')
    expect(lines[2]).toBe('- [ ] 見積もりを出す')
    expect(lines).toContain('  - @実施日時: 2026-11-26T11:00/11:30')
  })

  it('メモの行からでも持ち主のタスクに足す', () => {
    const text = applyChanges(DOC, scheduleChangesFor(doc, 3, drop)!)
    expect(text.split('\n').filter((l) => l.includes('@実施日時: 2026-11-26T11:00/11:30'))).toHaveLength(1)
  })

  it('すでに @実施日時 があれば、その行を置き換える（メタ行を足さない）', () => {
    const lines = applyChanges(DOC, scheduleChangesFor(doc, 4, drop)!).split('\n')
    expect(lines[5]).toBe('  - @実施日時: 2026-11-26T11:00/11:30')
    expect(lines).toHaveLength(DOC.split('\n').length)
  })

  it('持ち主がなければ null', () => {
    expect(scheduleChangesFor(doc, 7, drop)).toBeNull()
  })
})

describe('DragMemoryStore（TASK-77 AC4）', () => {
  it('set した値が get で返り、clear で null', () => {
    const store = new DragMemoryStore()
    expect(store.get()).toBeNull()
    const mem = { path: 'a.md', from: 1, to: 5, line: 0, text: 'abcd' }
    store.set(mem)
    expect(store.get()).toEqual(mem)
    store.clear()
    expect(store.get()).toBeNull()
  })
})
