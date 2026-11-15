import { Notice, type App } from 'obsidian'
import { itemAtLine, setEventLock, type VaultIndex } from 'mywork-md-parser'
import { MSG_NOT_FOUND } from '../bridge/calendar'
import { applyToFile } from './apply'
import { locateLine } from './task-locate'

/**
 * ロックの付け外し（TASK-30・TASK-33）：元の行の @EVENT_LOCK を、markdownParser の setEventLock で書く。
 * 項目なら項目に、会議メモ（見出し 1）なら見出しに付ける。カレンダーとガントで同じ処理を使う。
 */
export async function setLockAt(app: App, index: VaultIndex, path: string, line: number, locked: boolean): Promise<void> {
  const found = await locateLine(app, index, path, line)
  if (!found) return void new Notice(MSG_NOT_FOUND)
  const item = itemAtLine(found.doc, found.line)
  const heading = found.doc.headings.find((h) => h.line === found.line && h.level === 1 && h.kind === 'meeting')
  const owner = item && (item.role === 'task' || item.isEntry) ? { item: item.id } : heading ? { heading: heading.index } : null
  if (!owner) return void new Notice(MSG_NOT_FOUND)
  await applyToFile(app, path, setEventLock(found.doc, owner, locked))
}
