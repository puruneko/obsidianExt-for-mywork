// パーサーの結果 → ダッシュボード（svelte-dashboard-lib）の VM（doc-20 の 1.4・doc-21 の 3.4）。Obsidian に触れない。
// 数・文字は、パーサーの関数の結果をそのまま VM に入れる。
import { KIND_IDS, KINDS, STATE_IDS, STATES, type KindId, type StateId } from 'mywork-design-tokens'
import {
  boardHint,
  boardRow,
  contextRows,
  diffDays,
  dueChip,
  firstDate,
  isOverdue,
  listPickups,
  parseQueryBlock,
  projectHead,
  scheduleChip,
  projectStatus,
  runQuery,
  sortBoardRows,
  statusCopyText,
  todayEntries,
  unownedTasks,
  weeklyMaterials,
  type BoardRow,
  type Clock,
  type DueCond,
  type ItemNode,
  type MdDocument,
  type ProjectNode,
  type QueryConditions,
  type TaskRef,
  type TimeValue,
  type UnownedGroup,
  type VaultIndex,
} from 'mywork-md-parser'
import { buildTree, type TreeLine } from 'svelte-dashboard-lib'
import type { InboxItemVM, InboxVM, PickupItemVM, PickupVM } from 'svelte-dashboard-lib'
import type { InboxData, InboxEntry } from '../features/inbox'
import type {
  BoardVM,
  ConditionKey,
  ConditionVM,
  ContextRowVM,
  JumpTarget,
  MyViewVM,
  NowVM,
  PreviewLineVM,
  ProjectCounts,
  ProjectPropVM,
  ProjectVM,
  TaskVM,
  UnownedFileVM,
  WeeklyVM,
} from 'svelte-dashboard-lib'
import type { MyworkSettings } from '../settings/settings'
import { dueReminders } from '../features/reminders'
import { sortOfView, viewsOf } from '../features/myview'

/** タスク・案件の id（`<パス>#<行>`。行は 0 始まり。doc-21 の 3.4） */
export function taskKey(path: string, line: number): string {
  return `${path}#${line}`
}

/** `<パス>#<行>` の id を、パスと行に分ける（パスに # があっても、最後の # から後ろを行とする） */
export function parseTaskKey(id: string): { path: string; line: number } | null {
  const i = id.lastIndexOf('#')
  if (i <= 0) return null
  const line = Number(id.slice(i + 1))
  return Number.isInteger(line) && line >= 0 ? { path: id.slice(0, i), line } : null
}

/** 'YYYY-MM-DD' → 'M/D'（月・日の頭の 0 を付けない。年は出さない） */
const monthDayOf = (ymd: string): string => `${Number(ymd.slice(5, 7))}/${Number(ymd.slice(8, 10))}`

/**
 * 次の区切りの文字（ダッシュボードの案件の行の右端）。date は区切りの期限（YYYY-MM-DD）。
 * 2 日以上あと → `次の区切り 11/20 ・ あと 4 日`／あした → `・ あした`／今日 → `・ 今日`／過ぎた → `・ 3 日超過`
 */
export function nextMilestoneText(date: string, today: string): string {
  const days = diffDays(date, today)
  const when = days >= 2 ? `あと ${days} 日` : days === 1 ? 'あした' : days === 0 ? '今日' : `${-days} 日超過`
  return `次の区切り ${monthDayOf(date)} ・ ${when}`
}

/** 案件ファイルのフォルダ（パスの、最後の '/' より前）。Vault の直下は '' */
export function folderOf(path: string): string {
  const i = path.lastIndexOf('/')
  return i < 0 ? '' : path.slice(0, i)
}

/**
 * フォルダの名前の順（文字コードの順。'' が最初）に並べる。同じフォルダの中は、元の並びのまま（安定）。
 * 「フォルダごとにまとめる」のとき、案件の並び（sortMode の順）をこの順に直して部品へ渡す。
 */
export function orderByFolder<T extends { folder?: string }>(projects: readonly T[]): T[] {
  return projects
    .map((p, i) => ({ p, i }))
    .sort((a, b) => {
      const fa = a.p.folder ?? ''
      const fb = b.p.folder ?? ''
      return fa < fb ? -1 : fa > fb ? 1 : a.i - b.i
    })
    .map((x) => x.p)
}

