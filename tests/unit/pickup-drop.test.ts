import { describe, it, expect } from 'vitest'
import { applyChanges, parseDocument } from 'mywork-md-parser'
import { MSG_ALREADY_PICKUP, MSG_NOT_PICKUP, MSG_NO_DRAG_PICKUP, decidePickupDrop, pickupOwnerOfLine } from '../../src/features/pickup'
import type { DragMemory } from '../../src/features/external-drop'

const P = '案件/a.md'
// 0 始まりの行: 案件A=0・優先度=1・要件=2・見積=3・リスト=4・メモ文=5
const MD = '# 案件A\n- @優先度: 1\n## 要件\n- [ ] 見積\n- リスト\n- メモ文\n'
const mem = (line: number): DragMemory => ({ path: P, from: 0, to: 1, line, text: 'x' })
const run = (md: string, line: number, m: DragMemory | null = mem(line)) => decidePickupDrop(m, parseDocument(md, P), line, 3)
const written = (md: string, line: number) => {
  const d = run(md, line)
  if (d.type !== 'write') throw new Error(`write でない: ${JSON.stringify(d)}`)
  return { text: applyChanges(md, d.changes), ownerLine: d.ownerLine }
}

describe('ピックアップへの落とし先（TASK-138）', () => {
  it('AC1：タスク（line 3）は子に @pickup: 3', () => {
    expect(written(MD, 3)).toEqual({ text: '# 案件A\n- @優先度: 1\n## 要件\n- [ ] 見積\n  - @pickup: 3\n- リスト\n- メモ文\n', ownerLine: 3 })
  })
  it('AC1：リスト（line 4）も子に @pickup: 3', () => {
    expect(written(MD, 4)).toEqual({ text: '# 案件A\n- @優先度: 1\n## 要件\n- [ ] 見積\n- リスト\n  - @pickup: 3\n- メモ文\n', ownerLine: 4 })
  })
  it('AC1：見出し 2（line 2）は直下に @pickup: 3', () => {
    expect(written(MD, 2)).toEqual({ text: '# 案件A\n- @優先度: 1\n## 要件\n- @pickup: 3\n- [ ] 見積\n- リスト\n- メモ文\n', ownerLine: 2 })
  })
  it('AC1：見出し 1（line 0）は @優先度 の次に @pickup: 3', () => {
    expect(written(MD, 0)).toEqual({ text: '# 案件A\n- @優先度: 1\n- @pickup: 3\n## 要件\n- [ ] 見積\n- リスト\n- メモ文\n', ownerLine: 0 })
  })
  it('AC2：メタ行（line 1）の持ち主は見出し 1（ownerLine 0）', () => {
    expect(written(MD, 1).ownerLine).toBe(0)
    expect(pickupOwnerOfLine(parseDocument(MD, P), 1)?.line).toBe(0)
  })
  it('AC2：範囲外は MSG_NOT_PICKUP', () => {
    expect(run(MD, 99)).toEqual({ type: 'notice', message: MSG_NOT_PICKUP })
  })
  it('AC2：##raw の配下は MSG_NOT_PICKUP', () => {
    expect(run('# 生の見出し ##raw\n- [ ] 中の行\n', 1)).toEqual({ type: 'notice', message: MSG_NOT_PICKUP })
  })
  it('AC2：mem が null は MSG_NO_DRAG_PICKUP', () => {
    expect(run(MD, 3, null)).toEqual({ type: 'notice', message: MSG_NO_DRAG_PICKUP })
  })
  it('AC3：有効な @pickup: 1 のある持ち主は MSG_ALREADY_PICKUP（md は変えない）', () => {
    expect(run('# 案件A\n- [ ] 見積\n  - @pickup: 1\n', 1)).toEqual({ type: 'notice', message: MSG_ALREADY_PICKUP })
  })
  it('AC3：無効な @pickup: abc は 3 に書き換える', () => {
    expect(written('# 案件A\n- [ ] 見積\n  - @pickup: abc\n', 1).text).toBe('# 案件A\n- [ ] 見積\n  - @pickup: 3\n')
  })
  it('AC4：@優先度・@緊急度 の次・@通知 の前に入る', () => {
    const md = '# 案件A\n- @優先度: 1\n- @緊急度: 高\n- @通知: 2026-12-10\n## 要件\n'
    const t = written(md, 0).text
    expect(t.indexOf('@pickup: 3')).toBeGreaterThan(t.indexOf('@緊急度'))
    expect(t.indexOf('@pickup: 3')).toBeLessThan(t.indexOf('@通知'))
  })
})
