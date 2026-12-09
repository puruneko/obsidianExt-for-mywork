import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { KINDS } from 'mywork-design-tokens'
import { VaultIndex, applyChanges, type Clock, type ProjectNode, type Scope } from 'mywork-md-parser'
import type { GanttRow } from 'svelte-gantt-lib'
import { fileOfRowId, ganttDueToChanges, ganttSpanToChanges, isSpecialFile, specialProjectsFor, toGanttRows, withFileRows } from '../../src/bridge/gantt'
import { fromGanttSpan, toGanttSpan } from '../../src/bridge/time'
import { taskKey } from '../../src/bridge/dashboard'
import { mergeSettings } from '../../src/settings/settings'

// markdownParser の M9 で、見出し「タスク」を隠す既定がなくなった。この fixture の「## タスク」は隠す設定で確かめる
const settings = mergeSettings({ parser: { hiddenHeadings: ['タスク'] } }).settings
const clock: Clock = { today: '2026-11-10', now: '2026-11-10T15:10' }

const vault = resolve(__dirname, '../obs-e2e/vault')
const FILES = ['案件/社内システム.md', '_その他.md', '会議/2026-11-12 仕様すり合わせ.md', '無題.md']
const SHELF = '案件/社内システム.md'

function fixtureIndex(): VaultIndex {
  const index = new VaultIndex(settings.parser)
  for (const f of FILES) index.setFile(f, readFileSync(resolve(vault, f), 'utf8'))
  return index
}
const index = fixtureIndex()
const project = (name: string): ProjectNode => index.projectsByName(name)[0]
const lineOf = (title: string): number => (index.doc(SHELF)?.items.find((i) => i.title === title)?.line ?? -1)
const idOf = (title: string): string => taskKey(SHELF, lineOf(title))
const summary = (rows: GanttRow[]) => rows.map((r) => [r.title, r.depth, r.kind])

describe('toGanttRows：案件モード（新基幹システム導入）', () => {
  const all = toGanttRows(index, { type: 'project', project: project('新基幹システム導入') }, clock)
  // いちばん上は案件の行。案件の中の行は、その下（深さ 1 から）
  const rows = all.slice(1)

  it('AC1: いちばん上に案件の行（isProject・深さ 0）。2 行目は深さ 1 で、親は案件の行', () => {
    expect(all[0]).toMatchObject({ kind: 'group', isProject: true, title: '新基幹システム導入', depth: 0, parentId: null })
    expect(all[1]).toMatchObject({ depth: 1, parentId: all[0].id })
  })

  it('AC2: 案件に @想定期間 がなければ plan は null', () => {
    expect(all[0].plan).toBeNull()
  })

  it('設計フェーズ（group・区切り・期限 11/20）と 6 つのタスクを、md の上からの順・depth つきで返し、「タスク」「メモ」の見出しの行は返さない', () => {
    expect(summary(rows)).toEqual([
      ['設計フェーズ', 1, 'group'],
      ['帳票レイアウト確認', 2, 'task'],
      ['画面一覧の作成', 2, 'task'],
      ['Bさんに見積を依頼', 2, 'task'],
      ['要件の確認', 2, 'task'],
      ['Aさんにお礼を言う', 2, 'task'],
      ['締め日を経理に確認', 2, 'task'],
    ])
    expect(rows.map((r) => r.title)).not.toContain('タスク')
    expect(rows.map((r) => r.title)).not.toContain('メモ')
  })

  it('設計フェーズ：isMilestone・due は 11/20 の日付・shape と state は null', () => {
    const g = rows[0]
    expect(g).toMatchObject({ id: idOf('設計フェーズ'), parentId: all[0].id, isMilestone: true, due: { type: 'date', date: '2026-11-20' }, shape: null, state: null })
  })

  it('タスクの parentId は設計フェーズ。id は <パス>#<行>', () => {
    for (const r of rows.slice(1)) expect(r.parentId).toBe(idOf('設計フェーズ'))
    expect(rows[2].id).toBe(`${SHELF}#${lineOf('画面一覧の作成')}`)
  })

  it('画面一覧の作成：想定期間・実施日時・種類の形・状態', () => {
    expect(rows[2]).toMatchObject({
      kind: 'task',
      shape: KINDS.work,
      state: 'doing',
      plan: { type: 'dateRange', start: '2026-11-05', end: '2026-11-12' },
      schedule: { type: 'timeRange', date: '2026-11-10', start: '10:30', end: '12:00' },
      due: null,
    })
  })

  it('依頼・他人の作業は、相手の名前（person）を持つ', () => {
    expect(rows[3]).toMatchObject({ person: 'Bさん', shape: KINDS.request, schedule: { type: 'instant', date: '2026-11-12', time: '10:00' } })
    expect(rows[6]).toMatchObject({ person: 'Cさん', shape: KINDS.others })
  })

  it('期限は due に渡す（過ぎた印の文字は ganttchart が作るので、行には付けない）', () => {
    expect(rows[1].due).toEqual({ type: 'date', date: '2026-11-06' })
    expect(rows[1]).not.toHaveProperty('dueOverdueText')
  })

  it('日付のない行（要件の確認の想定期間なし）は plan・schedule・due が null', () => {
    expect(rows[5]).toMatchObject({ plan: null, schedule: { type: 'date', date: '2026-11-10' } })
    expect(rows[4]).toMatchObject({ plan: null, schedule: null })
  })
})

