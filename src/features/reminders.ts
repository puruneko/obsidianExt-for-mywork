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

const isTimeValue = (v: unknown): v is TimeValue => typeof v === 'object' && v !== null && !Array.isArray(v) && 'type' in v
const isRRule = (v: unknown): v is RRule => typeof v === 'object' && v !== null && !Array.isArray(v) && 'freq' in v

/**
 * いま知らせるもの（リマインドと通知）。どちらも：終わっていない・今日の日付・時刻がいま以前・
 * まだ知らせていない（notified[id] が今の at と違う。日時を変えたら、また知らせる）。
 * - リマインド：種類がリマインドのタスクの、一瞬の実施日時。繰り返し（@繰り返し）があれば、今日の回の時刻で同じ決まりを当てる。
 * - 通知：種類に関係なく、どのタスクの @通知 も（1 つのタスクに何行あってもそれぞれ別に）。
 * 並びは at の早い順 → id の文字コードの順。
 */
export function dueReminders(index: VaultIndex, clock: Clock, notified: Record<string, string>): DueReminder[] {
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
      if (n.at.slice(0, 10) === clock.today && n.at <= clock.now && notified[id] !== n.at) {
        out.push({ id, title: item.title, at: n.at, kind: 'notify', path: ref.path, line: item.line })
      }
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
      if (v.type !== 'instant' || v.date !== clock.today) continue
      const at = `${v.date}T${v.time}`
      if (at <= clock.now && notified[id] !== at) out.push({ id, title: item.title, at, kind: 'remind', path: ref.path, line: item.line })
    }
  }
  return out.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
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
