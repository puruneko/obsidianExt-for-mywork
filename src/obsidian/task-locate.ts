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

/**
 * path の line（項目の行か、見出しの行）を、いまの文字の中で探す。行の題が索引の行の題と違えば（行がずれた）、
 * 同じファイルで同じ題の項目（タスク・予定の行・見出し 1）を探し直す。見つからなければ null（Notice は呼ぶ側）。
 * 会議メモの見出し 1 の予定（id が見出しの行）にも使う。
 */
export async function locateLine(
  app: App,
  index: VaultIndex,
  path: string,
  line: number,
): Promise<{ doc: MdDocument; line: number } | null> {
  const old = index.doc(path)
  if (!old) return null
  const titleOf = (doc: MdDocument, l: number): string | undefined =>
    itemAtLine(doc, l)?.title ?? doc.headings.find((h) => h.line === l)?.title
  const title = titleOf(old, line)
  const text = await readCurrentText(app, path)
  if (title === undefined || text === null) return null
  const doc = parseDocument(text, path)
  if (titleOf(doc, line) === title) return { doc, line }
  const moved =
    doc.items.find((i) => (i.role === 'task' || i.isEntry) && i.title === title)?.line ??
    doc.headings.find((h) => h.level === 1 && h.title === title)?.line
  return moved === undefined ? null : { doc, line: moved }
}
