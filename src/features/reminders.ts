// リマインドと通知を「その時刻に 1 回」知らせるための選び方（Obsidian に触れない。単体テストする）。
import { STATES } from 'mywork-design-tokens'
import { expandOccurrences, notifiesOf, type Clock, type RRule, type TaskRef, type TimeValue, type VaultIndex } from 'mywork-md-parser'

export interface DueReminder {
  /**
   * 知らせるものの id。リマインド（##リマインド のタスク）は `<パス>#<行>`（繰り返しの回は `<パス>#<行>#<日付>`）、
   * 通知（@通知 のメタ行）は `<パス>|<タスクの題>|<時刻>`（同じ題・時刻が同じファイルに複数あるときは、2 つ目から `#2`・`#3`。行番号には頼らない）
   */
  id: string
  title: string
  /** 'YYYY-MM-DDTHH:MM' */
  at: string
  /** remind：リマインドのタスク。notify：@通知（Notice の文字を変える） */
  kind: 'remind' | 'notify'
  /** 知らせるタスクのファイルのパス（Vault の中のパス） */
  path: string
  /** そのタスクの行（0 始まり。タスクの題のある行。@通知・@実施日時のメタ行ではない。openAtLine にそのまま渡す） */
  line: number
}

/** 'YYYY-MM-DDTHH:MM' → 'H:MM'（9:00・15:00） */
export const clockText = (at: string): string => `${Number(at.slice(11, 13))}:${at.slice(14, 16)}`

/** 知らせの言葉（種類で変える。リマインドは「リマインド：」、@通知は「通知：」） */
const LABEL: Record<DueReminder['kind'], string> = { remind: 'リマインド', notify: '通知' }

/** Notice と OS 通知の文字（「種類：題（時刻）」） */
export function noticeText(r: DueReminder): string {
  return `${LABEL[r.kind]}：${r.title}（${clockText(r.at)}）`
}

const isTimeValue = (v: unknown): v is TimeValue => typeof v === 'object' && v !== null && !Array.isArray(v) && 'type' in v
const isRRule = (v: unknown): v is RRule => typeof v === 'object' && v !== null && !Array.isArray(v) && 'freq' in v

/**
 * 日付が fromDate 以上・今日以下のリマインドと通知を、全部返す（時刻・既知かどうかは見ない。TASK-119 の未読の一覧が使う）。
 * 終わっていない・空のタスクは飛ばす。繰り返し（@繰り返し）は今日の回だけ。並びは決めない（呼ぶ側が決める）。
 * 通知の id の数えは、窓の外の通知も含めて上から数える（#2・#3 がずれないように）。
 */
export function collectReminders(index: VaultIndex, clock: Clock, fromDate: string): DueReminder[] {
  const out: DueReminder[] = []
  // 通知の id の数え（同じ id の 2 つ目以降に #2・#3 を付ける）。同じ索引の中で、上から順に数える
  const seen = new Map<string, number>()
  for (const ref of index.tasks()) {
    const item = ref.item
    if (item.empty) continue
    if (item.state && STATES[item.state].closed) continue

    // 通知（@通知）。id は行番号に頼らない（上に行を足しても変わらない）：<パス>|<タスクの題>|<時刻>
    // 同じファイルで、題と時刻が同じ通知が複数あるときは、上から 2 つ目を #2、3 つ目を #3 として区別する
    for (const n of notifiesOf(item)) {
      const base = `${ref.path}|${item.title}|${n.at}`
      const k = (seen.get(base) ?? 0) + 1
      seen.set(base, k)
      const id = k === 1 ? base : `${base}#${k}`
      const day = n.at.slice(0, 10)
      if (day >= fromDate && day <= clock.today) out.push({ id, title: item.title, at: n.at, kind: 'notify', path: ref.path, line: item.line })
    }

    // リマインド（##リマインド のタスク）
    if (item.kind !== 'remind') continue
    const schedule = meta(ref, 'schedule')
    if (!isTimeValue(schedule)) continue
    const base = `${ref.path}#${item.line}`

    const repeat = meta(ref, 'repeat')
    const candidates: { id: string; v: TimeValue }[] = isRRule(repeat)
      ? expandOccurrences(schedule, repeat, { from: clock.today, to: clock.today }).map((v) => ({ id: `${base}#${clock.today}`, v }))
      : [{ id: base, v: schedule }]

    for (const { id, v } of candidates) {
      if (v.type !== 'instant' || v.date < fromDate || v.date > clock.today) continue
      const at = `${v.date}T${v.time}`
      out.push({ id, title: item.title, at, kind: 'remind', path: ref.path, line: item.line })
    }
  }
  return out
}

/** 並びの決まり：at の早い順 → id の文字コードの順（notifier・dashboard が使う） */
export function byAtThenId(a: DueReminder, b: DueReminder): number {
  return a.at < b.at ? -1 : a.at > b.at ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0
}

/**
 * いま知らせるもの（リマインドと通知）。どちらも：終わっていない・今日の日付・時刻がいま以前・
 * まだ知らせていない（notified[id] が今の at と違う。日時を変えたら、また知らせる）。
 * - リマインド：種類がリマインドのタスクの、一瞬の実施日時。繰り返し（@繰り返し）があれば、今日の回の時刻で同じ決まりを当てる。
 * - 通知：種類に関係なく、どのタスクの @通知 も（1 つのタスクに何行あってもそれぞれ別に）。
 * 並びは at の早い順 → id の文字コードの順。
 */
export function dueReminders(index: VaultIndex, clock: Clock, notified: Record<string, string>): DueReminder[] {
  return collectReminders(index, clock, clock.today)
    .filter((r) => r.at <= clock.now && notified[r.id] !== r.at)
    .sort(byAtThenId)
}

function meta(ref: TaskRef, prop: 'schedule' | 'repeat'): unknown {
  const m = ref.item.props[prop]
  return m && m.valid && !m.empty ? m.value : null
}

/** 知らせたものを覚える（新しいオブジェクトを返す） */
export function markNotified(notified: Record<string, string>, list: DueReminder[]): Record<string, string> {
  const next = { ...notified }
  for (const r of list) next[r.id] = r.at
  return next
}

/** 日付が今日より前のものを消す（データを太らせない） */
export function pruneNotified(notified: Record<string, string>, today: string): Record<string, string> {
  return Object.fromEntries(Object.entries(notified).filter(([, at]) => at.slice(0, 10) >= today))
}
