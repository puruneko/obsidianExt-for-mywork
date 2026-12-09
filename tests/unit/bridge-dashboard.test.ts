import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { VaultIndex, boardRow, projectStatus, statusCopyText, boardHint, type Clock } from 'mywork-md-parser'
import { folderOf, mergeFolderOrder, nextMilestoneText, orderByFolder, projectTaskRefs, shownBoardOf, toBoardVM, taskKey, projectKey, emptyNowVM, emptyMyViewVM, emptyWeeklyVM, isPriorityValue, priorityRaw, toInboxVM, inboxSignature, toPickupVM, projectProps } from '../../src/bridge/dashboard'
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
    // 置き換え（TASK-155。parser M97）：H1 のないファイルはファイル名が案件になる。前の期待は H1 の案件 2 つだけ
    // （['新基幹システム導入', '勤怠システムの更新']）→ 今は、その 2 つに、ファイル名の案件 2 つ（社内システム.md の H1 より前・無題.md）が加わる
    const names = vm.projects.map((p) => p.name)
    expect(names.slice(0, 2)).toEqual(['新基幹システム導入', '社内システム'])
    expect([...names].sort()).toEqual(['新基幹システム導入', '社内システム', '勤怠システムの更新', '無題'].sort())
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
    // 置き換え（TASK-155）：前は ['新基幹システム導入', '勤怠システムの更新']。ファイル名の案件 2 つ（社内システム・無題）が加わる。優先度 1 の新基幹が先頭のまま
    const names = toBoardVM(index, clock, s).projects.map((p) => p.name)
    expect(names[0]).toBe('新基幹システム導入')
    expect([...names].sort()).toEqual(['新基幹システム導入', '社内システム', '勤怠システムの更新', '無題'].sort())
  })
})

