import { describe, it, expect } from 'vitest'
import { VaultIndex, parseDocument, renumberPickups, setProperty, applyChanges } from 'mywork-md-parser'
import { pickupOwnerAt, pickupRefsOf } from '../../src/features/pickup'
import { mergeSettings } from '../../src/settings/settings'

const settings = mergeSettings({}).settings
const P = '案件/a.md'
const MD = '# 案件A\n## 要件\n- @pickup: 2\n- [ ] 見積\n  - @pickup: 1\n'

describe('pickupRefsOf（TASK-137）', () => {
  it('AC1：id を順に { path, line } にする', () => {
    expect(pickupRefsOf([`${P}#4`, `${P}#1`])).toEqual([{ path: P, line: 4 }, { path: P, line: 1 }])
  })
  it('AC1：形の違う id と重なった id は捨てる', () => {
    expect(pickupRefsOf(['x', `${P}#-1`, `${P}#2`, `${P}#2`])).toEqual([{ path: P, line: 2 }])
  })
  it('AC1：空は空', () => {
    expect(pickupRefsOf([])).toEqual([])
  })
})

describe('pickupOwnerAt（TASK-137）', () => {
  const doc = parseDocument(MD, P)
  it('AC2：見出しの行は { heading: index }', () => {
    expect(pickupOwnerAt(doc, 1)).toEqual({ heading: doc.headings.find((h) => h.line === 1)!.index })
  })
  it('AC2：タスクの行は { item: id }', () => {
    expect(pickupOwnerAt(doc, 3)).toEqual({ item: doc.items.find((i) => i.line === 3)!.id })
  })
  it('AC2：リストの項目の行は { item: id }', () => {
    const d = parseDocument('# 案件A\n- メモ\n', P)
    expect(pickupOwnerAt(d, 1)).toEqual({ item: d.items.find((i) => i.line === 1)!.id })
  })
  it('AC2：メタ行・範囲外は null', () => {
    expect(pickupOwnerAt(doc, 2)).toBeNull()
    expect(pickupOwnerAt(doc, 4)).toBeNull()
    expect(pickupOwnerAt(doc, 99)).toBeNull()
  })
})

describe('並べ替え・削除の書き込み（TASK-137）', () => {
  const index = () => {
    const i = new VaultIndex(settings.parser)
    i.setFile(P, MD)
    return i
  }
  it('AC3：並べ替え（要件 → 見積）で 1・2 に振り直される', () => {
    const map = renumberPickups(index(), pickupRefsOf([`${P}#1`, `${P}#3`]))
    expect(applyChanges(MD, map.get(P)!)).toBe('# 案件A\n## 要件\n- @pickup: 1\n- [ ] 見積\n  - @pickup: 2\n')
  })
  it('AC3：今の並びのままなら変更なし', () => {
    const map = renumberPickups(index(), pickupRefsOf([`${P}#3`, `${P}#1`]))
    expect(map.get(P) ?? []).toEqual([])
  })
  it('AC4：削除は見積の @pickup の行だけ消え、要件の 2 は詰めない', () => {
    const doc = parseDocument(MD, P)
    expect(applyChanges(MD, setProperty(doc, pickupOwnerAt(doc, 3)!, 'pickup', null))).toBe('# 案件A\n## 要件\n- @pickup: 2\n- [ ] 見積\n')
  })
  it('AC4：範囲外の行は持ち主なし（何も書かない）', () => {
    expect(pickupOwnerAt(parseDocument(MD, P), 99)).toBeNull()
  })
})
