import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { DEFAULT_VIEWS, parseQueryBlock, VaultIndex, type Clock, type QueryConditions } from 'mywork-md-parser'
import { conditionsFromVM, conditionsToVM, toMyViewVM, toTaskQueryVM } from '../../src/bridge/dashboard'
import { isBuiltinView, removeView, reorderViews, saveView, taskQueryBlock, viewsOf, VIEW_LIMIT } from '../../src/features/myview'
import { mergeSettings, type MyworkSettings, type SavedViewData } from '../../src/settings/settings'

const settings = mergeSettings(undefined).settings
// fixture：今日 11/10・いま 15:10（markdownParser の fixture と同じ）
const clock: Clock = { today: '2026-11-10', now: '2026-11-10T15:10' }

const vault = resolve(__dirname, '../obs-e2e/vault')
const FILES = ['案件/社内システム.md', '_その他.md', '会議/2026-11-12 仕様すり合わせ.md', '無題.md']
function fixtureIndex(): VaultIndex {
  const index = new VaultIndex(settings.parser)
  for (const f of FILES) index.setFile(f, readFileSync(resolve(vault, f), 'utf8'))
  return index
}
const withViews = (views: SavedViewData[], currentView = ''): MyworkSettings => ({
  ...settings,
  dashboard: { ...settings.dashboard, views, currentView },
})
const titlesOf = (vm: ReturnType<typeof toMyViewVM>) => vm.groups.map((g) => ({ project: g.project?.title ?? null, tasks: g.tasks.map((t) => t.title) }))

describe('toMyViewVM：fixture（今日 11/10）の「期限が近い」', () => {
  const vm = toMyViewVM(fixtureIndex(), clock, withViews([], '期限が近い'))

  it('groups は 新基幹システム導入（帳票レイアウト確認）・勤怠システムの更新（端末の見積を取る）・案件の外（健康診断の予約）の順', () => {
    expect(titlesOf(vm)).toEqual([
      { project: '新基幹システム導入', tasks: ['帳票レイアウト確認'] },
      { project: '勤怠システムの更新', tasks: ['端末の見積を取る'] },
      { project: null, tasks: ['健康診断の予約'] },
    ])
  })

  it('views に 4 つの最初からあるビューが builtin で入り、current は期限が近い', () => {
    expect(vm.views).toEqual(DEFAULT_VIEWS.map((v) => ({ name: v.name, builtin: true })))
    expect(vm.views).toHaveLength(4)
    expect(vm.current).toBe('期限が近い')
    expect(vm.quickMode).toBe(false)
  })

  it('案件の行は案件の見出しの行へ飛ぶ。タスクの所属の行に案件の行は入らない', () => {
    const g = vm.groups[0]
    expect(g.project?.type).toBe('project')
    expect(g.project?.target).toEqual({ path: '案件/社内システム.md', line: 3 })
    expect(g.tasks[0].context.map((c) => c.type)).not.toContain('project')
    expect(g.tasks[0].context.map((c) => c.type)).not.toContain('file')
  })

  it('conditions は 期限：超過 または 7日以内', () => {
    expect(vm.conditions).toEqual([
      { key: 'due', label: '期限', values: [{ value: 'overdue', label: '超過' }, { value: 'within7', label: '7日以内' }] },
    ])
  })
})

