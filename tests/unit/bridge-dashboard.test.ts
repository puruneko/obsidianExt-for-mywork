import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { VaultIndex, boardRow, projectStatus, statusCopyText, boardHint, type Clock } from 'mywork-md-parser'
import { toBoardVM, taskKey, projectKey, emptyNowVM, emptyMyViewVM, emptyWeeklyVM } from '../../src/bridge/dashboard'
import { mergeSettings } from '../../src/settings/settings'

const clock: Clock = { today: '2026-11-10', now: '2026-11-10T10:40' }
// markdownParser の M9 で、見出し「タスク」を隠す既定がなくなった。この fixture の「## タスク」は隠す設定で確かめる
const settings = mergeSettings({ parser: { hiddenHeadings: ['タスク'] } }).settings

// markdownParser の fixture 4 つ（テスト用の Vault と同じパス・同じ文字）。古い書き方.md は入れない
const vault = resolve(__dirname, '../obs-e2e/vault')
const FILES = ['案件/社内システム.md', '_その他.md', '会議/2026-11-12 仕様すり合わせ.md', '無題.md']
function makeIndex(): VaultIndex {
  const index = new VaultIndex(settings.parser)
  for (const f of FILES) index.setFile(f, readFileSync(resolve(vault, f), 'utf8'))
  return index
}

describe('toBoardVM：案件', () => {
  const index = makeIndex()
  const vm = toBoardVM(index, clock, settings)
  const main = vm.projects.find((p) => p.name === '新基幹システム導入')!
  const row = boardRow(index, index.projectsByName('新基幹システム導入')[0], clock)
  const status = projectStatus(index, index.projectsByName('新基幹システム導入')[0], clock)

  it('閉じた案件（古い案件）は projects に入れず、closedCount は 1', () => {
    expect(vm.projects.map((p) => p.name)).toEqual(['新基幹システム導入', '勤怠システムの更新'])
    expect(vm.closedCount).toBe(1)
  })

  it('chips・nextMilestone・goal・moreCount は boardRow と同じ値', () => {
    expect(main.chips).toEqual(row.chips)
    expect(main.nextMilestone).toEqual({
      text: row.nextMilestone!.text,
      title: row.nextMilestone!.title,
      overdue: row.nextMilestone!.overdue,
      target: { path: '案件/社内システム.md', line: row.nextMilestone!.line },
    })
    expect(main.goal).toBe(row.goal)
    expect(main.moreCount).toBe(row.moreCount)
    expect(main.moreCount).toBe(2)
  })

  it('tasks は 3 件で、所属の行（context）は「設計フェーズ」だけ。hint は boardHint', () => {
    expect(main.tasks).toHaveLength(3)
    expect(row.activeTasks).toHaveLength(3)
    main.tasks.forEach((t, i) => {
      expect(t.context.map((c) => c.title)).toEqual(['設計フェーズ'])
      expect(t.hint).toBe(boardHint(row.activeTasks[i].ref.item, clock))
      expect(t.id).toBe(taskKey('案件/社内システム.md', row.activeTasks[i].ref.item.line))
      expect(t.target).toEqual({ path: '案件/社内システム.md', line: row.activeTasks[i].ref.item.line })
    })
  })

  it('status・copyText は projectStatus・statusCopyText と同じ', () => {
    expect(main.status.now).toBe(status.now)
    expect(main.status.progress).toBe(status.progress)
    expect(main.status.waiting).toBe(status.waiting)
    expect(main.status.unknowns.map((u) => u.text)).toEqual(status.unknownItems.map((u) => u.text))
    expect(main.copyText).toBe(statusCopyText('新基幹システム導入', status))
    expect(vm.allCopyText).toBe(vm.projects.map((p) => p.copyText).join('\n\n'))
  })

  it('案件の id は、見出し 1 の行を含む', () => {
    const p = index.projectsByName('新基幹システム導入')[0]
    expect(main.id).toBe(projectKey(p))
    expect(main.target).toEqual({ path: '案件/社内システム.md', line: p.line })
  })

  it('並びは設定の dashboard.sortMode に従う（優先度）', () => {
    const s = mergeSettings({ dashboard: { sortMode: 'priority' } }).settings
    expect(toBoardVM(index, clock, s).projects.map((p) => p.name)).toEqual(['新基幹システム導入', '勤怠システムの更新'])
  })
})

describe('toBoardVM：案件に属さないタスク', () => {
  const vm = toBoardVM(makeIndex(), clock, settings)

  it('unowned は 4 ファイル（パスの順）で、emptyTasks の count は 1', () => {
    expect(vm.unowned.map((u) => u.path)).toEqual(['_その他.md', '会議/2026-11-12 仕様すり合わせ.md', '案件/社内システム.md', '無題.md'])
    expect(vm.emptyTasks.count).toBe(1)
    expect(vm.emptyTasks.first).not.toBeNull()
  })

  it('各ファイルの tasks の数が total と合う（空のタスクは入らない）', () => {
    for (const u of vm.unowned) expect(u.tasks.length).toBeLessThanOrEqual(u.total)
  })
})

describe('ほかのタブの空の VM', () => {
  it('いま・マイビュー・週次は空', () => {
    expect(emptyNowVM()).toEqual({ reminders: [], today: [], doing: [], doneToday: [] })
    expect(emptyMyViewVM().groups).toEqual([])
    expect(emptyWeeklyVM().unowned).toEqual([])
  })
})