/**
 * 「フォルダごとにまとめる」ときに部品へ渡す案件ボード。まとめるなら案件をフォルダ順にする。
 * sortable は触らない（並びが優先度のときの true が、まとめの中の並べ替えに使われる。TASK-72）。
 */
export function shownBoardOf(narrowed: BoardVM, groupByFolder: boolean): BoardVM {
  return groupByFolder ? { ...narrowed, projects: orderByFolder(narrowed.projects) } : narrowed
}

/**
 * フォルダでまとめているときに、部品から来た並び（receivedIds＝フォルダ順の全体で、あるフォルダの中だけ入れ替えたもの）を、
 * 優先度の並び（baseIds）に入れ直す。各フォルダの案件が baseIds で占めていた席に、receivedIds の中のそのフォルダの案件を
 * 来た順で入れる。ほかのフォルダの相対的な順は変わらない。
 * receivedIds が baseIds と同じ集合でない（長さが違う・知らない id がある）ときは、receivedIds をそのまま返す。元の配列は変えない。
 */
export function mergeFolderOrder(baseIds: readonly string[], receivedIds: readonly string[], folderOf: (id: string) => string): string[] {
  const baseSet = new Set(baseIds)
  const sameSet = baseIds.length === receivedIds.length && baseSet.size === baseIds.length && receivedIds.every((id) => baseSet.has(id))
  if (!sameSet) return [...receivedIds]
  // フォルダごとの、来た順の案件
  const queues = new Map<string, string[]>()
  for (const id of receivedIds) {
    const f = folderOf(id)
    queues.set(f, [...(queues.get(f) ?? []), id])
  }
  const cursor = new Map<string, number>()
  return baseIds.map((id) => {
    const f = folderOf(id)
    const n = cursor.get(f) ?? 0
    cursor.set(f, n + 1)
    return queues.get(f)![n]
  })
}

/** 案件の id（案件の見出し 1 の行） */
export function projectKey(p: ProjectNode): string {
  return taskKey(p.path, p.line)
}

const target = (path: string, line: number): JumpTarget => ({ path, line })

/** 所属の行（案件・ファイルの行は除く。案件ボードでは案件の行が別にあるため） */
function contextOf(ref: TaskRef, settings: MyworkSettings): ContextRowVM[] {
  return contextRows(ref, settings.parser)
    .filter((r) => r.type !== 'project' && r.type !== 'file')
    .map((r) => ({
      key: `${r.type}:${taskKey(r.path, r.line)}`,
      type: r.type,
      title: r.title,
      target: target(r.path, r.line),
    }))
}

/** 子の行（メモ・わからない）の文字。字下げは除く。なければ null */
function contentMdOf(ref: TaskRef): string | null {
  const lines = [...ref.item.noteLines, ...ref.item.unknowns.map((u) => u.line)]
  if (lines.length === 0) return null
  return [...new Set(lines)]
    .sort((a, b) => a - b)
    .map((n) => ref.doc.lines[n].text.trimStart())
    .join('\n')
}

/** 期限が過ぎていれば due、依頼なら req、リマインドなら remind、ほかは normal（上から最初に当たるもの） */
function hintToneOf(ref: TaskRef, clock: Clock): TaskVM['hintTone'] {
  const due = ref.item.props.due?.value as TimeValue | null | undefined
  if (due && typeof due === 'object' && 'type' in due && isOverdue(due, clock)) return 'due'
  if (ref.item.kind === 'request') return 'req'
  if (ref.item.kind === 'remind') return 'remind'
  return 'normal'
}

/** 1 つのタスクの VM */
export function toTaskVM(ref: TaskRef, clock: Clock, settings: MyworkSettings): TaskVM {
  const item = ref.item
  const people = item.props.people?.value
  const person = item.kind === 'request' && Array.isArray(people) && people.length > 0 ? people[0] : undefined
  return {
    id: taskKey(ref.path, item.line),
    title: item.title,
    state: item.state ?? 'todo',
    shape: KINDS[item.kind],
    hint: boardHint(item, clock),
    hintTone: hintToneOf(ref, clock),
    ...(person !== undefined ? { person } : {}),
    target: target(ref.path, item.line),
    contentMd: contentMdOf(ref),
    sourcePath: ref.path,
    context: contextOf(ref, settings),
  }
}