describe('toMyViewVM：ほかのビュー・作業中の条件', () => {
  const index = fixtureIndex()

  it('小タスクは quickMode で、並びは 今日やる → 期限が近い → 日付なし', () => {
    const vm = toMyViewVM(index, clock, withViews([], '小タスク'))
    expect(vm.quickMode).toBe(true)
    expect(vm.groups.flatMap((g) => g.tasks.map((t) => t.title))).toEqual(['Aさんにお礼を言う'])
  })

  it('working の条件があれば、保存したビューの条件の代わりにそれで絞る', () => {
    const vm = toMyViewVM(index, clock, withViews([], '期限が近い'), { states: ['doing'] })
    expect(titlesOf(vm)).toEqual([{ project: '新基幹システム導入', tasks: ['画面一覧の作成'] }])
    expect(vm.conditions).toEqual([{ key: 'state', label: '状態', values: [{ value: 'doing', label: '作業中' }] }])
    // 保存したビューの名前は変わらない
    expect(vm.current).toBe('期限が近い')
  })

  it('自分で保存したビューは builtin でなく、その条件で出る。currentView が見つからなければ最初のビュー', () => {
    const mine: SavedViewData = { name: '勤怠の作業', conditions: { projects: ['勤怠システムの更新'] }, builtin: false }
    const vm = toMyViewVM(index, clock, withViews([mine], '勤怠の作業'))
    expect(vm.views.map((v) => [v.name, v.builtin])).toEqual([
      ['勤怠の作業', false],
      ['期限が近い', true],
      ['相手待ち', true],
      ['わからない', true],
      ['小タスク', true],
    ])
    expect(titlesOf(vm)).toEqual([{ project: '勤怠システムの更新', tasks: ['端末の見積を取る'] }])
    expect(toMyViewVM(index, clock, withViews([mine], 'ない名前')).current).toBe('勤怠の作業')
  })

  it('値の候補：状態・種類・期限・案件（閉じていないもの）・タグ・関係者・わからない', () => {
    const c = toMyViewVM(index, clock, settings).candidates
    expect(c.state.map((v) => v.value)).toContain('doing')
    expect(c.kind.map((v) => v.value)).toContain('request')
    expect(c.due.map((v) => v.label)).toEqual(['超過', '今日', '今週', '7日以内'])
    // 置き換え（TASK-155。parser M97）：前は ['新基幹システム導入', '勤怠システムの更新', '個人の用事'] のうち、あるものだけ。ファイル名の案件（社内システム・無題）が加わるので、先頭の 3 つと、元の 3 つが含まれることを見る
    const projectNames = c.project.map((v) => v.value)
    expect(projectNames.slice(0, 3)).toEqual(['社内システム', '新基幹システム導入', '勤怠システムの更新'])
    expect(projectNames).toEqual(expect.arrayContaining(['新基幹システム導入', '勤怠システムの更新']))
    expect(c.project.map((v) => v.value)).not.toContain('古い案件')
    expect(c.person.map((v) => v.value)).toContain('Bさん')
    expect(c.unknown).toEqual([{ value: 'あり', label: 'あり' }])
    expect(c.text).toEqual([])
  })
})

describe('conditionsToVM と conditionsFromVM：往復して同じ条件になる', () => {
  const samples: QueryConditions[] = [
    {},
    { states: ['doing', 'waiting'], kinds: ['request'] },
    { due: ['overdue', 'today', 'thisWeek', 'within7', { from: '2026-11-01', to: '2026-11-30' }] },
    { projects: ['新基幹システム導入'], tags: ['要確認'], people: ['Bさん'], text: '見積', hasUnknown: true },
    ...DEFAULT_VIEWS.map((v) => v.conditions),
  ]
  for (const c of samples) {
    it(JSON.stringify(c), () => {
      expect(conditionsFromVM(conditionsToVM(c))).toEqual(c)
    })
  }

  it('値のない項目はチップに出ない。値が空になったチップは条件に残らない', () => {
    expect(conditionsToVM({ states: [], text: '' })).toEqual([])
    expect(conditionsFromVM([{ key: 'state', label: '状態', values: [] }])).toEqual({})
  })

  it('同じ項目の値は「または」。読めない値は無視する', () => {
    expect(
      conditionsFromVM([
        { key: 'state', label: '状態', values: [{ value: 'doing', label: '' }, { value: 'ない状態', label: '' }] },
        { key: 'due', label: '期限', values: [{ value: 'どこか', label: '' }] },
      ]),
    ).toEqual({ states: ['doing'] })
  })
})

describe('toTaskQueryVM と taskQueryBlock：task-query の囲み', () => {
  const index = fixtureIndex()

  it('囲みの中の文字から、案件ごとの一覧の行（所属の行＋字下げ）を作る', () => {
    const vm = toTaskQueryVM('状態: 作業中\n', index, clock, settings)
    expect(vm.errors).toEqual([])
    expect(vm.count).toBe(1)
    expect(vm.groups).toHaveLength(1)
    expect(vm.groups[0].project?.title).toBe('新基幹システム導入')
    const lines = vm.groups[0].lines.map((l) => (l.type === 'context' ? [l.depth, l.row.title] : l.type === 'task' ? [l.depth, l.task.title] : [l.depth, 'more']))
    // 所属の行（見出し・親のタスク）が 1 段ずつ深く、タスクは最後
    expect(lines[lines.length - 1]).toEqual([lines.length, '画面一覧の作成'])
    expect(lines.map(([d]) => d)).toEqual(lines.map((_, i) => i + 1))
  })

  it('読めない行は errors に、行の文字つきで入る。読める行だけで絞る', () => {
    const vm = toTaskQueryVM('状態: 作業中\nほげ\n', index, clock, settings)
    expect(vm.errors.map((e) => [e.line, e.text])).toEqual([[1, 'ほげ']])
    expect(vm.count).toBe(1)
  })

  it('当てはまるタスクがなければ count 0・groups 空', () => {
    const vm = toTaskQueryVM('文字: 絶対にない題', index, clock, settings)
    expect(vm.count).toBe(0)
    expect(vm.groups).toEqual([])
  })

  it('taskQueryBlock：formatQueryBlock の文字を task-query の囲みに入れる。往復して同じ条件になる', () => {
    const c: QueryConditions = { states: ['doing'], due: ['within7'] }
    const block = taskQueryBlock(c)
    expect(block).toBe('```task-query\n状態: 作業中\n期限: 7日以内\n```')
    expect(parseQueryBlock(block.split('\n').slice(1, -1).join('\n')).conditions).toEqual(c)
    expect(taskQueryBlock({})).toBe('```task-query\n```')
  })
})

