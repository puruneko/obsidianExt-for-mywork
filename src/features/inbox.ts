// 通知の既読の記録と、未読の一覧（Obsidian に触れない。単体テストする）。
import { addDays, type Clock, type VaultIndex } from 'mywork-md-parser'
import { byAtThenId, collectReminders } from './reminders'

/** 既読の記録を残す日数（今日を含めて 14 日前の日まで残す。15 日前から捨てる） */
export const INBOX_DAYS = 14

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** 保存された既読の記録を読む。壊れた値（オブジェクトでない・文字列でない項目）は捨てる */
export function sanitizeRead(raw: unknown): Record<string, string> {
  if (!isRecord(raw)) return {}
  const out: Record<string, string> = {}
  for (const [id, at] of Object.entries(raw)) if (typeof at === 'string') out[id] = at
  return out
}

/** 1 件を既読にした新しい記録を返す（元は変えない）。id が同じなら、at を新しい値で上書きする */
export function withRead(read: Record<string, string>, id: string, at: string): Record<string, string> {
  return { ...read, [id]: at }
}

/** 一覧のすべてを既読にした新しい記録を返す（元は変えない） */
export function withAllRead(read: Record<string, string>, list: { id: string; at: string }[]): Record<string, string> {
  const next = { ...read }
  for (const { id, at } of list) next[id] = at
  return next
}

/**
 * 既読の記録から、保持日数より前のものを捨てた新しい記録を返す。
 * 判断は通知の日付（at の先頭の 10 字）で行う。今日から INBOX_DAYS 日前の日は残す。
 */
export function pruneRead(read: Record<string, string>, today: string): Record<string, string> {
  const cutoff = addDays(today, -INBOX_DAYS)
  const out: Record<string, string> = {}
  for (const [id, at] of Object.entries(read)) if (at.slice(0, 10) >= cutoff) out[id] = at
  return out
}

/**
 * 通知をクリックしたときの順：先に行へ移し、移れなくても（reject しても）既読にする（TASK-120）。
 * 利用者は通知を見て操作したので、ファイルが無い等で移れなくても既読の記録は残す。
 * open・markRead は関数で受け取る（Obsidian に触れない。単体で確かめる）。
 */
export async function openThenMarkRead(open: () => Promise<unknown>, markRead: () => Promise<void>): Promise<void> {
  try {
    await open()
  } catch (e) {
    console.warn('mywork: 通知の行へ移れませんでした（既読には記録する）', e)
  }
  await markRead()
}

/** 未読の一覧の 1 件（通知タブが表示する） */
export interface InboxEntry {
  id: string
  kind: 'remind' | 'notify'
  title: string
  /** 'YYYY-MM-DDTHH:MM' */
  at: string
  path: string
  /** タスクの行（0 始まり） */
  line: number
  /** 案件に属するときだけ、案件の名前 */
  project?: string
  /** unread：未読。read：今日の既読（今日の分だけ出す）。upcoming：今日のこれからの時刻 */
  status: 'unread' | 'read' | 'upcoming'
}

export interface InboxData {
  /** 今日の分（時刻の昇順）。既読・これからの分も含む */
  today: InboxEntry[]
  /** 昨日以前の未読の分（新しい日が先。同じ日は時刻の昇順） */
  older: InboxEntry[]
  /** 未読の数（today の unread と older）。今日のこれからの分は数えない */
  unreadCount: number
}

/**
 * 未読の一覧を、索引・時計・既読の記録から計算する（保存はしない。行がずれても嘘にならない）。
 * - 窓：今日から INBOX_DAYS 日前まで。繰り返しのリマインドは今日の回だけ。
 * - 既読：read[id] が今の at と同じとき（日時を変えたら、また未読）。
 * - 今日の分は既読でも出す（read・upcoming で）。昨日以前は未読だけを出す。
 */
export function inboxOf(index: VaultIndex, clock: Clock, read: Record<string, string>): InboxData {
  // 案件の名前は、タスクの行（path#line）から引く。案件に属さないタスクは入れない
  const projectOf = new Map<string, string>()
  for (const ref of index.tasks()) if (ref.project) projectOf.set(`${ref.path}#${ref.item.line}`, ref.project.name)

  const today: InboxEntry[] = []
  const older: InboxEntry[] = []
  for (const r of collectReminders(index, clock, addDays(clock.today, -INBOX_DAYS))) {
    const isRead = read[r.id] === r.at
    const project = projectOf.get(`${r.path}#${r.line}`)
    const base = { id: r.id, kind: r.kind, title: r.title, at: r.at, path: r.path, line: r.line, ...(project !== undefined ? { project } : {}) }
    if (r.at.slice(0, 10) === clock.today) {
      const status = r.at > clock.now ? 'upcoming' : isRead ? 'read' : 'unread'
      today.push({ ...base, status })
    } else if (!isRead) {
      older.push({ ...base, status: 'unread' })
    }
  }
  today.sort(byAtThenId)
  older.sort((a, b) => (a.at.slice(0, 10) !== b.at.slice(0, 10) ? (a.at.slice(0, 10) < b.at.slice(0, 10) ? 1 : -1) : byAtThenId(a, b)))
  const unreadCount = today.filter((e) => e.status === 'unread').length + older.length
  return { today, older, unreadCount }
}
