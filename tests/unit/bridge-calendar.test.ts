import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { VaultIndex, type Clock } from 'mywork-md-parser'
import type { CalendarItem } from 'svelte-calendar-lib'
import { calendarRange, dropShadowedMoves, lineIdOf, originText, toCalendarItems } from '../../src/bridge/calendar'
import { toCalTime } from '../../src/bridge/time'
import { mergeSettings } from '../../src/settings/settings'

const settings = mergeSettings(undefined).settings
const clock: Clock = { today: '2026-11-10', now: '2026-11-10T10:40' }
const range = { from: '2026-11-09', to: '2026-11-15' }

// markdownParser の fixture 4 つ（テスト用の Vault と同じパス・同じ文字）。古い書き方.md は入れない
const vault = resolve(__dirname, '../obs-e2e/vault')
const FILES = ['案件/社内システム.md', '_その他.md', '会議/2026-11-12 仕様すり合わせ.md', '無題.md']
function makeIndex(extra: Record<string, string> = {}): VaultIndex {
  const index = new VaultIndex(settings.parser)
  for (const f of FILES) index.setFile(f, readFileSync(resolve(vault, f), 'utf8'))
  for (const [p, t] of Object.entries(extra)) index.setFile(p, t)
  return index
}

const REPEAT_MD = '# 繰り返しの確かめ\n## タスク\n- [ ] 毎朝の確認\n  - @実施日時: 2026-11-09\n  - @繰り返し: FREQ=DAILY\n'

describe('toCalendarItems：fixture の 4 つ（範囲 11/09〜11/15・今日 11/10）', () => {
  const items = toCalendarItems(makeIndex(), range, clock, [], settings)
  const byId = (id: string): CalendarItem => {
    const it = items.find((i) => i.id === id)
    if (!it) throw new Error(`${id} がない。ある id: ${items.map((i) => i.id).join(', ')}`)
    return it
  }

  it('ちょうど 8 件', () => {
    expect(items).toHaveLength(8)
  })

  it('画面一覧の作成：block・作業・11/10 10:30〜12:00・作業中', () => {
    const it = byId('案件/社内システム.md#13')
    expect(it.title).toBe('画面一覧の作成')
    expect(it.role).toBe('block')
    expect(it.shape.kind).toBe('work')
    expect(it.time).toEqual({ type: 'range', date: '2026-11-10', start: '10:30', end: '12:00' })
    expect(it.state).toBe('doing')
    expect(it.carriedDays).toBeUndefined()
  })

  it('Bさんに見積を依頼：line・依頼・11/12 10:00・person Bさん', () => {
    const it = byId('案件/社内システム.md#18')
    expect(it.role).toBe('line')
    expect(it.shape.kind).toBe('request')
    expect(it.time).toEqual({ type: 'instant', date: '2026-11-12', time: '10:00' })
    expect(it.person).toBe('Bさん')
  })

  it('Aさんにお礼を言う：todo・小タスク・11/10・15 分', () => {
    const it = byId('案件/社内システム.md#26')
    expect(it.role).toBe('todo')
    expect(it.shape.kind).toBe('quick')
    expect(it.time).toEqual({ type: 'date', date: '2026-11-10' })
    expect(it.durationMin).toBe(15)
  })

  it('端末の見積を取る（期限）：deadlineChip・rankKey due・11/12', () => {
    const it = byId('案件/社内システム.md#38#due')
    expect(it.title).toBe('端末の見積を取る')
    expect(it.role).toBe('deadlineChip')
    expect(it.shape.kind).toBe('work')
    expect(it.rankKey).toBe('due')
    expect(it.time).toEqual({ type: 'date', date: '2026-11-12' })
  })

  it('健康診断の予約（期限）：deadlineChip・11/14', () => {
    const it = byId('_その他.md#1#due')
    expect(it.title).toBe('健康診断の予約')
    expect(it.role).toBe('deadlineChip')
    expect(it.rankKey).toBe('due')
    expect(it.time).toEqual({ type: 'date', date: '2026-11-14' })
  })

  it('小タスクの実施：quickSlot・小タスク・11/11 16:00〜16:30・未完了の小タスク 1 件', () => {
    const it = byId('_その他.md#3')
    expect(it.role).toBe('quickSlot')
    expect(it.shape.kind).toBe('quick')
    expect(it.time).toEqual({ type: 'range', date: '2026-11-11', start: '16:00', end: '16:30' })
    expect(it.quickCount).toBe(1)
  })

  it('部長に予算を確認：line・リマインド・11/10 15:00', () => {
    const it = byId('_その他.md#5')
    expect(it.role).toBe('line')
    expect(it.shape.kind).toBe('remind')
    expect(it.time).toEqual({ type: 'instant', date: '2026-11-10', time: '15:00' })
  })

  it('11/12 仕様すり合わせ（会議メモの見出し 1）：block・会議・11/12 10:00〜11:30', () => {
    const it = byId('会議/2026-11-12 仕様すり合わせ.md#0')
    expect(it.title).toBe('11/12 仕様すり合わせ')
    expect(it.role).toBe('block')
    expect(it.shape.kind).toBe('meeting')
    expect(it.time).toEqual({ type: 'range', date: '2026-11-12', start: '10:00', end: '11:30' })
  })
})

