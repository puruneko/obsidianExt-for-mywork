// 「対象」の範囲を、各ビューに渡す結果へ当てる（TASK-53。Obsidian に触れない。単体テストする）。
// どれも「全体から作ってから、範囲に当たるものだけを残す」。橋渡しの関数（toCalendarItems など）の引数と集め方は変えない。
// 範囲が vault のときは、呼ぶ側がこの関数を呼ばず、今の結果をそのまま使う。書き込みは、いつも全体の索引から行う。
import { itemAtLine, type Clock, type Scope, type VaultIndex } from 'mywork-md-parser'
import type { CalendarItem } from 'svelte-calendar-lib'
import type { KanbanCard } from 'svelte-kanban-lib'
import type { BoardVM, MyViewVM, NowVM, TaskVM, UnownedFileVM, WeeklyVM } from 'svelte-dashboard-lib'
import { scopeKeys, type ScopeKeys } from '../features/scope'
import { parseCalendarId } from './calendar'
import { taskKey } from './dashboard'

/** md の行が、タスクか予定の行（鍵が keys.tasks に入りうる行）か */
function isTaskOrEntryLine(index: VaultIndex, path: string, line: number): boolean {
  const doc = index.doc(path)
  const item = doc ? itemAtLine(doc, line) : null
  return !!item && (item.role === 'task' || item.isEntry)
}

/**
 * カレンダーの予定を範囲で絞る：
 * ① 取り込んだ予定（source が ics・md の id でないもの）は、いつも残す。
 * ② タスク・予定の行は、鍵が範囲に当たるものだけ。
 * ③ 会議メモの予定（見出し 1 の行）のような、タスクでない行は、paths が null なら残し、null でなければ、そのパスが paths にあれば残す。
 * alwaysPaths（`_calendar.md`・`_その他.md`）のファイルは、範囲に関係なく残る（scopeKeys が tasks・paths に入れる）。
 */
export function narrowCalendarItems(items: CalendarItem[], index: VaultIndex, scope: Scope | null, clock: Clock, alwaysPaths: string[]): CalendarItem[] {
  const keys = scopeKeys(index, scope, clock, alwaysPaths)
  return items.filter((item) => {
    if (item.source === 'ics') return true
    const id = parseCalendarId(item.id)
    if (!id) return true
    if (isTaskOrEntryLine(index, id.path, id.line)) return keys.tasks.has(taskKey(id.path, id.line))
    return keys.paths === null || keys.paths.has(id.path)
  })
}

/** かんばんのカードを範囲で絞る：カードの id が、範囲に当たるタスクの鍵にあるものだけ */
export function narrowKanbanCards(cards: KanbanCard[], index: VaultIndex, scope: Scope | null, clock: Clock): KanbanCard[] {
  const keys = scopeKeys(index, scope, clock, [])
  return cards.filter((c) => keys.tasks.has(c.id))
}

const onlyIn = (tasks: TaskVM[], keys: ScopeKeys): TaskVM[] => tasks.filter((t) => keys.tasks.has(t.id))

/** 案件に属さないタスクのファイルの行を絞る：query は、タスクの鍵で残り（残りが 0 件のファイルは外す）。folder・file は、パスが範囲に入るもの */
function narrowUnowned(files: UnownedFileVM[], keys: ScopeKeys, scope: Scope | null): UnownedFileVM[] {
  if (keys.paths !== null) return files.filter((f) => keys.paths!.has(f.path))
  if (scope?.type === 'query') return files.map((f) => ({ ...f, tasks: onlyIn(f.tasks, keys) })).filter((f) => f.tasks.length > 0)
  return files
}

/**
 * ダッシュボードの案件タブを範囲で絞る：projects は id が範囲の案件にあるもの、その中の tasks は範囲のタスクのもの
 * （moreCount・closedCount・emptyTasks・allCopyText は今の値のまま）。unowned は narrowUnowned。
 */
export function narrowBoardVM(board: BoardVM, index: VaultIndex, scope: Scope | null, clock: Clock): BoardVM {
  const keys = scopeKeys(index, scope, clock, [])
  return {
    ...board,
    projects: board.projects.filter((p) => keys.projects.has(p.id)).map((p) => ({ ...p, tasks: onlyIn(p.tasks, keys) })),
    unowned: narrowUnowned(board.unowned, keys, scope),
  }
}

/** 「いま」のタブ：4 つの並びを、範囲のタスクだけにする */
export function narrowNowVM(now: NowVM, index: VaultIndex, scope: Scope | null, clock: Clock): NowVM {
  const keys = scopeKeys(index, scope, clock, [])
  return {
    reminders: onlyIn(now.reminders, keys),
    today: onlyIn(now.today, keys),
    doing: onlyIn(now.doing, keys),
    doneToday: onlyIn(now.doneToday, keys),
  }
}

/**
 * マイビューのタブ：マイビューの条件に当たり、かつ範囲に当たるタスクだけ（groups[].tasks を絞り、空になったまとまりは外す）。
 * 条件の欄・候補・ビューの一覧は、今の値のまま。
 */
export function narrowMyViewVM(vm: MyViewVM, index: VaultIndex, scope: Scope | null, clock: Clock): MyViewVM {
  const keys = scopeKeys(index, scope, clock, [])
  return { ...vm, groups: vm.groups.map((g) => ({ ...g, tasks: onlyIn(g.tasks, keys) })).filter((g) => g.tasks.length > 0) }
}

/**
 * 週次のタブ：needMilestone は範囲の案件のもの、longCarry・unowned は範囲のタスクのもの、
 * unknowns は target のパスが範囲に入るもの（folder・file のとき。vault・query は全部残す）。
 */
export function narrowWeeklyVM(vm: WeeklyVM, index: VaultIndex, scope: Scope | null, clock: Clock): WeeklyVM {
  const keys = scopeKeys(index, scope, clock, [])
  return {
    needMilestone: vm.needMilestone.filter((m) => keys.projects.has(m.id)),
    unknowns: keys.paths === null ? vm.unknowns : vm.unknowns.filter((u) => keys.paths!.has(u.target.path)),
    longCarry: onlyIn(vm.longCarry, keys),
    unowned: narrowUnowned(vm.unowned, keys, scope),
  }
}
