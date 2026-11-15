// リマインドを「その時刻に 1 回」知らせるための選び方（Obsidian に触れない。単体テストする）。
import { STATES } from 'mywork-design-tokens'
import { expandOccurrences, type Clock, type RRule, type TaskRef, type TimeValue, type VaultIndex } from 'mywork-md-parser'

export interface DueReminder {
  /** タスクの id（`<パス>#<行>`。繰り返しの回は `<パス>#<行>#<日付>`） */
  id: string
  title: string
  /** 'YYYY-MM-DDTHH:MM' */
  at: string
}

const isTimeValue = (v: unknown): v is TimeValue => typeof v === 'object' && v !== null && !Array.isArray(v) && 'type' in v
const isRRule = (v: unknown): v is RRule => typeof v === 'object' && v !== null && !Array.isArray(v) && 'freq' in v

/**
 * いま知らせるリマインド：種類がリマインド・終わっていない・実施日時が一瞬・その日付が今日・時刻がいま以前・
 * まだ知らせていない（notified[id] が今の at と違う。実施日時を変えたら、また知らせる）。
 * 繰り返し（@繰り返し）があれば、今日の回を求めて、その回の時刻で同じ決まりを当てる。
 * 並びは at の早い順 → id の文字コードの順。
 */
export function dueReminders(index: VaultIndex, clock: Clock, notified: Record<string, string>): DueReminder[] {
  const out: DueReminder[] = []
  for (const ref of index.tasks()) {
    const item = ref.item
    if (item.kind !== 'remind' || item.empty) continue
    if (item.state && STATES[item.state].closed) continue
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
      if (at <= clock.now && notified[id] !== at) out.push({ id, title: item.title, at })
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