describe('toGanttRows：会議・小タスク枠・ほかの案件', () => {
  it('勤怠システムの更新：案件の行の下に、タスクが 1 件（hidden の見出しの下。親は案件の行・depth 1）', () => {
    const rows = toGanttRows(index, { type: 'project', project: project('勤怠システムの更新') }, clock)
    expect(summary(rows)).toEqual([
      ['勤怠システムの更新', 0, 'group'],
      ['端末の見積を取る', 1, 'task'],
    ])
    expect(rows[1].parentId).toBe(rows[0].id)
  })

  it('AC2: 案件の見出しの下に @想定期間 があれば、案件の行の plan にその期間が入る', () => {
    const idx = new VaultIndex(settings.parser)
    idx.setFile('案件/m.md', '# 案件M\n- @想定期間: 2026-11-10/2026-11-20\n## タスク\n- [ ] a\n')
    const rows = toGanttRows(idx, { type: 'project', project: idx.projectsByName('案件M')[0] }, clock)
    expect(rows[0]).toMatchObject({ isProject: true, plan: { type: 'dateRange', start: '2026-11-10', end: '2026-11-20' } })
  })

  it('会議の task は lockSchedule', () => {
    const idx = new VaultIndex(settings.parser)
    idx.setFile('案件/m.md', '# 案件M\n## タスク\n- [ ] 定例 ##会議\n  - @実施日時: 2026-11-12T10:00/11:00\n- [ ] 普通\n')
    const rows = toGanttRows(idx, { type: 'project', project: idx.projectsByName('案件M')[0] }, clock).slice(1)
    expect(rows[0]).toMatchObject({ title: '定例', lockSchedule: true })
    expect(rows[1].lockSchedule).toBeUndefined()
  })

  it('チェックのない予定の行（小タスク枠）は kind が entry で、state は null', () => {
    const idx = new VaultIndex(settings.parser)
    idx.setFile('案件/m.md', '# 案件M\n## タスク\n- 小タスクの実施 ##小タスク枠\n  - @実施日時: 2026-11-12T16:00/16:30\n')
    const rows = toGanttRows(idx, { type: 'project', project: idx.projectsByName('案件M')[0] }, clock).slice(1)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ kind: 'entry', state: null, schedule: { type: 'timeRange', start: '16:00', end: '16:30' } })
  })

  it('どの案件にもある見出し以外の見出し（## 準備）は、まとまりの行になり、その下の項目の親になる', () => {
    const idx = new VaultIndex(settings.parser)
    idx.setFile('案件/m.md', '# 案件M\n## 準備\n- [ ] a\n## タスク\n- [ ] b\n')
    const rows = toGanttRows(idx, { type: 'project', project: idx.projectsByName('案件M')[0] }, clock).slice(1)
    expect(summary(rows)).toEqual([
      ['準備', 1, 'group'],
      ['a', 2, 'task'],
      ['b', 1, 'task'],
    ])
    expect(rows[1].parentId).toBe(rows[0].id)
  })
})

