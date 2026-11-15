import { describe, it, expect } from 'vitest'
import { parseDocument } from 'mywork-md-parser'
import { MSG_LOCKED, lockedAt } from '../../src/bridge/lock'

// 行の番号（0 始まり）: 2 = ロックの項目、5 = ロックのない項目、7 = ロックの会議メモの見出し 1、10 = ロックのない会議メモの見出し 1
const DOC = [
  '# 確かめ', // 0
  '## タスク', // 1
  '- [ ] 顧客へのデモ', // 2
  '  - @実施日時: 2026-11-10T10:00/11:00', // 3
  '  - @EVENT_LOCK:', // 4
  '- [ ] ふつうの作業', // 5
  '  - @実施日時: 2026-11-10', // 6
  '# 11/12 仕様すり合わせ ##会議', // 7
  '- @実施日時: 2026-11-12T10:00/11:30', // 8
  '- @EVENT_LOCK:', // 9
  '# 11/13 ふつうの会議 ##会議', // 10
  '- @実施日時: 2026-11-13T10:00/11:00', // 11
  '',
].join('\n')

describe('lockedAt（TASK-31）', () => {
  const doc = parseDocument(DOC, 'ロック/判定.md')

  it('AC1: @EVENT_LOCK のある項目は true', () => {
    expect(lockedAt(doc, 2)).toBe(true)
  })

  it('AC1: ロックのない項目は false', () => {
    expect(lockedAt(doc, 5)).toBe(false)
  })

  it('AC1: @EVENT_LOCK のある会議メモの見出し 1 は true、ロックのない見出し 1 は false', () => {
    expect(lockedAt(doc, 7)).toBe(true)
    expect(lockedAt(doc, 10)).toBe(false)
  })

  it('AC1: 項目でも見出しでもない行は false', () => {
    expect(lockedAt(doc, 1)).toBe(false)
  })

  it('知らせの文は、ロックの外し方まで書いてある', () => {
    expect(MSG_LOCKED).toContain('右クリックでロックを外して')
  })
})