describe('toCalendarItems：返さないもの', () => {
  const items = toCalendarItems(makeIndex(), range, clock, [], settings)
  const titles = items.map((i) => i.title)

  it('範囲の外の期限（帳票レイアウト確認 11/06・設計フェーズ 11/20）は返さない', () => {
    expect(titles).not.toContain('帳票レイアウト確認')
    expect(titles).not.toContain('設計フェーズ')
  })

  it('他人の作業（締め日を経理に確認）は返さない', () => {
    expect(titles).not.toContain('締め日を経理に確認')
  })

  it('実施日時のあるタスクの想定期間は返さない（画面一覧の作成は block の 1 件だけ）', () => {
    expect(items.filter((i) => i.title === '画面一覧の作成')).toHaveLength(1)
  })

  it('時刻のないタスク（棚のメモ・要件の確認・宿題・無題）は返さない', () => {
    for (const t of ['棚のメモのタスク', '要件の確認', '帳票の締め日を設計書に反映', '展示会の見積を取る', '勤怠の端末 見積とる']) {
      expect(titles).not.toContain(t)
    }
  })
})

describe('toCalendarItems：繰り返し', () => {
  const items = toCalendarItems(makeIndex({ '案件/繰り返し.md': REPEAT_MD }), range, clock, [], settings)
  const repeats = items.filter((i) => i.title === '毎朝の確認')

  it('毎朝の確認が 11/09〜11/15 の 7 件の todo に展開される', () => {
    expect(repeats).toHaveLength(7)
    expect(repeats.map((i) => i.id)).toEqual([9, 10, 11, 12, 13, 14, 15].map((d) => `案件/繰り返し.md#2#2026-11-${String(d).padStart(2, '0')}`))
    expect(repeats.every((i) => i.role === 'todo')).toBe(true)
  })

  it('繰り返しは持ち越さない（carriedDays がどれも付かない）', () => {
    expect(repeats.every((i) => i.carriedDays === undefined)).toBe(true)
  })

  it('足した後の合計は 15 件', () => {
    expect(items).toHaveLength(15)
  })
})

