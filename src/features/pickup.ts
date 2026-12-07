import { headingAtLine, ownerItemOfLine, setProperty, type ItemNode, type MdDocument, type MetaLine, type MetaOwner, type TextChange } from 'mywork-md-parser'
import { parseTaskKey } from '../bridge/dashboard'
import type { DragMemory } from './external-drop'

export const MSG_NO_DRAG_PICKUP = 'エディタで文字を選んで、そのままドラッグしてください'
export const MSG_NOT_PICKUP = 'タスク・リスト・見出しの行を選んでください'
export const MSG_ALREADY_PICKUP = 'すでにピックアップに入っています'
export const MSG_ADDED_PICKUP = 'ピックアップに足しました'

/** 行（0 始まり）の持ち主。タスク・ふつうの項目（子のメタ行・メモの行は親をたどる）なら項目、なければ見出し（全レベル。直下のメタ行を含む）。raw の配下・どこにも属さない行は null。line は持ち主の行 */
export function pickupOwnerOfLine(doc: MdDocument, line: number): { owner: MetaOwner; line: number } | null {
  let item: ItemNode | null = ownerItemOfLine(doc, line)
  while (item && item.role !== 'task' && item.role !== 'item') {
    const parentId: number | null = item.parent
    item = parentId === null ? null : (doc.items.find((i) => i.id === parentId) ?? null)
  }
  if (item) return item.raw ? null : { owner: { item: item.id }, line: item.line }
  const heading = headingAtLine(doc, line)
  if (heading && !heading.raw) return { owner: { heading: heading.index }, line: heading.line }
  return null
}

export type PickupDropDecision = { type: 'write'; changes: TextChange[]; ownerLine: number } | { type: 'notice'; message: string }

const hasValidPickup = (m: MetaLine | undefined): boolean => m !== undefined && m.valid && typeof m.value === 'number'

/** 落としたときの判定。順: 覚えたドラッグがない → 持ち主がない → すでに @pickup がある → 書く。next は書く番号（nextPickupOrder の値） */
export function decidePickupDrop(mem: DragMemory | null, doc: MdDocument | null, line: number, next: number): PickupDropDecision {
  if (!mem || !doc) return { type: 'notice', message: MSG_NO_DRAG_PICKUP }
  const found = pickupOwnerOfLine(doc, line)
  if (!found) return { type: 'notice', message: MSG_NOT_PICKUP }
  const props = 'item' in found.owner ? doc.items.find((i) => i.id === (found.owner as { item: number }).item)?.props : doc.headings[(found.owner as { heading: number }).heading]?.props
  if (props && hasValidPickup(props.pickup)) return { type: 'notice', message: MSG_ALREADY_PICKUP }
  const changes = setProperty(doc, found.owner, 'pickup', String(next))
  if (changes.length === 0) return { type: 'notice', message: MSG_NOT_PICKUP }
  return { type: 'write', changes, ownerLine: found.line }
}

/** ダッシュボードが返す id（`<パス>#<行>`）の一覧を `{ path, line }` の一覧にする。形の違う id は捨てる。同じ id は最初の 1 つだけ */
export function pickupRefsOf(ids: string[]): { path: string; line: number }[] {
  const seen = new Set<string>()
  const refs: { path: string; line: number }[] = []
  for (const id of ids) {
    const ref = parseTaskKey(id)
    if (!ref) continue
    const key = `${ref.path}#${ref.line}`
    if (seen.has(key)) continue
    seen.add(key)
    refs.push(ref)
  }
  return refs
}

/** 行（0 始まり）の持ち主: その行が見出しなら `{ heading: <index> }`、項目（タスク・リスト）なら `{ item: <id> }`、どちらでもなければ null。見出しを先に見る */
export function pickupOwnerAt(doc: MdDocument, line: number): MetaOwner | null {
  const heading = doc.headings.find((h) => h.line === line)
  if (heading) return { heading: heading.index }
  const item = doc.items.find((i) => i.line === line && (i.role === 'task' || i.role === 'item'))
  return item ? { item: item.id } : null
}