describe('toGanttRows：棚モード（この棚の全案件）', () => {
  const rows = toGanttRows(index, { type: 'shelf', path: SHELF }, clock)

  it('閉じていない案件をまとまりの行（depth 0）にして、その下に案件の行を入れる（古い案件は出ない）', () => {
    // 置き換え（TASK-155。parser M97）：前は ['新基幹システム導入', '勤怠システムの更新']。社内システム.md の H1 より前（棚のメモ）が、ファイル名の案件「社内システム」として先頭に加わる
    expect(rows.filter((r) => r.depth === 0).map((r) => r.title)).toEqual(['社内システム', '新基幹システム導入', '勤怠システムの更新'])
    expect(rows.map((r) => r.title)).not.toContain('古い案件')
  })

  it('案件の下の行は depth が 1 つ深く、案件の行が親（案件の行の due は案件の期限）', () => {
    // 置き換え（TASK-155）：案件の行は rows[0] から、「新基幹システム導入」の行の位置（ファイル名の案件の行が前に加わった分）に変えた。確かめる中身は同じ
    const at = rows.findIndex((r) => r.title === '新基幹システム導入')
    expect(at).toBeGreaterThan(0)
    const p = rows[at]
    expect(p).toMatchObject({ kind: 'group', due: { type: 'date', date: '2027-03-31' }, parentId: null })
    expect(rows[at + 1]).toMatchObject({ title: '設計フェーズ', depth: 1, parentId: p.id })
    expect(rows[at + 2]).toMatchObject({ title: '帳票レイアウト確認', depth: 2, parentId: rows[at + 1].id })
    const last = rows[rows.length - 1]
    expect(last).toMatchObject({ title: '端末の見積を取る', depth: 1 })
    expect(last.parentId).toBe(rows.find((r) => r.title === '勤怠システムの更新')?.id)
  })

  // 旧「棚でないファイルは空」（_その他.md で確かめていた）は TASK-102 で変わった。特別なファイルは下の describe で確かめる。
  // ここは棚でないファイル（会議メモ）が空のままであることを確かめる
  it('棚でないファイル（会議メモ）は空。特別なファイルは TASK-102 で出る', () => {
    expect(toGanttRows(index, { type: 'shelf', path: '会議/2026-11-12 仕様すり合わせ.md' }, clock)).toEqual([])
  })
})

describe('toGanttRows：projects モード（「対象」で絞った案件。TASK-52）', () => {
  const projects = index.projects().filter((p) => p.path === SHELF && !p.closed)

  it('AC3: keys が null なら、棚モードと同じ形（案件をまとまりの行にして、その下に案件の行）。閉じた案件は出ない', () => {
    const rows = toGanttRows(index, { type: 'projects', projects: index.projects().filter((p) => p.path === SHELF), keys: null }, clock)
    expect(rows).toEqual(toGanttRows(index, { type: 'shelf', path: SHELF }, clock))
  })

  it('AC3: 案件 2 つ・keys が 1 つのタスクだけ → 行は、案件 2 つの行と、そのタスクと、そのタスクの親のまとまりだけ', () => {
    const keys = new Set([idOf('帳票レイアウト確認')])
    const rows = toGanttRows(index, { type: 'projects', projects, keys }, clock)
    // 置き換え（TASK-155。parser M97）：前は案件 2 つ。ファイル名の案件「社内システム」（H1 より前）が先頭の案件の行として加わる（keys に入らないので、その下の行はない）
    expect(rows.map((r) => r.title)).toEqual(['社内システム', '新基幹システム導入', '設計フェーズ', '帳票レイアウト確認', '勤怠システムの更新'])
    expect(rows.filter((r) => r.depth === 0).map((r) => r.title)).toEqual(['社内システム', '新基幹システム導入', '勤怠システムの更新'])
  })

  it('keys が空の集まりなら、案件の行だけが残る', () => {
    const rows = toGanttRows(index, { type: 'projects', projects, keys: new Set() }, clock)
    // 置き換え（TASK-155）：前は ['新基幹システム導入', '勤怠システムの更新']。ファイル名の案件「社内システム」が先頭に加わる
    expect(rows.map((r) => r.title)).toEqual(['社内システム', '新基幹システム導入', '勤怠システムの更新'])
  })

  it('案件が 0 件なら空', () => {
    expect(toGanttRows(index, { type: 'projects', projects: [], keys: null }, clock)).toEqual([])
  })
})

