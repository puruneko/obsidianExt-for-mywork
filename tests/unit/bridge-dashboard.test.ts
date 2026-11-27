import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { VaultIndex, boardRow, projectStatus, statusCopyText, boardHint, type Clock } from 'mywork-md-parser'
import { folderOf, mergeFolderOrder, nextMilestoneText, orderByFolder, shownBoardOf, toBoardVM, taskKey, projectKey, emptyNowVM, emptyMyViewVM, emptyWeeklyVM } from '../../src/bridge/dashboard'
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
      // 言葉つき（今日 11/10・区切りの期限 11/20 → あと 10 日）。title・overdue・target は boardRow のまま
      text: '次の区切り 11/20 ・ あと 10 日',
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

describe('nextMilestoneText（今日は 2026-11-16）', () => {
  const today = '2026-11-16'
  it('AC2: 2 日以上あと・あした・今日・過ぎた、の 4 つの形', () => {
    expect(nextMilestoneText('2026-11-20', today)).toBe('次の区切り 11/20 ・ あと 4 日')
    expect(nextMilestoneText('2026-11-18', today)).toBe('次の区切り 11/18 ・ あと 2 日')
    expect(nextMilestoneText('2026-11-17', today)).toBe('次の区切り 11/17 ・ あした')
    expect(nextMilestoneText('2026-11-16', today)).toBe('次の区切り 11/16 ・ 今日')
    expect(nextMilestoneText('2026-11-13', today)).toBe('次の区切り 11/13 ・ 3 日超過')
    expect(nextMilestoneText('2026-11-15', today)).toBe('次の区切り 11/15 ・ 1 日超過')
  })
  it('月・日の頭の 0 は付けず、年をまたいでも年は出さない', () => {
    expect(nextMilestoneText('2027-01-05', '2026-12-30')).toBe('次の区切り 1/5 ・ あと 6 日')
  })
})

describe('案件の置き場所とフォルダ（TASK-60）', () => {
  it('AC1: 総務/行事.md の案件 → location.text が総務/行事.md・target は line 0・folder が 総務。直下の 行事.md → folder は \'\'。深いフォルダはそのまま', () => {
    const index = new VaultIndex(settings.parser)
    index.setFile('総務/行事.md', '# 運動会\n## タスク\n- [ ] a\n# 忘年会\n## タスク\n- [ ] b\n')
    index.setFile('行事.md', '# 直下の案件\n## タスク\n- [ ] c\n')
    index.setFile('総務/2026/行事.md', '# 深い案件\n## タスク\n- [ ] d\n')
    const vm = toBoardVM(index, clock, settings)
    const by = (name: string) => vm.projects.find((p) => p.name === name)!
    expect(by('運動会').location).toEqual({ text: '総務/行事.md', target: { path: '総務/行事.md', line: 0 } })
    expect(by('運動会').folder).toBe('総務')
    // 1 つのファイルに案件が 2 つ：同じ location・folder
    expect(by('忘年会').location?.text).toBe('総務/行事.md')
    expect(by('忘年会').folder).toBe('総務')
    expect(by('直下の案件').location?.text).toBe('行事.md')
    expect(by('直下の案件').folder).toBe('')
    expect(by('深い案件').folder).toBe('総務/2026')
  })

  it('区切りのない案件は nextMilestone が null', () => {
    const index = new VaultIndex(settings.parser)
    index.setFile('案件/x.md', '# 区切りなし\n## タスク\n- [ ] a\n')
    expect(toBoardVM(index, clock, settings).projects[0].nextMilestone).toBeNull()
  })

  it('folderOf：最後の / より前', () => {
    expect(folderOf('総務/行事.md')).toBe('総務')
    expect(folderOf('行事.md')).toBe('')
    expect(folderOf('a/b/c.md')).toBe('a/b')
  })
})