describe('toCalendarItems：持ち越し・想定期間・ICS（形の確かめ）', () => {
  it('AC1 持ち越し：範囲に元の日（11/08）を含むとき、真は元の日に todo、写しは今日に todo（carriedDays・dummyOf）の 2 件', () => {
    const idx = new VaultIndex()
    idx.setFile('a.md', '- [ ] 持ち越す\n  - @実施日時: 2026-11-08\n')
    const items = toCalendarItems(idx, { from: '2026-11-08', to: '2026-11-15' }, clock, [], settings)
    expect(items).toHaveLength(2)
    const real = items.find((i) => i.id === 'a.md#0')
    expect(real?.role).toBe('todo')
    expect(real?.time).toEqual({ type: 'date', date: '2026-11-08' })
    expect(real?.carriedDays).toBeUndefined()
    expect(real?.dummyOf).toBeUndefined()
    const carry = items.find((i) => i.id === 'a.md#0#carry')
    expect(carry?.role).toBe('todo')
    expect(carry?.time).toEqual({ type: 'date', date: '2026-11-10' })
    expect(carry?.carriedDays).toBe(2)
    expect(carry?.dummyOf).toBe('a.md#0')
  })

  it('AC1 持ち越し：範囲に元の日（11/08）を含まないとき、真は出ず、写しだけが今日に出る', () => {
    const idx = new VaultIndex()
    idx.setFile('a.md', '- [ ] 持ち越す\n  - @実施日時: 2026-11-08\n')
    const items = toCalendarItems(idx, range, clock, [], settings)
    expect(items).toHaveLength(1)
    expect(items[0].id).toBe('a.md#0#carry')
    expect(items[0].role).toBe('todo')
    expect(items[0].time).toEqual({ type: 'date', date: '2026-11-10' })
    expect(items[0].carriedDays).toBe(2)
  })

  it('AC1 持ち越し：時刻のある予定は、真（元の id・元の時刻・ふつうの見た目）と写し（#carry・origin）の 2 件', () => {
    const idx = new VaultIndex()
    idx.setFile('a.md', '- [ ] 時刻つき\n  - @実施日時: 2026-11-09T10:00/11:00\n')
    const items = toCalendarItems(idx, range, clock, [], settings)
    expect(items).toHaveLength(2)
    const real = items.find((i) => i.id === 'a.md#0')
    expect(real?.role).toBe('block')
    expect(real?.time).toEqual({ type: 'range', date: '2026-11-09', start: '10:00', end: '11:00' })
    expect(real?.origin).toBeUndefined()
    expect(real?.carriedDays).toBeUndefined()
    expect(real?.dummyOf).toBeUndefined()
    const carry = items.find((i) => i.id === 'a.md#0#carry')
    expect(carry?.role).toBe('todo')
    expect(carry?.time).toEqual({ type: 'date', date: '2026-11-10' })
    expect(carry?.carriedDays).toBe(1)
    expect(carry?.dummyOf).toBe('a.md#0')
    expect(carry?.origin).toBe('11/9 10:00〜11:00')
  })

  it('AC4 持ち越し：ロックの予定は、真と写しの両方に lock: user が付く', () => {
    const idx = new VaultIndex()
    idx.setFile('a.md', '- [ ] ロックの持ち越し\n  - @実施日時: 2026-11-09T10:00/11:00\n  - @EVENT_LOCK:\n')
    const items = toCalendarItems(idx, range, clock, [], settings)
    expect(items.map((i) => i.id).sort()).toEqual(['a.md#0', 'a.md#0#carry'])
    expect(items.every((i) => i.lock === 'user')).toBe(true)
  })

  it('AC4 持ち越し：完了・中止の予定は、写しが出ない', () => {
    const idx = new VaultIndex()
    idx.setFile('a.md', '- [x] 終わった作業\n  - @実施日時: 2026-11-09T10:00/11:00\n- [-] 中止した作業\n  - @実施日時: 2026-11-09T13:00/14:00\n')
    const items = toCalendarItems(idx, range, clock, [], settings)
    expect(items.some((i) => i.dummyOf !== undefined)).toBe(false)
  })

  it('AC3 持ち越し：日の範囲の予定は、真が元の範囲の band（時刻なしでも出る）、写しは今日の todo', () => {
    const idx = new VaultIndex()
    idx.setFile('a.md', '- [ ] 日の範囲\n  - @実施日時: 2026-11-07/2026-11-09\n')
    const items = toCalendarItems(idx, range, clock, [], settings)
    expect(items.find((i) => i.id === 'a.md#0')?.role).toBe('band')
    const carry = items.find((i) => i.id === 'a.md#0#carry')
    expect(carry?.role).toBe('todo')
    // 持ち越しの日数は「今日 − 範囲の終わりの日」（既存の todayEntries の数え方。範囲の終わりは 11/09・今日は 11/10 なので 1）
    expect(carry?.carriedDays).toBe(1)
    expect(carry?.origin).toBe('11/7〜11/9')
  })

  it('AC6 originText：date・instant・timeRange・dateRange・dateTimeRange の 5 形（先頭の 0 なし）', () => {
    expect(originText({ type: 'date', date: '2026-11-08', tentative: false })).toBe('11/8')
    expect(originText({ type: 'instant', date: '2026-11-09', time: '10:00', tentative: false })).toBe('11/9 10:00')
    expect(originText({ type: 'timeRange', date: '2026-11-09', start: '10:00', end: '11:00', tentative: false })).toBe('11/9 10:00〜11:00')
    expect(originText({ type: 'dateRange', start: '2026-11-07', end: '2026-11-09', tentative: false })).toBe('11/7〜11/9')
    expect(
      originText({ type: 'dateTimeRange', start: { date: '2026-11-09', time: '22:00' }, end: { date: '2026-11-10', time: '01:00' }, tentative: false }),
    ).toBe('11/9 22:00〜11/10 01:00')
  })

  it('想定期間（実施日時がないとき）：日の範囲は band。時刻の範囲は出さない', () => {
    const idx = new VaultIndex()
    idx.setFile('a.md', '- [ ] 想定\n  - @想定期間: 2026-11-11/2026-11-13\n- [ ] 時刻の想定\n  - @想定期間: 2026-11-11T10:00/12:00\n')
    const items = toCalendarItems(idx, range, clock, [], settings)
    expect(items.map((i) => [i.title, i.role])).toEqual([['想定', 'band']])
    expect(items[0].time).toEqual({ type: 'dateRange', start: '2026-11-11', end: '2026-11-13' })
  })

  it('TASK-35 AC2: 想定期間から作った帯の id は #plan で終わる（動かしたら @想定期間 に書くため）', () => {
    const idx = new VaultIndex()
    idx.setFile('a.md', '- [ ] 想定\n  - @想定期間: 2026-11-11/2026-11-13\n')
    const items = toCalendarItems(idx, range, clock, [], settings)
    expect(items.map((i) => i.id)).toEqual(['a.md#0#plan'])
  })

  it('ICS の予定：読み取り専用の会議として出る（終日は band、時刻つきは block）', () => {
    const ev = (o: Partial<Parameters<typeof toCalendarItems>[3][0]>) => ({
      uid: 'u1', title: '外部の会議', start: '2026-11-11T13:00', end: '2026-11-11T14:00', allDay: false,
      location: '', attendees: [], sourceFile: 'a.ics', sourceTime: 0, ...o,
    })
    const items = toCalendarItems(new VaultIndex(), range, clock, [ev({}), ev({ uid: 'u2', start: '2026-11-12', end: '2026-11-12', allDay: true }), ev({ uid: 'u3', start: '2026-12-01T10:00', end: '2026-12-01T11:00' })], settings)
    expect(items.map((i) => [i.id, i.role, i.readOnly, i.source])).toEqual([
      ['ics:u1#2026-11-11T13:00', 'block', true, 'ics'],
      ['ics:u2#2026-11-12', 'band', true, 'ics'],
    ])
  })
})