describe('ganttSpanToChanges：なぞった・動かした期間を書く', () => {
  const text = readFileSync(resolve(vault, SHELF), 'utf8')

  it('plan に dateRange：@想定期間: 2026-11-13/2026-11-19 を書く（元の想定期間を置き換える）', () => {
    const r = ganttSpanToChanges(index, idOf('画面一覧の作成'), 'plan', { type: 'dateRange', start: '2026-11-13', end: '2026-11-19' })
    expect(r?.path).toBe(SHELF)
    const after = applyChanges(text, r!.changes)
    expect(after).toContain('    - @想定期間: 2026-11-13/2026-11-19\n')
    expect(after).not.toContain('2026-11-05/2026-11-12')
    expect(after).toContain('2026-11-10T10:30/12:00') // 実施日時はそのまま
  })

  it('schedule に timeRange：@実施日時: 2026-11-10T09:30/11:00 を書く', () => {
    const r = ganttSpanToChanges(index, idOf('画面一覧の作成'), 'schedule', { type: 'timeRange', date: '2026-11-10', start: '09:30', end: '11:00' })
    const after = applyChanges(text, r!.changes)
    expect(after).toContain('    - @実施日時: 2026-11-10T09:30/11:00\n')
    expect(after).not.toContain('2026-11-10T10:30/12:00')
  })

  it('schedule に日の範囲（dateRange）：@実施日時: 2026-11-12/2026-11-14 を書く（日の目盛りでなぞったとき）', () => {
    const r = ganttSpanToChanges(index, idOf('要件の確認'), 'schedule', { type: 'dateRange', start: '2026-11-12', end: '2026-11-14' })
    expect(r).not.toBeNull()
    expect(applyChanges(text, r!.changes)).toContain('    - @実施日時: 2026-11-12/2026-11-14\n')
  })

  it('日付のない行（要件の確認）に plan を書くと、@想定期間 の行が足される', () => {
    const r = ganttSpanToChanges(index, idOf('要件の確認'), 'plan', { type: 'dateRange', start: '2026-11-12', end: '2026-11-13' })
    expect(applyChanges(text, r!.changes)).toContain('    - @想定期間: 2026-11-12/2026-11-13\n')
  })

  it('1 日の値（date）は @想定期間: 2026-11-12', () => {
    const r = ganttSpanToChanges(index, idOf('要件の確認'), 'plan', { type: 'date', date: '2026-11-12' })
    expect(applyChanges(text, r!.changes)).toContain('    - @想定期間: 2026-11-12\n')
  })

  it('行が見つからない id・まとまりの行に想定期間は null', () => {
    expect(ganttSpanToChanges(index, 'なし.md#3', 'plan', { type: 'date', date: '2026-11-12' })).toBeNull()
    expect(ganttSpanToChanges(index, 'ふつうの文字', 'plan', { type: 'date', date: '2026-11-12' })).toBeNull()
    expect(ganttSpanToChanges(index, idOf('設計フェーズ'), 'plan', { type: 'date', date: '2026-11-12' })).toBeNull()
  })
})

describe('ganttDueToChanges：ここを期限にする', () => {
  const text = readFileSync(resolve(vault, SHELF), 'utf8')

  it('タスクの @期限 を押した日（時刻なし）にする', () => {
    const r = ganttDueToChanges(index, idOf('画面一覧の作成'), '2026-11-14')
    expect(applyChanges(text, r!.changes)).toContain('    - @期限: 2026-11-14\n')
  })

  it('区切り（まとまり）の期限も変えられる', () => {
    const r = ganttDueToChanges(index, idOf('設計フェーズ'), '2026-11-25')
    const after = applyChanges(text, r!.changes)
    expect(after).toContain('  - @期限: 2026-11-25\n')
    expect(after).not.toContain('@期限: 2026-11-20')
  })

  it('案件の行（見出し 1）の期限も変えられる', () => {
    const r = ganttDueToChanges(index, taskKey(SHELF, project('新基幹システム導入').line), '2027-04-30')
    expect(applyChanges(text, r!.changes)).toContain('- @期限: 2027-04-30\n')
  })
})

describe('toGanttSpan・fromGanttSpan', () => {
  it('5 つの形が行き来できる（仮の印は外れる）', () => {
    const values = [
      { type: 'date', date: '2026-11-10', tentative: false },
      { type: 'instant', date: '2026-11-10', time: '15:00', tentative: false },
      { type: 'timeRange', date: '2026-11-10', start: '09:00', end: '10:00', tentative: false },
      { type: 'dateRange', start: '2026-11-10', end: '2026-11-12', tentative: false },
      { type: 'dateTimeRange', start: { date: '2026-11-10', time: '22:00' }, end: { date: '2026-11-11', time: '06:00' }, tentative: false },
    ] as const
    for (const v of values) expect(fromGanttSpan(toGanttSpan(v))).toEqual(v)
    expect(toGanttSpan({ type: 'date', date: '2026-11-10', tentative: true })).toEqual({ type: 'date', date: '2026-11-10' })
  })
})

