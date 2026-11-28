import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { VaultIndex, applyChanges } from 'mywork-md-parser'
import type { MoveTarget } from 'svelte-calendar-lib'
import { calendarMoveToChanges, isMovableSuffix, moveManyMessage, resolveMove, toCalendarItems, parseCalendarId, MSG_NOT_FOUND, MSG_RECURRING, MSG_ICS } from '../../src/bridge/calendar'
import { fromMoveTarget } from '../../src/bridge/time'
import { mergeSettings } from '../../src/settings/settings'

// ---- 既存の移動のテスト（TASK-8 から。TASK-34 で上書きして消してしまったものを戻した。期待は変えていない） ----

const settings = mergeSettings(undefined).settings
const vault = resolve(__dirname, '../obs-e2e/vault')
const FILES = ['案件/社内システム.md', '_その他.md', '会議/2026-11-12 仕様すり合わせ.md', '無題.md']
const REPEAT_MD = '# 繰り返しの確かめ\n## タスク\n- [ ] 毎朝の確認\n  - @実施日時: 2026-11-09\n  - @繰り返し: FREQ=DAILY\n'

function makeIndex(): VaultIndex {
  const index = new VaultIndex(settings.parser)
  for (const f of FILES) index.setFile(f, readFileSync(resolve(vault, f), 'utf8'))
  index.setFile('案件/繰り返し.md', REPEAT_MD)
  return index
}
const index = makeIndex()

/** 変更を当てたあとの文字（その場の文書の文字に当てる） */
function applied(path: string, changes: { from: number; to: number; insert: string }[]): string {
  return applyChanges(index.doc(path)!.text, changes)
}
/** 変更の前後で、変わった行（after の行）の一覧 */
function changedLines(before: string, after: string): string[] {
  const b = before.split('\n')
  return after.split('\n').filter((l, i) => l !== b[i])
}

describe('calendarMoveToChanges（場合分けの表・今日 11/10）', () => {
  it('1 Aさんにお礼を言う（todo）→ 15:00〜15:15：@実施日時 を 2026-11-10T15:00/15:15 に', () => {
    const r = calendarMoveToChanges(index, '案件/社内システム.md#26', { type: 'range', date: '2026-11-10', start: '15:00', end: '15:15' })!
    expect(r.path).toBe('案件/社内システム.md')
    expect(changedLines(index.doc(r.path)!.text, applied(r.path, r.changes))).toEqual(['    - @実施日時: 2026-11-10T15:00/15:15'])
  })

  it('2 画面一覧の作成（block）→ 日付だけ：@実施日時 を 2026-11-10 に', () => {
    const r = calendarMoveToChanges(index, '案件/社内システム.md#13', { type: 'date', date: '2026-11-10' })!
    expect(changedLines(index.doc(r.path)!.text, applied(r.path, r.changes))).toEqual(['    - @実施日時: 2026-11-10'])
  })

  it('3 部長に予算を確認（line）→ 16:00：@実施日時 を 2026-11-10T16:00 に', () => {
    const r = calendarMoveToChanges(index, '_その他.md#5', { type: 'instant', date: '2026-11-10', time: '16:00' })!
    expect(r.path).toBe('_その他.md')
    expect(changedLines(index.doc(r.path)!.text, applied(r.path, r.changes))).toEqual(['  - @実施日時: 2026-11-10T16:00'])
  })

  it('4 端末の見積を取るの期限（#due）→ 11/12 17:00：@期限 を 2026-11-12T17:00 に', () => {
    const r = calendarMoveToChanges(index, '案件/社内システム.md#38#due', { type: 'instant', date: '2026-11-12', time: '17:00' })!
    expect(changedLines(index.doc(r.path)!.text, applied(r.path, r.changes))).toEqual(['  - @期限: 2026-11-12T17:00'])
  })

  it('5 会議メモ（見出し 1 の予定）→ 13:00〜14:30：見出しの直下の @実施日時 を 2026-11-12T13:00/14:30 に', () => {
    const r = calendarMoveToChanges(index, '会議/2026-11-12 仕様すり合わせ.md#0', { type: 'range', date: '2026-11-12', start: '13:00', end: '14:30' })!
    expect(r.path).toBe('会議/2026-11-12 仕様すり合わせ.md')
    expect(changedLines(index.doc(r.path)!.text, applied(r.path, r.changes))).toEqual(['- @実施日時: 2026-11-12T13:00/14:30'])
  })

  it('6 毎朝の確認の 11/11 の回（#2026-11-11）：null と知らせ（繰り返しの回は動かせません…）', () => {
    const to: MoveTarget = { type: 'date', date: '2026-11-12' }
    expect(calendarMoveToChanges(index, '案件/繰り返し.md#2#2026-11-11', to)).toBeNull()
    expect(resolveMove(index, '案件/繰り返し.md#2#2026-11-11', to)).toEqual({ ok: false, message: MSG_RECURRING })
    expect(MSG_RECURRING).toBe('繰り返しの回は動かせません。元の行の @実施日時 を直してください')
  })

  it('7 行がずれて、項目のない id：null と知らせ（タスクが見つかりませんでした）', () => {
    const to: MoveTarget = { type: 'date', date: '2026-11-12' }
    expect(calendarMoveToChanges(index, '案件/社内システム.md#999', to)).toBeNull()
    expect(resolveMove(index, '案件/社内システム.md#999', to)).toEqual({ ok: false, message: MSG_NOT_FOUND })
    expect(resolveMove(index, '無い.md#1', to)).toEqual({ ok: false, message: MSG_NOT_FOUND })
    // 見出しではあるが会議メモでない行
    expect(resolveMove(index, '案件/社内システム.md#3', to)).toEqual({ ok: false, message: MSG_NOT_FOUND })
  })
})

