// パーサーの結果 → ダッシュボード（svelte-dashboard-lib）の VM（doc-20 の 1.4・doc-21 の 3.4）。Obsidian に触れない。
// 数・文字は、パーサーの関数の結果をそのまま VM に入れる。
import { KINDS } from 'mywork-design-tokens'
import {
  boardHint,
  boardRow,
  contextRows,
  firstDate,
  isOverdue,
  projectStatus,
  sortBoardRows,
  statusCopyText,
  todayEntries,
  unownedTasks,
  type BoardRow,
  type Clock,
  type ProjectNode,
  type TaskRef,
  type TimeValue,
  type VaultIndex,
} from 'mywork-md-parser'
import type {
  BoardVM,
  ContextRowVM,
  JumpTarget,
  MyViewVM,
  NowVM,
  ProjectVM,
  TaskVM,
  UnownedFileVM,
  WeeklyVM,
} from 'svelte-dashboard-lib'
import type { MyworkSettings } from '../settings/settings'
import { dueReminders } from '../features/reminders'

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

/** 案件 1 つの VM（boardRow・projectStatus の値をそのまま入れる） */
function toProjectVM(index: VaultIndex, row: BoardRow, clock: Clock, settings: MyworkSettings): ProjectVM {
  const p = row.project
  const status = projectStatus(index, p, clock)
  const m = row.nextMilestone
  return {
    id: projectKey(p),
    name: p.name,
    target: target(p.path, p.line),
    chips: row.chips,
    nextMilestone: m ? { text: m.text, title: m.title, overdue: m.overdue, target: target(p.path, m.line) } : null,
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
  const unowned: UnownedFileVM[] = groups.map((g) => ({
    path: g.path,
    target: target(g.path, 0),
    tasks: g.sections.flatMap((s) => s.tasks.map((t) => toTaskVM(t, clock, settings))),
    total: g.total,
  }))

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

export function emptyWeeklyVM(): WeeklyVM {
  return { needMilestone: [], unknowns: [], longCarry: [], unowned: [] }
}