describe('toGanttRows：特別なファイル（_その他.md・_calendar.md）の案件（TASK-102）', () => {
  // 特別なファイルを 1 つだけ入れた索引
  const special = (path: string, text: string): VaultIndex => {
    const idx = new VaultIndex(settings.parser)
    idx.setFile(path, text)
    return idx
  }
  const shelf = (path: string) => ({ type: 'shelf' as const, path })

  it('AC1: テスト用の Vault の _その他.md は、案件「個人の用事」（深さ 0・id _その他.md#0）の下に 2 つのタスク（深さ 1）', () => {
    const rows = toGanttRows(index, shelf('_その他.md'), clock)
    expect(rows[0]).toMatchObject({ id: '_その他.md#0', title: '個人の用事', depth: 0, kind: 'group', isProject: true, parentId: null })
    expect(summary(rows)).toEqual(expect.arrayContaining([['健康診断の予約', 1, 'task'], ['部長に予算を確認', 1, 'task']]))
  })

  it('AC2: 見出し 1 より前のタスクは深さ 0・parentId null、見出し 1 の案件は後ろに出る', () => {
    const rows = toGanttRows(special('_その他.md', '- [ ] 先頭のタスク\n  - @期限: 2026-11-12\n# 用事\n- [ ] 中のタスク\n'), shelf('_その他.md'), clock)
    expect(summary(rows)).toEqual([
      ['先頭のタスク', 0, 'task'],
      ['用事', 0, 'group'],
      ['中のタスク', 1, 'task'],
    ])
    expect(rows[0]).toMatchObject({ id: '_その他.md#0', parentId: null })
  })

  it('AC3: 見出し 1 がない _その他.md は、タスクだけを深さ 0 で出す。_calendar.md の案件も同じ形で出る', () => {
    expect(summary(toGanttRows(special('_その他.md', '- [ ] だけ\n'), shelf('_その他.md'), clock))).toEqual([['だけ', 0, 'task']])
    expect(summary(toGanttRows(special('_calendar.md', '# 予定\n- [ ] カレンダーのタスク\n'), shelf('_calendar.md'), clock))).toEqual([
      ['予定', 0, 'group'],
      ['カレンダーのタスク', 1, 'task'],
    ])
  })

  it('AC3: ふつうの案件ファイルの shelf モードは、この task の前と同じ（sub/_その他.md は特別なファイルではない）', () => {
    const idx = special('sub/_その他.md', '# A\n- [ ] t\n')
    expect(summary(toGanttRows(idx, shelf('sub/_その他.md'), clock))).toEqual([
      ['A', 0, 'group'],
      ['t', 1, 'task'],
    ])
    // 案件ファイル（案件/社内システム.md）の shelf は、閉じていない案件の行（前と同じ）
    const projectTitles = toGanttRows(index, shelf(SHELF), clock).filter((r) => r.isProject).map((r) => r.title)
    expect(projectTitles).toEqual(index.projects().filter((x) => x.path === SHELF && !x.closed).map((x) => x.name))
    expect(summary(toGanttRows(index, shelf(SHELF), clock)).map((r) => r[0])).not.toContain('個人の用事')
  })

  it('AC4: isSpecialFile は _その他.md・_calendar.md で true、案件ファイル・フォルダの中の _その他.md で false', () => {
    expect(isSpecialFile(index, '_その他.md')).toBe(true)
    expect(isSpecialFile(index, '_calendar.md')).toBe(true)
    expect(isSpecialFile(index, SHELF)).toBe(false)
    expect(isSpecialFile(index, 'sub/_その他.md')).toBe(false)
  })
})