describe('その他の動かし方', () => {
  it('ICS の予定は動かせない', () => {
    expect(resolveMove(index, 'ics:u1#2026-11-11T13:00', { type: 'date', date: '2026-11-12' })).toEqual({ ok: false, message: MSG_ICS })
  })

  it('期限に時刻の範囲を渡すと、始まりの時刻の一瞬になる', () => {
    const r = calendarMoveToChanges(index, '案件/社内システム.md#38#due', { type: 'range', date: '2026-11-12', start: '09:00', end: '10:00' })!
    expect(changedLines(index.doc(r.path)!.text, applied(r.path, r.changes))).toEqual(['  - @期限: 2026-11-12T09:00'])
  })

  it('同じ値なら変更は空（もう一度ドラッグして戻せる）', () => {
    const r = calendarMoveToChanges(index, '案件/社内システム.md#26', { type: 'date', date: '2026-11-10' })!
    expect(r.changes).toEqual([])
  })

  it('parseCalendarId：パス・行・末尾', () => {
    expect(parseCalendarId('案件/a.md#12')).toEqual({ path: '案件/a.md', line: 12, suffix: null })
    expect(parseCalendarId('案件/a.md#12#due')).toEqual({ path: '案件/a.md', line: 12, suffix: 'due' })
    expect(parseCalendarId('ics:x#2026-11-11T10:00')).toBeNull()
  })

  it('fromMoveTarget', () => {
    expect(fromMoveTarget({ type: 'range', date: '2026-11-10', start: '15:00', end: '15:15' })).toEqual({ type: 'timeRange', date: '2026-11-10', start: '15:00', end: '15:15', tentative: false })
  })
})

// ---- ここから TASK-34・35 で足したもの ----

/** 1 つの md（a.md）の id の予定を to へ動かした後の文字（動かせなければ null） */
function moved(text: string, id: string, to: MoveTarget): string | null {
  const idx = new VaultIndex()
  idx.setFile('a.md', text)
  const r = resolveMove(idx, id, to)
  return r.ok ? applyChanges(text, r.changes) : null
}

