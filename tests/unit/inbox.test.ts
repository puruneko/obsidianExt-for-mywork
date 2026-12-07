import { describe, it, expect } from 'vitest'
import { sanitizeRead, withRead, withAllRead, pruneRead, INBOX_DAYS } from '../../src/features/inbox'

describe('sanitizeRead：保存された既読の記録を読む（TASK-118）', () => {
  it('undefined・null・配列は {} を返す', () => {
    expect(sanitizeRead(undefined)).toEqual({})
    expect(sanitizeRead(null)).toEqual({})
    expect(sanitizeRead([1])).toEqual({})
  })

  it('文字列でない値の項目は捨て、文字列の項目は残す', () => {
    expect(sanitizeRead({ a: '2026-12-01T09:00', b: 1 })).toEqual({ a: '2026-12-01T09:00' })
  })
})

describe('withRead・withAllRead：新しいオブジェクトを返し、元は変えない（TASK-118）', () => {
  it('withRead は 1 件を足した新しいオブジェクトを返し、元は x だけのまま', () => {
    const before = { x: '2026-12-01T09:00' }
    const after = withRead(before, 'y', '2026-12-01T10:00')
    expect(after).toEqual({ x: '2026-12-01T09:00', y: '2026-12-01T10:00' })
    expect(before).toEqual({ x: '2026-12-01T09:00' })
    expect(after).not.toBe(before)
  })

  it('withRead は同じ id なら at を新しい値で上書きする', () => {
    expect(withRead({ a: '2026-12-01T09:00' }, 'a', '2026-12-01T11:00')).toEqual({ a: '2026-12-01T11:00' })
  })

  it('withAllRead は一覧の 2 件を足した新しいオブジェクトを返し、元は変えない', () => {
    const before = {}
    const after = withAllRead(before, [
      { id: 'a', at: '2026-12-01T09:00' },
      { id: 'b', at: '2026-12-01T10:00' },
    ])
    expect(after).toEqual({ a: '2026-12-01T09:00', b: '2026-12-01T10:00' })
    expect(before).toEqual({})
    expect(after).not.toBe(before)
  })
})

describe('pruneRead：14 日より前の既読を捨てる（TASK-118）', () => {
  it('今日 2026-12-01 で、14 日前（11/17）は残し、15 日前（11/16）は捨てる', () => {
    expect(INBOX_DAYS).toBe(14)
    const read = { keep: '2026-11-17T09:00', drop: '2026-11-16T23:59', fresh: '2026-12-01T00:00' }
    expect(pruneRead(read, '2026-12-01')).toEqual({ keep: '2026-11-17T09:00', fresh: '2026-12-01T00:00' })
  })

  it('年をまたぐ：今日 2027-01-05 で 12/22 は残し、12/21 は捨てる', () => {
    const read = { keep: '2026-12-22T09:00', drop: '2026-12-21T09:00' }
    expect(pruneRead(read, '2027-01-05')).toEqual({ keep: '2026-12-22T09:00' })
  })

  it('捨てたあとの元のオブジェクトは変わらない', () => {
    const read = { drop: '2026-11-16T23:59' }
    pruneRead(read, '2026-12-01')
    expect(read).toEqual({ drop: '2026-11-16T23:59' })
  })
})
