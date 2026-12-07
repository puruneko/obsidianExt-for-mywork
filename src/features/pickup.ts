import type { MdDocument, MetaOwner } from 'mywork-md-parser'
import { parseTaskKey } from '../bridge/dashboard'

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
