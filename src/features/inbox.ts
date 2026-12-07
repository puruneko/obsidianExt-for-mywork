// 通知の既読の記録と、未読の一覧（Obsidian に触れない。単体テストする）。
import { addDays } from 'mywork-md-parser'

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