describe('calendarRange', () => {
  it('週：月曜〜日曜（11/10 は火曜）', () => {
    expect(calendarRange('week', '2026-11-10')).toEqual({ from: '2026-11-09', to: '2026-11-15' })
  })
  it('日：その日だけ', () => {
    expect(calendarRange('day', '2026-11-10')).toEqual({ from: '2026-11-10', to: '2026-11-10' })
  })
  it('月：月のはじめの週の月曜〜月の終わりの週の日曜（2026-11 は 10/26〜11/30 の日曜 12/6 の手前）', () => {
    // 2026-11-01 は日曜なので、はじめの週の月曜は 10/26。2026-11-30 は月曜なので、終わりの週の日曜は 12/6
    expect(calendarRange('month', '2026-11-10')).toEqual({ from: '2026-10-26', to: '2026-12-06' })
  })
  it('月：12 月（年をまたぐ）', () => {
    expect(calendarRange('month', '2026-12-15')).toEqual({ from: '2026-11-30', to: '2027-01-03' })
  })
})

describe('toCalTime', () => {
  const dtr = { type: 'dateTimeRange', start: { date: '2026-11-10', time: '09:00' }, end: { date: '2026-11-11', time: '17:00' }, tentative: false } as const
  it('日をまたぐ時刻の範囲の band は dateRange に始まりの時刻の label', () => {
    expect(toCalTime(dtr, 'band')).toEqual({ type: 'dateRange', start: '2026-11-10', end: '2026-11-11', label: '9:00〜' })
  })
  it('日の範囲の band は dateRange、1 日の band は date', () => {
    expect(toCalTime({ type: 'dateRange', start: '2026-11-10', end: '2026-11-12', tentative: false }, 'band')).toEqual({ type: 'dateRange', start: '2026-11-10', end: '2026-11-12' })
    expect(toCalTime({ type: 'date', date: '2026-11-10', tentative: false }, 'band')).toEqual({ type: 'date', date: '2026-11-10' })
  })
  it('一瞬の block は、始まりと終わりが同じ range', () => {
    expect(toCalTime({ type: 'instant', date: '2026-11-10', time: '15:00', tentative: false }, 'block')).toEqual({ type: 'range', date: '2026-11-10', start: '15:00', end: '15:00' })
  })
})

