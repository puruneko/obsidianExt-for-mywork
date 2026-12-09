import { describe, it, expect, vi } from 'vitest'
import { sanitizeRead, withRead, withAllRead, pruneRead, INBOX_DAYS, inboxOf, openThenMarkRead } from '../../src/features/inbox'
import { VaultIndex, type Clock } from 'mywork-md-parser'
import { mergeSettings } from '../../src/settings/settings'

const settings = mergeSettings(undefined).settings
const at = (now: string): Clock => ({ today: now.slice(0, 10), now })
function indexOf(md: string): VaultIndex {
  const index = new VaultIndex(settings.parser)
  index.setFile('a.md', md)
  return index
}

describe('inboxOf：未読の一覧（TASK-119。いま 2026-11-17 10:00 を基準にする）', () => {
  const now = at('2026-11-17T10:00')
  const ID_0900 = 'a.md|作業A|2026-11-17T09:00'

  it('① 今日の通知（時刻が今以前・未読）は today に unread で 1 件。path・line・id を持ち、unreadCount は 1', () => {
    const r = inboxOf(indexOf('- [ ] 作業A\n  - @通知: 2026-11-17T09:00\n'), now, {})
    // 置き換え（TASK-155。parser M97）：H1 のないファイルはファイル名が案件になる。前の期待には project が無かった → 今は project: 'a'（a.md のファイル名）
    expect(r.today).toEqual([{ id: ID_0900, kind: 'notify', title: '作業A', at: '2026-11-17T09:00', path: 'a.md', line: 0, status: 'unread', project: 'a' }])
    expect(r.older).toEqual([])
    expect(r.unreadCount).toBe(1)
  })

  it('② 今日の既読の通知は today に status read で残り（既読でも出す）、unreadCount は 0', () => {
    const r = inboxOf(indexOf('- [ ] 作業A\n  - @通知: 2026-11-17T09:00\n'), now, { [ID_0900]: '2026-11-17T09:00' })
    expect(r.today.map((e) => e.status)).toEqual(['read'])
    expect(r.unreadCount).toBe(0)
  })

  it('③ 時刻がこれからの今日の通知は upcoming で、unreadCount に数えない', () => {
    const r = inboxOf(indexOf('- [ ] 作業A\n  - @通知: 2026-11-17T15:00\n'), now, {})
    expect(r.today.map((e) => e.status)).toEqual(['upcoming'])
    expect(r.unreadCount).toBe(0)
  })

  it('④ 昨日の未読は older に unread で出て、unreadCount に数える', () => {
    const r = inboxOf(indexOf('- [ ] 作業A\n  - @通知: 2026-11-16T09:00\n'), now, {})
    expect(r.today).toEqual([])
    expect(r.older.map((e) => [e.at, e.status])).toEqual([['2026-11-16T09:00', 'unread']])
    expect(r.unreadCount).toBe(1)
  })

  it('⑤ 昨日の既読は出さない（older は未読だけ）', () => {
    const r = inboxOf(indexOf('- [ ] 作業A\n  - @通知: 2026-11-16T09:00\n'), now, { 'a.md|作業A|2026-11-16T09:00': '2026-11-16T09:00' })
    expect(r.older).toEqual([])
    expect(r.unreadCount).toBe(0)
  })

  it('⑥ 窓は 14 日：今日 12-01 で 11-17（14 日前）は older に出て、11-16（15 日前）は出ない', () => {
    const idx = indexOf('- [ ] 作業A\n  - @通知: 2026-11-16T09:00\n- [ ] 作業B\n  - @通知: 2026-11-17T09:00\n')
    const r = inboxOf(idx, at('2026-12-01T10:00'), {})
    expect(r.older.map((e) => e.title)).toEqual(['作業B'])
    expect(r.unreadCount).toBe(1)
  })

  it('⑦ 終わったタスクの通知は出ない', () => {
    const r = inboxOf(indexOf('- [x] 終わった\n  - @通知: 2026-11-17T09:00\n'), now, {})
    expect(r).toEqual({ today: [], older: [], unreadCount: 0 })
  })

  it('⑧ 同じ題・同じ時刻の通知が 2 つ：id は … と …#2 の別の行（どちらも line 0）', () => {
    const r = inboxOf(indexOf('- [ ] 作業A\n  - @通知: 2026-11-17T09:00\n  - @通知: 2026-11-17T09:00\n'), now, {})
    expect(r.today.map((e) => [e.id, e.line])).toEqual([
      [ID_0900, 0],
      [`${ID_0900}#2`, 0],
    ])
  })

  it('⑨ 繰り返しのリマインドは今日の回だけ（id は a.md#0#2026-11-10）、未読', () => {
    const r = inboxOf(indexOf('- [ ] 毎朝 ##リマインド\n  - @実施日時: 2026-11-01T09:00\n  - @繰り返し: FREQ=DAILY\n'), at('2026-11-10T09:05'), {})
    expect(r.today.map((e) => [e.id, e.kind, e.status])).toEqual([['a.md#0#2026-11-10', 'remind', 'unread']])
    expect(r.older).toEqual([])
  })

  it('⑩ 空の md は、空の一覧（unreadCount は 0）', () => {
    expect(inboxOf(indexOf(''), now, {})).toEqual({ today: [], older: [], unreadCount: 0 })
  })

  it('⑪ 日をまたぐ：今 11-18 00:01 で昨日 23:59 の通知は older の未読', () => {
    const r = inboxOf(indexOf('- [ ] 作業A\n  - @通知: 2026-11-17T23:59\n'), at('2026-11-18T00:01'), {})
    expect(r.today).toEqual([])
    expect(r.older.map((e) => e.at)).toEqual(['2026-11-17T23:59'])
  })

  it('⑫ 日時を変えたら、同じ id でも未読に戻る（既読の日時が古い）', () => {
    const idx = indexOf('- [ ] 薬 ##リマインド\n  - @実施日時: 2026-11-17T10:00\n')
    const r = inboxOf(idx, now, { 'a.md#0': '2026-11-17T09:00' })
    expect(r.today.map((e) => e.status)).toEqual(['unread'])
  })

  it('⑬ 並び：today は時刻の昇順、older は新しい日が先（同じ日は時刻の昇順）', () => {
    const idx = indexOf(
      '- [ ] A\n  - @通知: 2026-11-17T09:00\n- [ ] B\n  - @通知: 2026-11-17T08:00\n- [ ] C\n  - @通知: 2026-11-16T12:00\n- [ ] D\n  - @通知: 2026-11-15T18:00\n',
    )
    const r = inboxOf(idx, now, {})
    expect(r.today.map((e) => e.at)).toEqual(['2026-11-17T08:00', '2026-11-17T09:00'])
    expect(r.older.map((e) => e.at)).toEqual(['2026-11-16T12:00', '2026-11-15T18:00'])
  })

  it('⑭ 案件に属するタスクは project に案件の名前。属さないタスクは project の項目が無い', () => {
    const idx = indexOf('- [ ] 案件外\n  - @通知: 2026-11-17T08:00\n# 社内案件\n- [ ] 作業A\n  - @通知: 2026-11-17T09:00\n')
    const r = inboxOf(idx, now, {})
    const [outside, inside] = r.today
    expect(inside.project).toBe('社内案件')
    // 置き換え（TASK-155。parser M97）：前は「属さないタスクは project の項目が無い」（false）。H1 より前のタスクは、ファイル名の案件（a）に属する
    expect(outside.project).toBe('a')
  })
})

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

describe('openThenMarkRead：移れなくても既読にする（TASK-120）', () => {
  it('open が reject しても markRead を呼ぶ（順は open → markRead）。例外は外へ出さない', async () => {
    const calls: string[] = []
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    await expect(
      openThenMarkRead(
        async () => {
          calls.push('open')
          throw new Error('ファイルが無い')
        },
        async () => {
          calls.push('markRead')
        },
      ),
    ).resolves.toBeUndefined()
    expect(calls).toEqual(['open', 'markRead'])
    warn.mockRestore()
  })
})