describe('toBoardVM：案件に属さないタスク', () => {
  const vm = toBoardVM(makeIndex(), clock, settings)

  it('unowned は 2 ファイル（パスの順）で、emptyTasks の count は 0（TASK-155 で 4 ファイル・1 から置き換え）', () => {
    // 置き換え（TASK-155。parser M97）：前は 4 ファイル（_その他・会議・案件/社内システム・無題）。
    // 案件/社内システム.md の H1 より前のタスクと 無題.md のタスクは、ファイル名の案件に入るので「案件に属さない」に出ない
    expect(vm.unowned.map((u) => u.path)).toEqual(['_その他.md', '会議/2026-11-12 仕様すり合わせ.md'])
    // 前の期待は count 1・first あり（無題.md の空のタスクが「案件に属さない」に入っていた）→ 今は、そのタスクがファイル名の案件（無題）に入るので 0・null
    expect(vm.emptyTasks.count).toBe(0)
    expect(vm.emptyTasks.first).toBeNull()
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

describe('TASK-106：案件の priority・counts・props・preview', () => {
  const index = makeIndex()
  const vm = toBoardVM(index, clock, settings)
  const main = vm.projects.find((p) => p.name === '新基幹システム導入')!
  const other = vm.projects.find((p) => p.name === '勤怠システムの更新')!

  it('AC1: 新基幹システム導入の priority は 1・counts は超過 1・待ち 1・進行中 1・未着手 3（まだ＋計画中＋後回し）・完了 1。勤怠システムの更新は priority が null', () => {
    expect(main.priority).toBe(1)
    expect(main.counts).toEqual({ overdue: 1, waiting: 1, doing: 1, todo: 3, done: 1 })
    expect(other.priority).toBeNull()
  })

  // 前の AC2（props に「次の区切り」の行が出る）は、2026-12-01 の要望（次の区切りは不要）で置き換えた。
  // 前: ゴール・期限・次の区切り・ファイル の 4 行 → 後: ゴール・期限・ファイル の 3 行（次の区切り・優先度・緊急度の行は出ない）
  // 2026-12-09 の要望（TASK-146）: ファイルの行も出さない。前: ゴール・期限・ファイル の 3 行 → 後: ゴール・期限 の 2 行
  it('AC2: props は ゴール・期限（dueChip の値）の 2 行。ファイル・次の区切り・優先度・緊急度の行がない。location は案件のファイルのまま', () => {
    expect(main.props!).toEqual([
      { name: 'ゴール', value: '3 月に新システムで受注が回っている' },
      { name: '期限', value: '2027/3/31 ・ あと 141 日' },
    ])
    expect(main.props!.some((r) => r.name === 'ファイル')).toBe(false)
    expect(main.props!.some((r) => r.name === '優先度')).toBe(false)
    expect(main.props!.some((r) => r.name === '次の区切り')).toBe(false)
    expect(main.location!.text).toBe('案件/社内システム.md')
    const other = vm.projects.find((p) => p.name === '勤怠システムの更新')!
    expect(other.props!.some((r) => r.name === 'ファイル')).toBe(false)
  })

  it('AC1・AC2（緊急度）: @緊急度 の 高・中・低 は urgency の high・mid・low。行がない・高中低以外は null。props に緊急度の行を出さない', () => {
    const make = (line: string) => {
      const idx = new VaultIndex(settings.parser)
      idx.setFile('案件/u.md', `# P\n${line}- [ ] x\n`)
      return toBoardVM(idx, clock, settings).projects.find((x) => x.name === 'P')!
    }
    expect(make('- @緊急度: 高\n').urgency).toBe('high')
    expect(make('- @緊急度: 中\n').urgency).toBe('mid')
    expect(make('- @緊急度: 低\n').urgency).toBe('low')
    expect(make('').urgency).toBeNull()
    expect(make('- @緊急度: 急ぎ\n').urgency).toBeNull()
    expect(make('- @緊急度: 高\n').props!.some((r) => r.name === '緊急度')).toBe(false)
  })

  it('AC1（通知）: toInboxVM は target を { path, line } にし、project は案件のある項目だけ持つ。unreadCount と status はそのまま。空は空の形', () => {
    const data = {
      today: [
        { id: 'a', kind: 'remind' as const, title: '確認', at: '2026-11-10T09:00', path: '案件/a.md', line: 3, status: 'unread' as const, project: '新基幹' },
        { id: 'b', kind: 'notify' as const, title: '連絡', at: '2026-11-10T08:00', path: '会議/b.md', line: 5, status: 'read' as const },
      ],
      older: [{ id: 'c', kind: 'remind' as const, title: '昨日の分', at: '2026-11-09T18:00', path: '案件/c.md', line: 1, status: 'unread' as const }],
      unreadCount: 2,
    }
    const vm = toInboxVM(data)
    expect(vm.unreadCount).toBe(2)
    expect(vm.today[0]).toEqual({ id: 'a', kind: 'remind', title: '確認', at: '2026-11-10T09:00', target: { path: '案件/a.md', line: 3 }, project: '新基幹', status: 'unread' })
    expect('project' in vm.today[1]).toBe(false)
    expect(vm.today[1].status).toBe('read')
    expect(vm.older[0].target).toEqual({ path: '案件/c.md', line: 1 })
    expect(toInboxVM({ today: [], older: [], unreadCount: 0 })).toEqual({ today: [], older: [], unreadCount: 0 })
  })

  it('AC2（通知）: inboxSignature は id:status を , で連ねる（今日・昨日以前の順）。空は ""。status が変わると文字も変わる', () => {
    const base = { today: [{ id: 'a', kind: 'remind' as const, title: 'x', at: '2026-11-10T09:00', path: 'p.md', line: 0, status: 'unread' as const }], older: [{ id: 'b', kind: 'notify' as const, title: 'y', at: '2026-11-09T09:00', path: 'q.md', line: 0, status: 'unread' as const }], unreadCount: 2 }
    expect(inboxSignature(base)).toBe('a:unread,b:unread')
    expect(inboxSignature({ today: [], older: [], unreadCount: 0 })).toBe('')
    const read = { ...base, today: [{ ...base.today[0], status: 'read' as const }], unreadCount: 1 }
    expect(inboxSignature(read)).not.toBe(inboxSignature(base))
  })

  // 置き換え（TASK-147）：前は urgencyRaw（high・mid・low → 高・中・低・null は null）。カンバンのレーンが緊急度から優先度に変わった
  it('AC3（優先度）: priorityRaw は 1・2・3・4 を "1"・"2"・"3"・"4" にし、無し（null）は null（行を消す）。isPriorityValue は null と 1 以上の整数だけ true', () => {
    expect([1, 2, 3, 4].map((n) => priorityRaw(n))).toEqual(['1', '2', '3', '4'])
    expect(priorityRaw(null)).toBeNull()
    for (const ok of [1, 2, 10, null]) expect(isPriorityValue(ok)).toBe(true)
    for (const ng of [0, -1, 1.5, NaN, Infinity, '1', undefined, {}]) expect(isPriorityValue(ng)).toBe(false)
  })

  it('AC3: preview は説明の 13 行（深さ・種類・題）の順。1 行目は超過・todo・4 日超過・行 11', () => {
    expect(main.preview!.map((l) => [l.depth, l.type, l.title])).toEqual([
      [0, 'task', '帳票レイアウト確認'],
      [1, 'meta', '期限: 2026-11-06'],
      [0, 'task', '画面一覧の作成'],
      [1, 'meta', '想定期間: 2026-11-05/2026-11-12'],
      [1, 'meta', '実施日時: 2026-11-10T10:30/12:00'],
      [1, 'item', '画面は全部で 10 枚。6 枚まで済み'],
      [1, 'text', 'わからない：送料の扱い'],
      [0, 'task', 'Bさんに見積を依頼'],
      [1, 'meta', '関係者: Bさん'],
      [1, 'meta', '実施日時: 2026-11-12T10:00'],
      [1, 'item', '2026-11-05 15:00 依頼した：11/10 までにお願い'],
      [1, 'item', '2026-11-10 09:30 催促した：'],
      [1, 'item', '2026-11-10 09:40 返事：11/12 までに出す'],
    ])
    const first = main.preview![0]
    expect(first.state).toBe('todo')
    expect(first.overdue).toBe(true)
    expect(first.chips).toEqual(['4 日超過'])
    expect(first.target).toEqual({ path: '案件/社内システム.md', line: 11 })
    expect(main.preview![2].state).toBe('doing')
    expect(main.preview![7].state).toBe('waiting')
  })

  it('AC4: 親（作業中）の子（待ち）は preview に 1 回だけ子孫として出る。counts は待ち 1・進行中 1', () => {
    const idx = new VaultIndex(settings.parser)
    idx.setFile('案件/p.md', '# P\n- [>] 親\n  - [!] 子\n# Q\n')
    const p = toBoardVM(idx, clock, settings).projects.find((x) => x.name === 'P')!
    expect(p.preview!.map((l) => [l.depth, l.type, l.title])).toEqual([
      [0, 'task', '親'],
      [1, 'task', '子'],
    ])
    expect(p.counts).toEqual({ overdue: 0, waiting: 1, doing: 1, todo: 0, done: 0 })
  })

  it('AC4: 過ぎた @期限 のメタ行は tone overdue・値は 11/8 ・ 2 日超過。中止のタスクはどの数にも入らない', () => {
    const idx = new VaultIndex(settings.parser)
    idx.setFile('案件/q.md', '# P\n- @期限: 2026-11-08\n- [-] 中止\n- [ ] 期限切れ\n  - @期限: 2026-11-01\n')
    const p = toBoardVM(idx, clock, settings).projects.find((x) => x.name === 'P')!
    expect(p.props![0]).toEqual({ name: '期限', value: '11/8 ・ 2 日超過', tone: 'overdue' })
    expect(p.counts).toEqual({ overdue: 1, waiting: 0, doing: 0, todo: 1, done: 0 })
  })

  it('AC5: タスクもメタ行もない案件は counts が全部 0・preview が []・props が [] （TASK-146 で ファイル の 1 行から置き換え）', () => {
    const idx = new VaultIndex(settings.parser)
    idx.setFile('案件/empty.md', '# P\n')
    const p = toBoardVM(idx, clock, settings).projects.find((x) => x.name === 'P')!
    expect(p.counts).toEqual({ overdue: 0, waiting: 0, doing: 0, todo: 0, done: 0 })
    expect(p.preview).toEqual([])
    expect(p.props!).toEqual([])
  })

  it('AC6: 今の項目（chips・location・goal・nextMilestone・tasks・moreCount・status・copyText・sortable）は残る', () => {
    expect(main).toHaveProperty('chips')
    expect(main).toHaveProperty('location')
    expect(main).toHaveProperty('goal')
    expect(main).toHaveProperty('nextMilestone')
    expect(main).toHaveProperty('tasks')
    expect(main).toHaveProperty('moreCount')
    expect(main).toHaveProperty('status')
    expect(main).toHaveProperty('copyText')
    expect(main.sortable).toBe(true)
  })

  it('projectTaskRefs は同じ案件の見出しのタスクだけ（閉じた範囲も含む）', () => {
    const p = index.projectsByName('新基幹システム導入')[0]
    expect(projectTaskRefs(index, p).length).toBe(6)
    expect(projectTaskRefs(index, p).every((t) => t.project?.heading === p.heading)).toBe(true)
  })
})

describe('ピックアップの VM（toPickupVM。TASK-136）', () => {
  const build = (files: Record<string, string>) => {
    const index = new VaultIndex(settings.parser)
    for (const [p, t] of Object.entries(files)) index.setFile(p, t)
    return index
  }

  it('AC1：@pickup のない索引は { items: [] }', () => {
    expect(toPickupVM(build({ '案件/a.md': '# 案件A\n- [ ] 見積\n' }))).toEqual({ items: [] })
  })

  it('AC1：order 順に task・section を返す（line は 0 始まり・id は taskKey）', () => {
    const vm = toPickupVM(build({ '案件/a.md': '# 案件A\n## 要件\n- @pickup: 2\n- [ ] 見積\n  - @pickup: 1\n' }))
    expect(vm.items).toEqual([
      { id: '案件/a.md#3', kind: 'task', title: '見積', target: { path: '案件/a.md', line: 3 } },
      { id: '案件/a.md#1', kind: 'section', title: '要件', target: { path: '案件/a.md', line: 1 } },
    ])
  })

  it('AC2：見出し 1 の案件は kind: project・title は案件名', () => {
    const vm = toPickupVM(build({ '案件/a.md': '# 案件A\n- @pickup: 3\n' }))
    expect(vm.items).toEqual([{ id: '案件/a.md#0', kind: 'project', title: '案件A', target: { path: '案件/a.md', line: 0 } }])
  })

  it('AC2：2 つのファイルは order の小さい順（b → a）', () => {
    const vm = toPickupVM(build({
      '案件/a.md': '# 案件A\n## 要件\n- @pickup: 2\n',
      '案件/b.md': '# 案件B\n## 設計\n- @pickup: 1\n',
    }))
    expect(vm.items.map((i) => i.id)).toEqual(['案件/b.md#1', '案件/a.md#1'])
  })

  it('AC2：無効値（abc・空・0）は入らない', () => {
    const vm = toPickupVM(build({ '案件/a.md': '# 案件A\n## 一\n- @pickup: abc\n## 二\n- @pickup:\n## 三\n- @pickup: 0\n' }))
    expect(vm.items).toEqual([])
  })

  it('AC2：題が空のタスクは（題なし）', () => {
    const vm = toPickupVM(build({ '案件/a.md': '# 案件A\n- [ ] \n  - @pickup: 1\n' }))
    expect(vm.items.map((i) => i.title)).toEqual(['（題なし）'])
  })
})

describe('ファイル名の案件（H1 のないファイル。TASK-155）', () => {
  const build = (files: Record<string, string>) => {
    const index = new VaultIndex(settings.parser)
    for (const [p, t] of Object.entries(files)) index.setFile(p, t)
    return index
  }

  it('AC2：H1 のない 案件/新基幹.md は案件の VM が 1 つ（name・id・target・タスク・プロパティの表）', () => {
    const index = build({ '案件/新基幹.md': '- @ゴール: 年内\n- @期限: 2026-12-31\n- [ ] 画面を決める\n## 設計\n- [ ] 構成\n' })
    const vm = toBoardVM(index, clock, settings)
    expect(vm.projects).toHaveLength(1)
    const p = vm.projects[0]
    expect(p.name).toBe('新基幹')
    expect(p.id).toBe(taskKey('案件/新基幹.md', 0))
    expect(p.target).toMatchObject({ path: '案件/新基幹.md', line: 0 })
    expect(projectTaskRefs(index, index.projects()[0]).map((t) => t.item.title)).toEqual(['画面を決める', '構成'])
    const props = projectProps(index, index.projects()[0], clock)
    expect(props.length).toBeGreaterThanOrEqual(2)
    expect(JSON.stringify(props)).toContain('年内')
    expect(props.map((x) => x.name)).toContain('期限')
  })

  it('AC2：途中に H1 がある 案件/社内.md は案件の VM が 2 つ（社内・別件）で、タスクが正しく分かれる', () => {
    const index = build({ '案件/社内.md': '- @ゴール: 全体\n- [ ] 月次\n# 別件\n- @ゴール: 別\n- [ ] 作業\n' })
    const vm = toBoardVM(index, clock, settings)
    expect(vm.projects.map((p) => p.name).sort()).toEqual(['別件', '社内'])
    const byName = Object.fromEntries(index.projects().map((p) => [p.name, p]))
    expect(projectTaskRefs(index, byName['社内']).map((t) => t.item.title)).toEqual(['月次'])
    expect(projectTaskRefs(index, byName['別件']).map((t) => t.item.title)).toEqual(['作業'])
  })
})