// ロック（TASK-30）：@EVENT_LOCK の行は lock: 'user'。繰り返しの回は immovable。取り込んだ予定は lock: 'ics'
const LOCK_FILE = 'ロック/確かめ.md'
const LOCK_MD = [
  '# ロックの確かめ', // 0
  '## タスク', // 1
  '- [ ] 顧客へのデモ', // 2
  '  - @実施日時: 2026-11-10T10:00/11:00', // 3
  '  - @期限: 2026-11-12', // 4
  '  - @EVENT_LOCK:', // 5
  '- [ ] ふつうの作業', // 6
  '  - @実施日時: 2026-11-10T13:00/14:00', // 7
  '- [ ] 毎朝の確認', // 8
  '  - @実施日時: 2026-11-09', // 9
  '  - @繰り返し: FREQ=DAILY', // 10
  '  - @EVENT_LOCK:', // 11
  '',
].join('\n')

describe('ロックと場所（TASK-30）', () => {
  const idx = new VaultIndex(settings.parser)
  idx.setFile(LOCK_FILE, LOCK_MD)
  const ics = {
    uid: 'u1',
    title: '取り込んだ会議',
    start: '2026-11-11T09:00',
    end: '2026-11-11T10:00',
    allDay: false,
    location: '',
    attendees: [],
    sourceFile: 'x.ics',
    sourceTime: 0,
  }
  const items = toCalendarItems(idx, range, clock, [ics], settings)
  const byId = (id: string): CalendarItem => {
    const it = items.find((i) => i.id === id)
    if (!it) throw new Error(`${id} がない。ある id: ${items.map((i) => i.id).join(', ')}`)
    return it
  }

  it('AC1: @EVENT_LOCK のある予定とその期限の予定は lock: user', () => {
    expect(byId(`${LOCK_FILE}#2`).lock).toBe('user')
    expect(byId(`${LOCK_FILE}#2#due`).lock).toBe('user')
  })

  it('AC1: ロックのない予定には lock がない', () => {
    expect(byId(`${LOCK_FILE}#6`).lock).toBeUndefined()
  })

  it('AC1: 繰り返しの回は immovable: repeat、ロックの行を元にしたものは lock: user', () => {
    const occ = byId(`${LOCK_FILE}#8#2026-11-10`)
    expect(occ.immovable).toBe('repeat')
    expect(occ.lock).toBe('user')
    expect(byId(`${LOCK_FILE}#6`).immovable).toBeUndefined()
  })

  it('AC1: 取り込んだ予定は lock: ics・readOnly（場所の文字はない）', () => {
    const it = byId('ics:u1#2026-11-11T09:00')
    expect(it.lock).toBe('ics')
    expect(it.readOnly).toBe(true)
    expect(it.where).toBeUndefined()
  })

  it('AC2: 場所は「パス ・ 行の番号 行目」（行は 1 始まり）', () => {
    expect(byId(`${LOCK_FILE}#6`).where).toBe(`${LOCK_FILE} ・ 7 行目`)
    expect(byId(`${LOCK_FILE}#2`).where).toBe(`${LOCK_FILE} ・ 3 行目`)
    expect(byId(`${LOCK_FILE}#2#due`).where).toBe(`${LOCK_FILE} ・ 3 行目`)
  })
})