describe('toGanttRows：ファイルの行（TASK-103。設定 gantt.showFileRows）', () => {
  const FILE_ID = '案件/社内システム.md#file'
  const fileRows = (rows: GanttRow[]) => rows.filter((r) => r.isFile === true)
  const stub = (id: string): GanttRow => ({ id, parentId: null, depth: 0, kind: 'task', title: id, shape: null, state: null, plan: null, schedule: null, due: null })

  it('AC1: いまの案件（新基幹システム導入）を showFileRows: true で作ると、1 行目がファイルの行、2 行目が案件（深さ 1）、3 行目が設計フェーズ（深さ 2）', () => {
    const off = toGanttRows(index, { type: 'project', project: project('新基幹システム導入') }, clock)
    const on = toGanttRows(index, { type: 'project', project: project('新基幹システム導入') }, clock, { showFileRows: true })
    expect(on[0]).toMatchObject({ id: FILE_ID, isFile: true, kind: 'group', title: '案件/社内システム', depth: 0, parentId: null, plan: null, due: null })
    expect(on[1]).toMatchObject({ title: '新基幹システム導入', depth: 1, parentId: FILE_ID, isProject: true })
    expect(on[2]).toMatchObject({ title: '設計フェーズ', depth: 2 })
    expect(on.length).toBe(off.length + 1)
  })

  it('AC2: 案件ファイル（案件/社内システム.md）の shelf は、ファイルの行 1 つの下に 2 つの案件（深さ 1）', () => {
    const rows = toGanttRows(index, { type: 'shelf', path: SHELF }, clock, { showFileRows: true })
    expect(fileRows(rows).map((r) => r.id)).toEqual([FILE_ID])
    const projects = rows.filter((r) => r.isProject)
    // 置き換え（TASK-155。parser M97）：前は 2 つの案件。H1 より前の棚のメモがファイル名の案件「社内システム」として先頭に加わる
    expect(projects.map((r) => [r.title, r.depth, r.parentId])).toEqual([
      ['社内システム', 1, FILE_ID],
      ['新基幹システム導入', 1, FILE_ID],
      ['勤怠システムの更新', 1, FILE_ID],
    ])
  })

  it('AC2: 特別なファイル（_その他.md）の見出し 1 より前のタスクは、ファイルの行の直下（深さ 1・親がファイルの行）', () => {
    const idx = new VaultIndex(settings.parser)
    idx.setFile('_その他.md', '- [ ] 先頭のタスク\n# 用事\n- [ ] 中のタスク\n')
    const rows = toGanttRows(idx, { type: 'shelf', path: '_その他.md' }, clock, { showFileRows: true })
    expect(summary(rows)).toEqual([
      ['_その他', 0, 'group'],
      ['先頭のタスク', 1, 'task'],
      ['用事', 1, 'group'],
      ['中のタスク', 2, 'task'],
    ])
    expect(rows[1]).toMatchObject({ id: '_その他.md#0', parentId: '_その他.md#file' })
  })

  it('AC3: withFileRows([]) は []。a.md#1・b.md#2・a.md#3 は、ファイルの行ごとにまとめられる（id の順）', () => {
    expect(withFileRows([])).toEqual([])
    const out = withFileRows([stub('a.md#1'), stub('b.md#2'), stub('a.md#3')])
    expect(out.map((r) => r.id)).toEqual(['a.md#file', 'a.md#1', 'a.md#3', 'b.md#file', 'b.md#2'])
    expect(out[1]).toMatchObject({ depth: 1, parentId: 'a.md#file' })
  })

  it('AC3: fileOfRowId は <パス>#file でパス、<パス>#3 で null。ファイルの行に locked は付かない', () => {
    expect(fileOfRowId('総務/行事.md#file')).toBe('総務/行事.md')
    expect(fileOfRowId('総務/行事.md#3')).toBeNull()
    expect(fileRows(toGanttRows(index, { type: 'shelf', path: SHELF }, clock, { showFileRows: true }))[0].locked).toBeUndefined()
  })

  it('AC4: 引数を省いた toGanttRows はファイルの行を出さない（今と同じ）', () => {
    expect(fileRows(toGanttRows(index, { type: 'shelf', path: SHELF }, clock))).toEqual([])
    expect(fileRows(toGanttRows(index, { type: 'shelf', path: SHELF }, clock, { showFileRows: false }))).toEqual([])
  })
})