describe('保存したビューの一覧（saveView・removeView・reorderViews・viewsOf）', () => {
  const names = (v: SavedViewData[]) => v.map((x) => x.name)

  it('保存：一覧の最後に足す。最初の 4 つも一緒に一覧になる', () => {
    const r = saveView([], '  勤怠  ', { projects: ['勤怠システムの更新'] })
    expect(r.result).toBe('saved')
    expect(names(r.views)).toEqual(['期限が近い', '相手待ち', 'わからない', '小タスク', '勤怠'])
    expect(r.views[4]).toEqual({ name: '勤怠', conditions: { projects: ['勤怠システムの更新'] }, builtin: false })
  })

  it('名前が空・最初からあるビューの名前は保存しない', () => {
    expect(saveView([], '   ', {}).result).toBe('empty')
    expect(saveView([], '相手待ち', {}).result).toBe('builtin')
    expect(isBuiltinView('相手待ち')).toBe(true)
    expect(isBuiltinView('勤怠')).toBe(false)
  })

  it('同じ名前は、上書きでないなら exists（変えない）、上書きなら同じ場所を置き換える', () => {
    const first = saveView([], '勤怠', { text: 'a' }).views
    const again = saveView(first, '勤怠', { text: 'b' })
    expect(again.result).toBe('exists')
    expect(again.views.find((v) => v.name === '勤怠')?.conditions).toEqual({ text: 'a' })
    const over = saveView(first, '勤怠', { text: 'b' }, true)
    expect(over.result).toBe('saved')
    expect(over.views.find((v) => v.name === '勤怠')?.conditions).toEqual({ text: 'b' })
    expect(names(over.views)).toEqual(names(first))
  })

  it('ビューが 8 つあるときは 9 つ目を足さない（上書きはできる）', () => {
    let views: SavedViewData[] = []
    for (let i = 1; i <= VIEW_LIMIT - 4; i++) views = saveView(views, `v${i}`, {}).views
    expect(views).toHaveLength(VIEW_LIMIT)
    expect(saveView(views, '9 つ目', {}).result).toBe('full')
    expect(saveView(views, 'v1', { text: 'x' }, true).result).toBe('saved')
  })

  it('消す：自分のビューだけ。最初からあるビュー・ない名前は何も変わらない', () => {
    const views = saveView([], '勤怠', {}).views
    expect(names(removeView(views, '勤怠'))).toEqual(['期限が近い', '相手待ち', 'わからない', '小タスク'])
    expect(names(removeView(views, '相手待ち'))).toEqual(names(views))
    expect(names(removeView(views, 'ない'))).toEqual(names(views))
  })

  it('並べ替え：名前の並びのとおりに。最初からあるビューも動かせる。書かれなかったものは最後', () => {
    const views = saveView([], '勤怠', {}).views
    expect(names(reorderViews(views, ['勤怠', '小タスク', '期限が近い', '相手待ち', 'わからない']))).toEqual(['勤怠', '小タスク', '期限が近い', '相手待ち', 'わからない'])
    expect(names(reorderViews(views, ['勤怠', 'ない名前']))).toEqual(['勤怠', '期限が近い', '相手待ち', 'わからない', '小タスク'])
  })

  it('viewsOf：保存した一覧に最初からあるビューの偽物（builtin でない・条件が違う）があっても、組み込みの条件にそろえる。名前の重なりは 1 つ', () => {
    const fake: SavedViewData = { name: '相手待ち', conditions: { text: 'にせ' }, builtin: false }
    const out = viewsOf([fake, fake])
    expect(out.filter((v) => v.name === '相手待ち')).toHaveLength(1)
    expect(out.find((v) => v.name === '相手待ち')).toEqual({ name: '相手待ち', conditions: DEFAULT_VIEWS[1].conditions, builtin: true })
  })
})