/** 期限が過ぎた未完了のタスク（done・cancelled は除く。hintToneOf の期限の判定と同じ）。TASK-106 */
function isOverdueItem(item: ItemNode, clock: Clock): boolean {
  if (item.state === 'done' || item.state === 'cancelled') return false
  const due = item.props.due?.value as TimeValue | null | undefined
  return !!due && typeof due === 'object' && 'type' in due && isOverdue(due, clock)
}

/** 値が日時の値か（TimeValue の型で絞る） */
function isTimeValue(v: unknown): v is TimeValue {
  return !!v && typeof v === 'object' && 'type' in v
}

/** 案件の中のタスク（閉じた範囲のタスクも含む。空のタスクは除く）。TASK-106 */
export function projectTaskRefs(index: VaultIndex, p: ProjectNode): TaskRef[] {
  return index.tasks({ includeClosed: true }).filter(
    (t) => t.project !== null && t.project.path === p.path && t.project.heading === p.heading && !t.item.empty,
  )
}

/** 案件の 5 つの数（超過・待ち・進行中・未着手・完了）。超過は別の数とも重なる。中止は数えない（質問-414） */
export function projectCounts(refs: TaskRef[], clock: Clock): ProjectCounts {
  const countOf = (pred: (s: StateId | null) => boolean): number => refs.filter((t) => pred(t.item.state)).length
  return {
    overdue: refs.filter((t) => isOverdueItem(t.item, clock)).length,
    waiting: countOf((s) => s === 'waiting'),
    doing: countOf((s) => s === 'doing'),
    todo: countOf((s) => s === 'todo' || s === 'planning' || s === 'later'),
    done: countOf((s) => s === 'done'),
  }
}

/**
 * 案件のプロパティの表。見出し 1 のメタ行を md の順に出し（優先度・緊急度は除く。どちらも専用の列がある）。「ファイル」の行は出さない（2026-12-09 の要望。置き場所は location で渡す）。
 * 「次の区切り」は出さない（2026-12-01 の要望）。期限は dueChip（過ぎたら tone: 'overdue'）、想定期間・実施日時は scheduleChip、ほかは md の値そのまま（raw）。
 */
export function projectProps(index: VaultIndex, p: ProjectNode, clock: Clock): ProjectPropVM[] {
  // 案件のメタ行：見出し 1 の直下、ファイル名の案件（H1 のないファイル）は先頭のメタ行（projectHead が両方を引く）
  const doc = index.doc(p.path)
  const metas = (doc ? projectHead(doc, p)?.metas : undefined) ?? []
  const out: ProjectPropVM[] = []
  for (const m of metas) {
    if (m.prop === 'priority' || m.prop === 'urgency') continue
    const v = m.value
    if (m.prop === 'due' && isTimeValue(v)) {
      const chip = dueChip(v, clock)
      out.push({ name: m.name, value: chip.text.replace(/^期限 /, ''), ...(chip.overdue ? { tone: 'overdue' as const } : {}) })
    } else if ((m.prop === 'plan' || m.prop === 'schedule') && isTimeValue(v)) {
      out.push({ name: m.name, value: scheduleChip(v, clock) })
    } else {
      out.push({ name: m.name, value: m.raw })
    }
  }
  return out
}

/** カンバンの優先度のレーン（1・2・3・4・無し）を md の `@優先度` の文字にする。無し（null）は行を消す（setProperty に null を渡す）。値が正しいかは isPriorityValue で先に確かめる */
export function priorityRaw(priority: number | null): string | null {
  return priority === null ? null : String(priority)
}

/** priorityRaw に渡してよい値か（null か 1 以上の整数） */
export function isPriorityValue(priority: unknown): priority is number | null {
  return priority === null || (typeof priority === 'number' && Number.isInteger(priority) && priority >= 1)
}

