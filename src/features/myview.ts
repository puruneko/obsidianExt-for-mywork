// 保存したマイビューの一覧の操作（Obsidian に触れない）。最初からあるビュー（パーサーの DEFAULT_VIEWS）は、消せない・上書きできない。
import { DEFAULT_VIEWS, formatQueryBlock, type QueryConditions } from 'mywork-md-parser'
import type { SavedViewData } from '../settings/settings'

/** ビューの数の上限（ダッシュボードのマイビューは 8 つまで） */
export const VIEW_LIMIT = 8

const builtinNames = new Set(DEFAULT_VIEWS.map((v) => v.name))

export const isBuiltinView = (name: string): boolean => builtinNames.has(name)

/**
 * 設定に保存した一覧（並び順を持つ）を、最初からある 4 つも入れた全部の一覧にする。
 * 最初からあるものは、条件を組み込みのものにそろえて builtin にする（保存した一覧にないものは、後ろに足す）。名前が重なるものは最初の 1 つだけ。
 */
export function viewsOf(saved: readonly SavedViewData[]): SavedViewData[] {
  const out: SavedViewData[] = []
  const seen = new Set<string>()
  for (const v of saved) {
    if (seen.has(v.name)) continue
    seen.add(v.name)
    const builtin = DEFAULT_VIEWS.find((d) => d.name === v.name)
    out.push(builtin ? { name: builtin.name, conditions: structuredClone(builtin.conditions), builtin: true } : { ...v, builtin: false })
  }
  for (const d of DEFAULT_VIEWS) {
    if (!seen.has(d.name)) out.push({ name: d.name, conditions: structuredClone(d.conditions), builtin: true })
  }
  return out
}

/** 「md に貼る」で入れる囲み（```task-query）の文字。中身はパーサーの formatQueryBlock */
export function taskQueryBlock(conditions: QueryConditions): string {
  const body = formatQueryBlock(conditions)
  return body === '' ? '```task-query\n```' : `\`\`\`task-query\n${body}\n\`\`\``
}

/** ビューの並べ方（最初からあるビューは決まった並べ方。保存したビューは md の順） */
export function sortOfView(name: string): 'md' | 'schedule' | 'due' {
  return DEFAULT_VIEWS.find((d) => d.name === name)?.sort ?? 'md'
}

export type SaveResult = 'saved' | 'empty' | 'builtin' | 'exists' | 'full'

/**
 * 名前を付けて保存する。名前は前後の空白を除く。
 * 空 → empty、最初からあるビューの名前 → builtin、同じ名前が自分のビューにあって overwrite でない → exists（overwrite なら置き換える）、
 * 8 つあって新しく足すとき → full。saved 以外のときは、views はもとの一覧のまま。
 */
export function saveView(
  saved: readonly SavedViewData[],
  name: string,
  conditions: QueryConditions,
  overwrite = false,
): { result: SaveResult; views: SavedViewData[] } {
  const all = viewsOf(saved)
  const n = name.trim()
  if (n === '') return { result: 'empty', views: all }
  if (isBuiltinView(n)) return { result: 'builtin', views: all }
  const at = all.findIndex((v) => v.name === n)
  const view: SavedViewData = { name: n, conditions: structuredClone(conditions), builtin: false }
  if (at >= 0) {
    if (!overwrite) return { result: 'exists', views: all }
    return { result: 'saved', views: all.map((v, i) => (i === at ? view : v)) }
  }
  if (all.length >= VIEW_LIMIT) return { result: 'full', views: all }
  return { result: 'saved', views: [...all, view] }
}

/** 自分で足したビューを名前で除く。最初からあるビュー・ない名前は、何も変えない */
export function removeView(saved: readonly SavedViewData[], name: string): SavedViewData[] {
  return viewsOf(saved).filter((v) => v.builtin || v.name !== name)
}

/** 名前の並びのとおりに並べ替える（一覧にない名前は無視し、並びに書かれなかったものは最後に、もとの順で残す） */
export function reorderViews(saved: readonly SavedViewData[], names: readonly string[]): SavedViewData[] {
  const all = viewsOf(saved)
  const byName = new Map(all.map((v) => [v.name, v]))
  const out: SavedViewData[] = []
  for (const n of names) {
    const v = byName.get(n)
    if (v) {
      out.push(v)
      byName.delete(n)
    }
  }
  return [...out, ...byName.values()]
}