describe('orderByFolder', () => {
  it('AC3: 経理・総務・\'\'・総務 の順の 4 件 → \'\'・経理・総務（元の 2 番目）・総務（元の 4 番目）。元の順を保つ', () => {
    const src = [
      { id: 'a', folder: '経理' },
      { id: 'b', folder: '総務' },
      { id: 'c', folder: '' },
      { id: 'd', folder: '総務' },
    ]
    expect(orderByFolder(src).map((p) => p.id)).toEqual(['c', 'a', 'b', 'd'])
    expect(src.map((p) => p.id)).toEqual(['a', 'b', 'c', 'd']) // 元は変えない
  })
  it('folder がない案件は \'\' として扱う', () => {
    expect(orderByFolder([{ id: 'x', folder: '経理' }, { id: 'y' }]).map((p) => p.id)).toEqual(['y', 'x'])
  })
})

describe('TASK-72：mergeFolderOrder', () => {
  const folder = (id: string): string => (id.startsWith('a') ? 'F1' : 'F2')
  const base = ['a1', 'b1', 'a2', 'b2']

  it('AC1: F1 の中で入れ替えると、F1 の席に入れ直す', () => {
    expect(mergeFolderOrder(base, ['a2', 'a1', 'b1', 'b2'], folder)).toEqual(['a2', 'b1', 'a1', 'b2'])
  })

  it('AC1: F2 の中で入れ替えると、F2 の席に入れ直す', () => {
    expect(mergeFolderOrder(base, ['a1', 'a2', 'b2', 'b1'], folder)).toEqual(['a1', 'b2', 'a2', 'b1'])
  })

  it('AC1: 来た並びがフォルダ順のままなら、baseIds と同じ中身', () => {
    expect(mergeFolderOrder(base, ['a1', 'a2', 'b1', 'b2'], folder)).toEqual(base)
  })

  it('AC2: 同じ集合でない（長さが違う・知らない id）ときは、来た並びをそのまま返す。元の配列は変えない', () => {
    const short = ['a2', 'a1']
    expect(mergeFolderOrder(base, short, folder)).toEqual(['a2', 'a1'])
    const unknown = ['a1', 'a2', 'b1', 'zz']
    expect(mergeFolderOrder(base, unknown, folder)).toEqual(unknown)
    expect(base).toEqual(['a1', 'b1', 'a2', 'b2'])
    expect(short).toEqual(['a2', 'a1'])
  })

  it('フォルダが 1 つ・案件が 1 件のときは同じ並び', () => {
    expect(mergeFolderOrder(['a1', 'a2'], ['a2', 'a1'], folder)).toEqual(['a2', 'a1'])
    expect(mergeFolderOrder(['a1'], ['a1'], folder)).toEqual(['a1'])
  })
})

describe('TASK-72：shownBoardOf', () => {
  const board = (mode: 'priority' | 'standard' | 'nextMilestone') => toBoardVM(makeIndex(), clock, mergeSettings({ dashboard: { sortMode: mode, sortModeMigrated: true }, parser: { hiddenHeadings: ['タスク'] } }).settings)

  it('AC3: まとめているとき、sortable を上書きしない（toBoardVM の元の値のまま。並びが優先度かどうかは部品が sortMode で見る）', () => {
    for (const mode of ['priority', 'standard', 'nextMilestone'] as const) {
      const b = board(mode)
      expect(b.projects.length).toBeGreaterThan(0)
      const shown = shownBoardOf(b, true)
      expect(shown.projects.map((p) => p.sortable)).toEqual(orderByFolder(b.projects).map((p) => p.sortable))
      expect(shown.projects.every((p) => p.sortable === true)).toBe(true) // 元の値（toBoardVM は常に true）
    }
  })

  it('AC3: まとめているとき、案件はフォルダの名前の順になる', () => {
    const b = board('priority')
    expect(shownBoardOf(b, true).projects.map((p) => p.id)).toEqual(orderByFolder(b.projects).map((p) => p.id))
  })

  it('AC3: まとめないときは、渡した案件ボードをそのまま返す', () => {
    const b = board('priority')
    expect(shownBoardOf(b, false)).toBe(b)
  })
})