/** 通知の一覧（features/inbox の InboxData）を、ダッシュボードの VM にする（項目の値はそのまま。project は案件のある項目だけ） */
export function toInboxVM(data: InboxData): InboxVM {
  const item = (e: InboxEntry): InboxItemVM => ({
    id: e.id,
    kind: e.kind,
    title: e.title,
    at: e.at,
    target: { path: e.path, line: e.line },
    ...(e.project ? { project: e.project } : {}),
    status: e.status,
  })
  return { today: data.today.map(item), older: data.older.map(item), unreadCount: data.unreadCount }
}

/** 通知の一覧の「印」（今日・昨日以前の id と状態を , で連ねる）。1 分ごとに、これが変わったときだけ描き直す */
export function inboxSignature(data: InboxData): string {
  return [...data.today, ...data.older].map((e) => `${e.id}:${e.status}`).join(',')
}

/** ピックアップの一覧（索引の `@pickup`。order の小さい順）を、ダッシュボードの VM にする。id は `<パス>#<行>`（taskKey）。0 件は `{ items: [] }`。題が空なら `（題なし）`（TASK-136） */
export function toPickupVM(index: VaultIndex): PickupVM {
  return {
    items: listPickups(index).map(
      (e): PickupItemVM => ({
        id: taskKey(e.path, e.line),
        kind: e.kind,
        title: e.title.trim() === '' ? '（題なし）' : e.title,
        target: { path: e.path, line: e.line },
      }),
    ),
  }
}

/** 行の文字（前後の空白と頭の `- ` を除く。表示の整形だけ） */
function bodyTextOf(doc: MdDocument, line: number): string {
  return doc.lines[line].text.trim().replace(/^- /, '')
}

/** プレビューの 1 行（タスク・メタ行・項目・わからない）。TASK-106 */
function previewLineOf(p: ProjectNode, doc: MdDocument, item: ItemNode, depth: number, parent: ItemNode | null, clock: Clock): PreviewLineVM {
  const target: JumpTarget = { path: p.path, line: item.line }
  if (item.role === 'task') {
    const hint = boardHint(item, clock)
    const over = isOverdueItem(item, clock)
    return {
      depth,
      type: 'task',
      state: item.state ?? 'todo',
      shape: KINDS[item.kind],
      title: item.title,
      chips: hint ? [hint] : [],
      ...(over ? { overdue: true } : {}),
      target,
    }
  }
  if (item.role === 'meta') {
    const m = parent?.metas.find((x) => x.line === item.line)
    return { depth, type: 'meta', title: m ? `${m.name}: ${m.raw}` : bodyTextOf(doc, item.line), target }
  }
  if (item.role === 'item') return { depth, type: 'item', title: item.title, target }
  return { depth, type: 'text', title: bodyTextOf(doc, item.line), target }
}

/**
 * 案件のプレビュー。根は、閉じていないタスクのうち、超過・待ち・進行中のもの（md の順）。
 * 根ごとに、根と配下（item.children をたどる。状態を問わず）を md の順に出す。1 度出した項目は 2 度出さない。
 */
export function projectPreview(index: VaultIndex, p: ProjectNode, refs: TaskRef[], clock: Clock): PreviewLineVM[] {
  const roots = refs.filter((t) => {
    const s = t.item.state
    if (s === 'done' || s === 'cancelled') return false
    return isOverdueItem(t.item, clock) || s === 'waiting' || s === 'doing'
  })
  const out: PreviewLineVM[] = []
  const seen = new Set<number>()
  const walk = (doc: MdDocument, item: ItemNode, depth: number, parent: ItemNode | null): void => {
    if (seen.has(item.id)) return
    seen.add(item.id)
    out.push(previewLineOf(p, doc, item, depth, parent, clock))
    for (const c of item.children) walk(doc, doc.items[c], depth + 1, item)
  }
  for (const root of roots) walk(root.doc, root.item, 0, null)
  return out
}