describe('specialProjectsFor：特別なファイルの案件（TASK-104。設定 gantt.showSpecialProjects が ON のとき）', () => {
  const names = (ps: ProjectNode[]) => ps.map((p) => p.name)
  // 条件は keys だけを使う関数なので、中身は見ない（形だけ）
  const query = { type: 'query', name: 'q', conditions: {} } as unknown as Scope
  const healthLine = index.doc('_その他.md')?.items.find((i) => i.title === '健康診断の予約')?.line ?? -1

  it('AC1: Vault 全体は「個人の用事」、フォルダ「案件」は []、フォルダ「」（Vault 直下）は「個人の用事」', () => {
    expect(names(specialProjectsFor(index, { type: 'vault' }, null))).toEqual(['個人の用事'])
    expect(specialProjectsFor(index, { type: 'folder', path: '案件' }, null)).toEqual([])
    expect(names(specialProjectsFor(index, { type: 'folder', path: '' }, null))).toEqual(['個人の用事'])
  })

  it('AC2: 条件は、当たる行を持つ特別なファイルの案件だけ。keys が null・file・project の範囲は []', () => {
    expect(names(specialProjectsFor(index, query, new Set([taskKey('_その他.md', healthLine)])))).toEqual(['個人の用事'])
    expect(specialProjectsFor(index, query, new Set([idOf('帳票レイアウト確認')]))).toEqual([])
    expect(specialProjectsFor(index, query, null)).toEqual([])
    expect(specialProjectsFor(index, { type: 'file', path: '_その他.md' }, null)).toEqual([])
    expect(specialProjectsFor(index, { type: 'project', path: '_その他.md', name: '個人の用事' }, null)).toEqual([])
  })

  it('AC3: 特別なファイルの案件を projects に足すと、最後の案件の行が「個人の用事」（深さ 0・isProject）', () => {
    const projects = [...index.projects(), ...specialProjectsFor(index, { type: 'vault' }, null)]
    const projectRows = toGanttRows(index, { type: 'projects', projects, keys: null }, clock).filter((r) => r.isProject)
    expect(projectRows[projectRows.length - 1]).toMatchObject({ title: '個人の用事', depth: 0, kind: 'group' })
  })
})

describe('ファイル名の案件（H1 のないファイル。TASK-155）', () => {
  const build = (files: Record<string, string>) => {
    const idx = new VaultIndex(settings.parser)
    for (const [p, t] of Object.entries(files)) idx.setFile(p, t)
    return idx
  }
  const all = (idx: VaultIndex) => toGanttRows(idx, { type: 'projects', projects: idx.projects(), keys: null }, clock)

  it('AC3：案件の行（group・isProject・title・due）→ タスク → まとまり → その中のタスクの順', () => {
    const idx = build({ '案件/新基幹.md': '- @ゴール: 年内\n- @期限: 2026-12-31\n- [ ] 画面を決める\n## 設計\n- [ ] 構成\n' })
    const rows = all(idx)
    expect(rows.map((r) => [r.title, r.depth])).toEqual([['新基幹', 0], ['画面を決める', 1], ['設計', 1], ['構成', 2]])
    expect(rows[0]).toMatchObject({ kind: 'group', isProject: true, title: '新基幹', plan: null, due: { type: 'date', date: '2026-12-31' } })
  })

  it('TASK-157：0 行目がタスクのファイル名の案件でも、行 id が重ならない（案件の行は <パス>#project・タスクは <パス>#0）', () => {
    const idx = build({ '無題.md': '- [ ] 最初のタスク\n- [ ] 二つ目\n' })
    const rows = all(idx)
    const ids = rows.map((r) => r.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(rows.map((r) => [r.title, r.id])).toEqual([['無題', '無題.md#project'], ['最初のタスク', '無題.md#0'], ['二つ目', '無題.md#1']])
  })

  it('AC3：0 行目が見出し 2 のファイルでも、その見出しの行が出る（h.line >= p.line）', () => {
    const idx = build({ '案件/設計だけ.md': '## 設計\n- [ ] 構成\n' })
    expect(all(idx).map((r) => [r.title, r.depth])).toEqual([['設計だけ', 0], ['設計', 1], ['構成', 2]])
  })

  it('AC3：途中に H1 があるファイルは、2 つの案件の行にタスクが正しく分かれる', () => {
    const idx = build({ '案件/社内.md': '- @ゴール: 全体\n- [ ] 月次\n# 別件\n- @ゴール: 別\n- [ ] 作業\n' })
    const rows = all(idx)
    expect(rows.map((r) => [r.title, r.depth])).toEqual([['社内', 0], ['月次', 1], ['別件', 0], ['作業', 1]])
    const proj = rows.filter((r) => r.isProject)
    expect(rows.find((r) => r.title === '月次')?.parentId).toBe(proj[0].id)
    expect(rows.find((r) => r.title === '作業')?.parentId).toBe(proj[1].id)
  })
})