// 帯の移動（TASK-35）。説明の表の 4 行
describe('planMove：帯を動かしたときに書く値', () => {
  const to = { type: 'dateRange', start: '2026-11-11', end: '2026-11-13' } as MoveTarget

  it('AC1: @実施日時 の日の範囲を動かすと、@実施日時 が動かした先の日の範囲になる', () => {
    expect(moved('- [ ] 帯\n  - @実施日時: 2026-11-10/2026-11-12\n', 'a.md#0', to)).toBe('- [ ] 帯\n  - @実施日時: 2026-11-11/2026-11-13\n')
  })

  it('AC1・AC3: 想定期間の帯（#plan）を動かすと @想定期間 が書き換わり、@実施日時 は足されない', () => {
    const text = '- [ ] 想定\n  - @想定期間: 2026-11-10/2026-11-12\n'
    const out = moved(text, 'a.md#0#plan', to)
    expect(out).toBe('- [ ] 想定\n  - @想定期間: 2026-11-11/2026-11-13\n')
    expect(out).not.toContain('@実施日時')
  })

  it('AC1: 日をまたぐ時刻の範囲の帯を動かすと、時刻はそのまま、日だけが同じ日数ずれる', () => {
    expect(moved('- [ ] 日またぎ\n  - @実施日時: 2026-11-10T09:00/2026-11-12T18:00\n', 'a.md#0', to)).toBe(
      '- [ ] 日またぎ\n  - @実施日時: 2026-11-11T09:00/2026-11-13T18:00\n',
    )
  })

  it('AC1: 日付だけの会議を動かすと、@実施日時 がその日になる', () => {
    expect(moved('- [ ] 定例 ##会議\n  - @実施日時: 2026-11-10\n', 'a.md#0', { type: 'date', date: '2026-11-11' })).toBe(
      '- [ ] 定例 ##会議\n  - @実施日時: 2026-11-11\n',
    )
  })

  it('仮（tentative）の値は、動かしても仮のまま', () => {
    // 仮は値の最後の ?（markdownParser の formatTime）
    expect(moved('- [ ] 仮\n  - @実施日時: 2026-11-10/2026-11-12?\n', 'a.md#0', to)).toBe('- [ ] 仮\n  - @実施日時: 2026-11-11/2026-11-13?\n')
  })
})

// まとめて動かしたあとの知らせ（TASK-34）
describe('moveManyMessage：まとめて動かしたあとの知らせ', () => {
  it('AC4: moves が 0 件（動かした 0・動かせない 0）なら知らせない', () => {
    expect(moveManyMessage(0, 0)).toBeNull()
  })

  it('AC3: 全部動かせたら「n 件を動かしました」', () => {
    expect(moveManyMessage(3, 0)).toBe('3 件を動かしました')
  })

  it('AC3: 動かせなかったものがあると「n 件を動かしました（m 件は動かせませんでした）」', () => {
    expect(moveManyMessage(2, 1)).toBe('2 件を動かしました（1 件は動かせませんでした）')
  })

  it('AC3: 動かせたものが 0 件でも、動かせなかったものがあれば知らせる', () => {
    expect(moveManyMessage(0, 2)).toBe('0 件を動かしました（2 件は動かせませんでした）')
  })
})

// ---- TASK-70 → TASK-89：持ち越しの写し（#carry）を動かす（元の行の @実施日時を書く） ----