/** 案件 1 つの VM（boardRow・projectStatus の値をそのまま入れる。TASK-106 で priority・counts・props・preview を足す） */
function toProjectVM(index: VaultIndex, row: BoardRow, clock: Clock, settings: MyworkSettings): ProjectVM {
  const p = row.project
  const status = projectStatus(index, p, clock)
  const m = row.nextMilestone
  const refs = projectTaskRefs(index, p)
  return {
    id: projectKey(p),
    name: p.name,
    priority: p.priority,
    urgency: p.urgency,
    counts: projectCounts(refs, clock),
    props: projectProps(index, p, clock),
    preview: projectPreview(index, p, refs, clock),
    target: target(p.path, p.line),
    // 置き場所（Vault からのパス。押すとそのファイルを開く）とフォルダ（Vault の直下は ''）
    location: { text: p.path, target: target(p.path, 0) },
    folder: folderOf(p.path),
    chips: row.chips,
    nextMilestone: m
      ? { text: nextMilestoneText(firstDate(m.due), clock.today), title: m.title, overdue: m.overdue, target: target(p.path, m.line) }
      : null,
    goal: row.goal,
    tasks: row.activeTasks.map((a) => toTaskVM(a.ref, clock, settings)),
    moreCount: row.moreCount,
    status: {
      now: status.now,
      progress: status.progress,
      unknowns: status.unknownItems.map((u) => ({ text: u.text, target: target(u.path, u.line) })),
      waiting: status.waiting,
    },
    copyText: statusCopyText(p.name, status),
    // 取っ手で動かせるのは、並びが優先度のときだけ（それはビューの側が見る）。閉じた案件はボードに出さない
    sortable: true,
  }
}

/** 案件に属さないタスクの、ファイル 1 つぶんの VM（案件タブと週次タブで同じ形） */
function toUnownedFileVM(g: UnownedGroup, clock: Clock, settings: MyworkSettings): UnownedFileVM {
  return {
    path: g.path,
    target: target(g.path, 0),
    tasks: g.sections.flatMap((s) => s.tasks.map((t) => toTaskVM(t, clock, settings))),
    total: g.total,
  }
}

/**
 * 案件ボード（案件タブ）の VM。閉じた案件は projects に入れず、closedCount に数える。
 * 並びは設定の dashboard.sortMode。案件に属さないタスクは unowned に、ファイルごとに入れる。
 */
export function toBoardVM(index: VaultIndex, clock: Clock, settings: MyworkSettings): BoardVM {
  const all = index.projects().map((p) => boardRow(index, p, clock))
  const open = all.filter((r) => !r.project.closed)
  const closedCount = all.length - open.length
  const rows = sortBoardRows(open, settings.dashboard.sortMode)
  const projects = rows.map((r) => toProjectVM(index, r, clock, settings))

  const { groups, emptyTasks } = unownedTasks(index)
  const unowned = groups.map((g) => toUnownedFileVM(g, clock, settings))

  return {
    projects,
    closedCount,
    unowned,
    emptyTasks: {
      count: emptyTasks.length,
      first: emptyTasks.length > 0 ? target(emptyTasks[0].path, emptyTasks[0].item.line) : null,
    },
    allCopyText: projects.map((p) => p.copyText).join('\n\n'),
  }
}

// ---- いま・マイビュー・週次のタブは、この段階では空の VM を渡す（TASK-13・TASK-17・TASK-18 で作る） ----

export function emptyNowVM(): NowVM {
  return { reminders: [], today: [], doing: [], doneToday: [] }
}

/**
 * いまタブ（doc-20 の dashboard の 1.4）の VM。上から：
 * ① リマインド：種類がリマインドで、時刻を過ぎて終わっていない今日のもの（通知で知らせたかは問わない）
 * ② 今日やる：カレンダーの終日欄と同じ並び（todayEntries。持ち越し → 期限が近い → 書いた順）。持ち越しは carriedDays
 * ③ 作業中：状態が作業中のタスク ④ 今日の完了：今日 @DONE が付いたタスク
 * 所属の行（context）は toTaskVM のとおり。doc-21 の 3.4 の型に、所属の行を作るための settings を足した。
 */