describe('toCalendarItems：headingDepth（TASK-59）', () => {
  const at = (index: VaultIndex, id: string) => toCalendarItems(index, range, clock, [], settings).find((i) => i.id === id)

  it('AC1: ### 幹事（レベル 3）の下のタスクの予定は headingDepth 3。## タスク の下は 2', () => {
    const index = new VaultIndex(settings.parser)
    index.setFile('案件/m.md', '# 案件M\n## タスク\n- [ ] 普通\n  - @実施日時: 2026-11-10\n### 幹事\n- [ ] 会場\n  - @実施日時: 2026-11-11\n')
    expect(at(index, '案件/m.md#2')?.headingDepth).toBe(2)
    expect(at(index, '案件/m.md#5')?.headingDepth).toBe(3)
  })

  it('AC1: 見出しのない md のタスクには headingDepth が入らない（undefined）', () => {
    const index = new VaultIndex(settings.parser)
    index.setFile('案件/n.md', '- [ ] 見出しなし\n  - @実施日時: 2026-11-10\n')
    const item = at(index, '案件/n.md#0')
    expect(item).toBeDefined()
    expect(item?.headingDepth).toBeUndefined()
  })

  it('AC1: 取り込んだ予定（ICS）には入らない', () => {
    const ics = [{ uid: 'u1', title: '取り込み', start: '2026-11-10T10:00', end: '2026-11-10T11:00', allDay: false }]
    const items = toCalendarItems(new VaultIndex(settings.parser), range, clock, ics as never, settings)
    expect(items).toHaveLength(1)
    expect(items[0].headingDepth).toBeUndefined()
  })
})

// TASK-90：写し（#carry）の操作は、元の行に書く（lineIdOf）。真と写しを同時に動かしたら、写しを落とす（dropShadowedMoves）
describe('TASK-90：写しの操作の鍵（lineIdOf・dropShadowedMoves）', () => {
  it('AC1 lineIdOf: #carry・#due・#plan の印を落として、<パス>#<行> を返す。ICS は null', () => {
    expect(lineIdOf('案件/a.md#3#carry')).toBe('案件/a.md#3')
    expect(lineIdOf('案件/a.md#3#due')).toBe('案件/a.md#3')
    expect(lineIdOf('案件/a.md#3#plan')).toBe('案件/a.md#3')
    expect(lineIdOf('案件/a.md#3')).toBe('案件/a.md#3')
    expect(lineIdOf('ics:abc#2026-11-10T10:00')).toBeNull()
  })

  it('AC1 lineIdOf: パスに # を含むとき、最後の 2 つの # を読む', () => {
    expect(lineIdOf('x#y.md#3#carry')).toBe('x#y.md#3')
  })

  const to = { type: 'date' as const, date: '2026-11-12' }
  it('AC2 dropShadowedMoves: 同じ行の真と写しは、真だけが残る', () => {
    const moves = [
      { id: 'a.md#3#carry', to },
      { id: 'a.md#3', to },
    ]
    expect(dropShadowedMoves(moves)).toEqual([{ id: 'a.md#3', to }])
  })

  it('AC2 dropShadowedMoves: 写しだけなら残す', () => {
    const moves = [{ id: 'a.md#3#carry', to }]
    expect(dropShadowedMoves(moves)).toEqual(moves)
  })

  it('AC2 dropShadowedMoves: 別の行の真と写しは両方残り、順序は元のまま。3 件（真・写し・別の行）→ 2 件', () => {
    const moves = [
      { id: 'a.md#3#carry', to },
      { id: 'a.md#5', to },
      { id: 'a.md#3', to },
    ]
    expect(dropShadowedMoves(moves).map((m) => m.id)).toEqual(['a.md#5', 'a.md#3'])
    const two = [
      { id: 'a.md#3#carry', to },
      { id: 'b.md#3', to },
    ]
    expect(dropShadowedMoves(two).map((m) => m.id)).toEqual(['a.md#3#carry', 'b.md#3'])
  })
})