describe('TASK-70・TASK-89：持ち越しの写し（#carry）の移動', () => {
  const GHOST_MD = '# 案件G\n## タスク\n- [ ] 持ち越しの作業\n  - @実施日時: 2026-11-09T10:00/11:00\n- [ ] 仮の作業\n  - @実施日時: 2026-11-09T10:00/11:00?\n- [x] 完了した作業\n  - @実施日時: 2026-11-09T10:00/11:00\n- [-] 中止した作業\n  - @実施日時: 2026-11-09T10:00/11:00\n'
  const gIndex = new VaultIndex(settings.parser)
  gIndex.setFile('案件/G.md', GHOST_MD)
  const gLine = (title: string): number => gIndex.entries().find((e) => e.item.title === title)!.item.line

  it('AC1: isMovableSuffix は null・due・plan・carry で true、ghost（廃止）・繰り返しの日付・x で false', () => {
    expect(isMovableSuffix(null)).toBe(true)
    expect(isMovableSuffix('due')).toBe(true)
    expect(isMovableSuffix('plan')).toBe(true)
    expect(isMovableSuffix('carry')).toBe(true)
    expect(isMovableSuffix('ghost')).toBe(false)
    expect(isMovableSuffix('2026-11-10')).toBe(false)
    expect(isMovableSuffix('x')).toBe(false)
  })

  it('AC2: #carry を range へ動かすと、行の @実施日時 が書き換わる（#carry なしと同じ結果）', () => {
    const to: MoveTarget = { type: 'range', date: '2026-11-12', start: '14:00', end: '15:00' }
    const id = `案件/G.md#${gLine('持ち越しの作業')}`
    const g = resolveMove(gIndex, `${id}#carry`, to)
    const plain = resolveMove(gIndex, id, to)
    expect(g.ok).toBe(true)
    expect(g).toEqual(plain)
    if (g.ok) expect(applyChanges(GHOST_MD, g.changes)).toContain('  - @実施日時: 2026-11-12T14:00/15:00')
  })

  it('AC2: #carry を date へ動かすと @実施日時: 2026-11-12。仮（?）は仮のまま', () => {
    const to: MoveTarget = { type: 'date', date: '2026-11-12' }
    const g = resolveMove(gIndex, `案件/G.md#${gLine('持ち越しの作業')}#carry`, to)
    expect(g.ok).toBe(true)
    if (g.ok) expect(applyChanges(GHOST_MD, g.changes)).toContain('  - @実施日時: 2026-11-12\n')
    const t = resolveMove(gIndex, `案件/G.md#${gLine('仮の作業')}#carry`, to)
    expect(t.ok).toBe(true)
    if (t.ok) expect(applyChanges(GHOST_MD, t.changes)).toContain('  - @実施日時: 2026-11-12?')
  })

  it('AC2: 元の行が消えた #carry は MSG_NOT_FOUND', () => {
    expect(resolveMove(gIndex, '案件/G.md#999#carry', { type: 'date', date: '2026-11-12' })).toEqual({ ok: false, message: MSG_NOT_FOUND })
  })

  it('AC3: 繰り返しの回は MSG_RECURRING・ICS は MSG_ICS・形の違う id は MSG_NOT_FOUND', () => {
    const to: MoveTarget = { type: 'date', date: '2026-11-12' }
    expect(resolveMove(index, '案件/繰り返し.md#2#2026-11-11', to)).toEqual({ ok: false, message: MSG_RECURRING })
    expect(resolveMove(index, 'ics:UID-1#2026-11-12T10:00', to)).toEqual({ ok: false, message: MSG_ICS })
    expect(resolveMove(index, 'でたらめ', to)).toEqual({ ok: false, message: MSG_NOT_FOUND })
  })

  it('AC4: 過去の完了・中止のタスクは、dummyOf・immovable・lock・readOnly のない block で、動かせる', () => {
    const items = toCalendarItems(gIndex, { from: '2026-11-09', to: '2026-11-15' }, { today: '2026-11-12', now: '2026-11-12T09:00' }, [], settings)
    for (const title of ['完了した作業', '中止した作業']) {
      const it0 = items.find((i) => i.title === title)!
      expect(it0.role).toBe('block')
      for (const k of ['dummyOf', 'immovable', 'lock', 'readOnly'] as const) expect((it0 as unknown as Record<string, unknown>)[k]).toBeUndefined()
      const r = resolveMove(gIndex, it0.id, { type: 'range', date: '2026-11-10', start: '09:00', end: '10:00' })
      expect(r.ok).toBe(true)
      if (r.ok) expect(applyChanges(GHOST_MD, r.changes)).toContain('2026-11-10T09:00/10:00')
    }
  })
})
