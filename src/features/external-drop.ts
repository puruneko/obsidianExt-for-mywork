// エディタで選んだ文字をカレンダー・ガントへ落としたときの、書く値と持ち主を決める純粋な部分（TASK-77）。
// Obsidian に触れない。落としたあとの書き込み・ヘルパーを開くことは src/obsidian/external-drop.ts。
import {
  addDays,
  formatTime,
  fromMinutes,
  headingAtLine,
  ownerItemOfLine,
  setProperty,
  toMinutes,
  type ItemNode,
  type MdDocument,
  type MetaOwner,
  type TextChange,
  type TimeValue,
} from 'mywork-md-parser'
import type { ExternalDrop } from 'svelte-calendar-lib'
import { lockedAt } from '../bridge/lock'

/** 落とした位置の日時で書く期間の長さ（分） */
const DROP_MINUTES = 30

/** つかんだエディタの文字の記録（dragstart で覚える。行は 0 始まり） */
export interface DragMemory {
  path: string
  from: number
  to: number
  line: number
  text: string
}

/** つかんだ文字の記録を 1 つだけ持つ入れ物 */
export class DragMemoryStore {
  private memory: DragMemory | null = null
  set(memory: DragMemory): void {
    this.memory = memory
  }
  get(): DragMemory | null {
    return this.memory
  }
  clear(): void {
    this.memory = null
  }
}

/**
 * 行の持ち主。タスク・ふつうの項目（子のメタ行・メモの行は親をたどる）なら項目、
 * なければ見出し 1（直下のメタ行を含む）。見出し 2 以下・どこにも属さない行・raw の配下は null。
 * line は持ち主の行（0 始まり）。
 */
export function ownerOfLine(doc: MdDocument, line: number): { owner: MetaOwner; line: number } | null {
  let item: ItemNode | null = ownerItemOfLine(doc, line)
  while (item && item.role !== 'task' && item.role !== 'item') {
    const parentId: number | null = item.parent
    item = parentId === null ? null : (doc.items.find((i) => i.id === parentId) ?? null)
  }
  if (item) return item.raw ? null : { owner: { item: item.id }, line: item.line }
  const heading = headingAtLine(doc, line)
  if (heading && heading.level === 1 && !heading.raw) return { owner: { heading: heading.index }, line: heading.line }
  return null
}

/** 落とした位置から書く時間の値。start があれば 30 分（0 時をまたぐなら日をまたぐ範囲）、なければ日付だけ */
export function dropValueOf(drop: ExternalDrop): TimeValue {
  if (drop.start === undefined) return { type: 'date', date: drop.date, tentative: false }
  const startMin = toMinutes(drop.start)
  const endMin = startMin + DROP_MINUTES
  if (endMin >= 24 * 60) {
    return {
      type: 'dateTimeRange',
      start: { date: drop.date, time: drop.start },
      end: { date: addDays(drop.date, 1), time: fromMinutes(endMin - 24 * 60) },
      tentative: false,
    }
  }
  return { type: 'timeRange', date: drop.date, start: drop.start, end: fromMinutes(endMin), tentative: false }
}

/** 覚えたドラッグがないとき（エディタの外からのドラッグなど）の知らせ */
export const MSG_NO_DRAG = 'エディタで文字を選んで、そのままドラッグしてください'
/** 落とした行の持ち主がないとき（タスクでも項目でもない行・見出し 2 以下・raw）の知らせ */
export const MSG_NOT_TASK = 'タスクの行を選んでください'
/** 落とした行の持ち主がロックされているときの知らせ */
export const MSG_LOCKED_DROP = 'ロックされているので書けません'

/** 落としたときにすること：知らせて何も書かない、または持ち主の行へ書く（ownerLine は持ち主の行。0 始まり） */
export type DropDecision = { type: 'write'; changes: TextChange[]; ownerLine: number } | { type: 'notice'; message: string }

/**
 * 落としたときの判定（書く前に、すべてここで決める。書けないときは md を 1 文字も変えない）。
 * 順：覚えたドラッグがない → 持ち主がない → 持ち主がロック → 変更が作れない、のどれかなら知らせる。それ以外は書く。
 * line は選んだ範囲の始まりの行（0 始まり）。
 */
export function decideDrop(mem: DragMemory | null, doc: MdDocument | null, line: number, drop: ExternalDrop): DropDecision {
  if (!mem || !doc) return { type: 'notice', message: MSG_NO_DRAG }
  const found = ownerOfLine(doc, line)
  if (!found) return { type: 'notice', message: MSG_NOT_TASK }
  if (lockedAt(doc, found.line)) return { type: 'notice', message: MSG_LOCKED_DROP }
  const changes = scheduleChangesFor(doc, line, drop)
  if (!changes) return { type: 'notice', message: MSG_NOT_TASK }
  return { type: 'write', changes, ownerLine: found.line }
}

/** line の持ち主の @実施日時 を落とした位置の値にする 1 回分の変更。持ち主がなければ null */
export function scheduleChangesFor(doc: MdDocument, line: number, drop: ExternalDrop): TextChange[] | null {
  const found = ownerOfLine(doc, line)
  if (!found) return null
  return setProperty(doc, found.owner, 'schedule', formatTime(dropValueOf(drop)))
}
