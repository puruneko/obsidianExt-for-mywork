// ロックされた予定の判定（TASK-31・doc-21 の 3 章）。Obsidian に触れない。
import { isEventLocked, itemAtLine, type MdDocument } from 'mywork-md-parser'

/** ロックの予定の日付を、機能から書き換えようとしたときの知らせ */
export const MSG_LOCKED = 'ロックされている予定です。動かすときは、右クリックでロックを外してください'

/**
 * line の項目（なければ、その行の会議メモの見出し）がロックか。
 * 日付を機能から書く前の判定は、この関数 1 つだけを使う（ほかで @EVENT_LOCK を調べない）。
 */
export function lockedAt(doc: MdDocument, line: number): boolean {
  const item = itemAtLine(doc, line)
  if (item) return isEventLocked(item)
  const heading = doc.headings.find((h) => h.line === line)
  return heading ? isEventLocked(heading) : false
}
