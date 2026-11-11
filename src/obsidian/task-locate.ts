import { Notice, type App } from 'obsidian'
import { itemAtLine, parseDocument, type ItemNode, type MdDocument, type VaultIndex } from 'mywork-md-parser'
import { readCurrentText } from './apply'

export interface LocatedTask {
  path: string
  /** 書き換えの位置の元になる、いまの文字の文書モデル（開いていれば、エディタの文字） */
  doc: MdDocument
  item: ItemNode
}

/** `<パス>#<行>` の id を、パスと行に分ける（パスに # があっても、最後の # から後ろを行とする） */
export function parseTaskKey(id: string): { path: string; line: number } | null {
  const i = id.lastIndexOf('#')
  if (i <= 0) return null
  const line = Number(id.slice(i + 1))
  return Number.isInteger(line) && line >= 0 ? { path: id.slice(0, i), line } : null
}

/**
 * id のタスクを、いまの文字の中で探す（doc-21 の 3.4）。
 * 索引の行の題と、いまの行の題が違えば（行がずれた）、同じファイルで同じ題のタスクを探し直す。
 * 見つからなければ Notice「タスクが見つかりませんでした」を出して null。
 */
export async function locateTask(app: App, index: VaultIndex, id: string): Promise<LocatedTask | null> {
  const key = parseTaskKey(id)
  if (key) {
    const title = itemAtLine(index.doc(key.path) ?? emptyDoc, key.line)?.title
    const text = await readCurrentText(app, key.path)
    if (text !== null && title !== undefined) {
      const doc = parseDocument(text, key.path)
      const at = itemAtLine(doc, key.line)
      const item = at && at.title === title ? at : doc.items.find((i) => i.role === 'task' && i.title === title)
      if (item) return { path: key.path, doc, item }
    }
  }
  new Notice('タスクが見つかりませんでした')
  return null
}

const emptyDoc = parseDocument('', '')