export function toNowVM(index: VaultIndex, clock: Clock, settings: MyworkSettings): NowVM {
  const tasks = index.tasks()
  const byKey = new Map(index.tasks({ includeClosed: true }).map((r) => [taskKey(r.path, r.item.line), r]))

  // 繰り返しの回の id（<パス>#<行>#<日付>）は、日付を除いてタスクを引く
  const reminders = dueReminders(index, clock, {}).flatMap((d) => {
    const ref = byKey.get(d.id.replace(/#\d{4}-\d{2}-\d{2}$/, ''))
    return ref ? [toTaskVM(ref, clock, settings)] : []
  })
  const today = todayEntries(index, clock.today, clock).map((e) => ({
    ...toTaskVM(e.ref, clock, settings),
    ...(e.carriedDays > 0 ? { carriedDays: e.carriedDays } : {}),
  }))
  const doing = tasks.filter((r) => r.item.state === 'doing').map((r) => toTaskVM(r, clock, settings))
  const doneToday = [...byKey.values()]
    .filter((r) => {
      if (r.item.state !== 'done') return false
      const done = r.item.props.done
      const v = done && done.valid && !done.empty ? done.value : null
      return typeof v === 'object' && v !== null && !Array.isArray(v) && 'type' in v && firstDate(v as TimeValue) === clock.today
    })
    .map((r) => toTaskVM(r, clock, settings))
  return { reminders, today, doing, doneToday }
}

// ---- マイビュー（TASK-17） ----

/** 条件の項目の名前（dashboard の「＋条件を足す」と同じ言葉） */
const CONDITION_LABELS: Record<ConditionKey, string> = {
  state: '状態',
  kind: '種類',
  due: '期限',
  project: '案件',
  tag: 'タグ',
  person: '関係者',
  text: '文字',
  unknown: 'わからない',
}
/** 期限の値の言葉（task-query の囲みと同じ。範囲は `<始まり>/<終わり>` の文字のまま） */
const DUE_LABELS: Record<'overdue' | 'today' | 'thisWeek' | 'within7', string> = {
  overdue: '超過',
  today: '今日',
  thisWeek: '今週',
  within7: '7日以内',
}
const DUE_CONDS = Object.keys(DUE_LABELS) as (keyof typeof DUE_LABELS)[]
const UNKNOWN_VALUE = 'あり'

const dueValue = (d: DueCond): { value: string; label: string } =>
  typeof d === 'object' ? { value: `${d.from}/${d.to}`, label: `${d.from}/${d.to}` } : { value: d, label: DUE_LABELS[d] }

/** 条件（パーサー）→ チップの VM（項目の順は 状態 → 種類 → 期限 → 案件 → タグ → 関係者 → 文字 → わからない。値のない項目は出さない） */
export function conditionsToVM(c: QueryConditions): ConditionVM[] {
  const out: ConditionVM[] = []
  const add = (key: ConditionKey, values: { value: string; label: string }[]) => {
    if (values.length > 0) out.push({ key, label: CONDITION_LABELS[key], values })
  }
  add('state', (c.states ?? []).map((s) => ({ value: s, label: STATES[s].label })))
  add('kind', (c.kinds ?? []).map((k) => ({ value: k, label: KINDS[k].label })))
  add('due', (c.due ?? []).map(dueValue))
  add('project', (c.projects ?? []).map((p) => ({ value: p, label: p })))
  add('tag', (c.tags ?? []).map((t) => ({ value: t, label: `#${t}` })))
  add('person', (c.people ?? []).map((p) => ({ value: p, label: p })))
  if (c.text !== undefined && c.text !== '') add('text', [{ value: c.text, label: c.text }])
  if (c.hasUnknown === true) add('unknown', [{ value: UNKNOWN_VALUE, label: UNKNOWN_VALUE }])
  return out
}

/** チップの VM → 条件（conditionsToVM の逆。読めない値は無視する） */
export function conditionsFromVM(vms: ConditionVM[]): QueryConditions {
  const c: QueryConditions = {}
  for (const vm of vms) {
    const values = vm.values.map((v) => v.value)
    if (values.length === 0) continue
    switch (vm.key) {
      case 'state':
        c.states = [...(c.states ?? []), ...values.filter((v): v is StateId => (STATE_IDS as readonly string[]).includes(v))]
        break
      case 'kind':
        c.kinds = [...(c.kinds ?? []), ...values.filter((v): v is KindId => (KIND_IDS as readonly string[]).includes(v))]
        break
      case 'due': {
        const due = values.flatMap((v): DueCond[] => {
          if ((DUE_CONDS as string[]).includes(v)) return [v as DueCond]
          const m = /^(\d{4}-\d{2}-\d{2})\/(\d{4}-\d{2}-\d{2})$/.exec(v)
          return m ? [{ from: m[1], to: m[2] }] : []
        })
        c.due = [...(c.due ?? []), ...due]
        break
      }
      case 'project':
        c.projects = [...(c.projects ?? []), ...values]
        break
      case 'tag':
        c.tags = [...(c.tags ?? []), ...values.map((v) => v.replace(/^#/, ''))]
        break
      case 'person':
        c.people = [...(c.people ?? []), ...values]
        break
      case 'text':
        c.text = values[0]
        break
      case 'unknown':
        c.hasUnknown = true
        break
    }
  }
  // 値が空になった項目は、条件に残さない
  for (const k of Object.keys(c) as (keyof QueryConditions)[]) {
    const v = c[k]
    if (Array.isArray(v) && v.length === 0) delete c[k]
  }
  return c
}

/** 「＋条件を足す」で選べる値の候補（案件は閉じていないもの。タグ・関係者は、いまのタスクにあるもの） */
function candidatesOf(index: VaultIndex): MyViewVM['candidates'] {
  const tags = new Set<string>()
  const people = new Set<string>()
  for (const r of index.tasks()) {
    for (const t of [...r.item.tags, ...r.item.inheritedTags]) tags.add(t)
    const p = r.item.props.people?.value
    if (Array.isArray(p)) for (const name of p) people.add(String(name))
  }
  const sorted = (s: Set<string>) => [...s].sort((a, b) => a.localeCompare(b, 'ja'))
  return {
    state: STATE_IDS.map((id) => ({ value: id, label: STATES[id].label })),
    kind: KIND_IDS.map((id) => ({ value: id, label: KINDS[id].label })),
    due: DUE_CONDS.map((d) => ({ value: d, label: DUE_LABELS[d] })),
    project: index
      .projects()
      .filter((p) => !p.closed)
      .map((p) => ({ value: p.name, label: p.name })),
    tag: sorted(tags).map((t) => ({ value: t, label: `#${t}` })),
    person: sorted(people).map((p) => ({ value: p, label: p })),
    text: [],
    unknown: [{ value: UNKNOWN_VALUE, label: UNKNOWN_VALUE }],
  }
}

/** 小タスクのビューの並び：今日やる → 期限が近い → 日付なし（それぞれの中は、もとの並びのまま） */
function sortQuick(refs: TaskRef[], index: VaultIndex, clock: Clock): TaskRef[] {
  const today = new Set(todayEntries(index, clock.today, clock).map((e) => taskKey(e.ref.path, e.ref.item.line)))
  const due = (r: TaskRef): string | null => {
    const v = r.item.props.due
    const t = v && v.valid && !v.empty ? (v.value as TimeValue) : null
    return t && typeof t === 'object' && 'type' in t ? firstDate(t) : null
  }
  const rank = (r: TaskRef) => (today.has(taskKey(r.path, r.item.line)) ? 0 : due(r) !== null ? 1 : 2)
  return refs
    .map((r, i) => ({ r, i }))
    .sort((a, b) => {
      const ra = rank(a.r)
      const rb = rank(b.r)
      if (ra !== rb) return ra - rb
      if (ra === 1) {
        const da = due(a.r)!
        const db = due(b.r)!
        if (da !== db) return da < db ? -1 : 1
      }
      return a.i - b.i
    })
    .map((x) => x.r)
}

/**
 * マイビューのタブの VM。今のビューは設定の dashboard.currentView（なければ最初のビュー）。
 * working があれば、それを今の条件にする（チップを変えたが、まだ保存していないとき）。
 * 結果は runQuery（ビューの並べ方）を案件ごとにまとめる：案件の順は、結果に最初に出た順・案件の外は最後。
 * 小タスクのビュー（最初からあるもの）は quickMode（チェックで完了）で、並びは 今日やる → 期限が近い → 日付なし。
 */
export function toMyViewVM(
  index: VaultIndex,
  clock: Clock,
  settings: MyworkSettings,
  working: QueryConditions | null = null,
): MyViewVM {
  const views = viewsOf(settings.dashboard.views)
  const current = views.find((v) => v.name === settings.dashboard.currentView) ?? views[0]
  const conditions = working ?? current.conditions
  const quickMode = current.builtin && current.name === QUICK_VIEW
  let refs = runQuery(index, conditions, clock, sortOfView(current.name))
  if (quickMode) refs = sortQuick(refs, index, clock)

  return {
    views: views.map((v) => ({ name: v.name, builtin: v.builtin })),
    current: current.name,
    conditions: conditionsToVM(conditions),
    candidates: candidatesOf(index),
    groups: groupByProject(refs, clock, settings),
    quickMode,
  }
}

/** タスクを案件ごとにまとめる（案件の順は、最初に出た順。案件の外は最後）。タスクの並びは渡した順のまま */
export function groupByProject(refs: TaskRef[], clock: Clock, settings: MyworkSettings): MyViewVM['groups'] {
  const groups: MyViewVM['groups'] = []
  const byProject = new Map<string, MyViewVM['groups'][number]>()
  let outside: MyViewVM['groups'][number] | null = null
  for (const ref of refs) {
    const vm = toTaskVM(ref, clock, settings)
    if (ref.project === null) {
      outside ??= { project: null, tasks: [] }
      outside.tasks.push(vm)
      continue
    }
    const key = projectKey(ref.project)
    let g = byProject.get(key)
    if (!g) {
      g = {
        project: { key: `project:${key}`, type: 'project', title: ref.project.name, target: target(ref.project.path, ref.project.line) },
        tasks: [],
      }
      byProject.set(key, g)
      groups.push(g)
    }
    g.tasks.push(vm)
  }
  if (outside) groups.push(outside)
  return groups
}

/** task-query の囲みの表示の材料：読めない行（行の文字つき）と、案件ごとの一覧の行（buildTree。字下げ depth は案件の行を 0 とする） */
export interface TaskQueryVM {
  errors: { line: number; text: string; message: string }[]
  groups: { project: ContextRowVM | null; lines: TreeLine[] }[]
  /** 当てはまったタスクの数 */
  count: number
}

/** task-query の囲みの中の文字から、表示の材料を作る。結果の並びは md の順 */
export function toTaskQueryVM(source: string, index: VaultIndex, clock: Clock, settings: MyworkSettings): TaskQueryVM {
  const { conditions, errors } = parseQueryBlock(source)
  const rows = source.split(/\r?\n/)
  const refs = runQuery(index, conditions, clock)
  return {
    errors: errors.map((e) => ({ line: e.line, text: rows[e.line] ?? '', message: e.message })),
    groups: groupByProject(refs, clock, settings).map((g) => ({
      project: g.project,
      lines: buildTree(g.tasks, { baseDepth: 0, limit: null }),
    })),
    count: refs.length,
  }
}

/** 小タスクのビューの名前（パーサーの DEFAULT_VIEWS のもの） */
const QUICK_VIEW = '小タスク'

export function emptyMyViewVM(): MyViewVM {
  return {
    views: [],
    current: '',
    conditions: [],
    candidates: { state: [], kind: [], due: [], project: [], tag: [], person: [], text: [], unknown: [] },
    groups: [],
    quickMode: false,
  }
}

/**
 * 週次タブ（doc-20 の dashboard の 1.6）の VM。パーサーの weeklyMaterials の 4 つの材料をそのまま VM にする：
 * needMilestone（次の区切りが 14 日より先か、ない案件）・unknowns（案件ごとの わからない。案件の外は project が null）・
 * longCarry（持ち越し 3 日以上。carriedDays つき）・unowned（案件に属さないタスク。案件タブと同じ形）。
 */
export function toWeeklyVM(index: VaultIndex, clock: Clock, settings: MyworkSettings): WeeklyVM {
  const m = weeklyMaterials(index, clock)
  return {
    needMilestone: m.needMilestone.map((p) => ({ id: projectKey(p), name: p.name, target: target(p.path, p.line) })),
    unknowns: m.unknowns.map((u) => ({ project: u.project?.name ?? null, text: u.text, target: target(u.path, u.line) })),
    longCarry: m.longCarry.map((e) => ({ ...toTaskVM(e.ref, clock, settings), carriedDays: e.carriedDays })),
    unowned: m.unowned.map((g) => toUnownedFileVM(g, clock, settings)),
  }
}

export function emptyWeeklyVM(): WeeklyVM {
  return { needMilestone: [], unknowns: [], longCarry: [], unowned: [] }
}
