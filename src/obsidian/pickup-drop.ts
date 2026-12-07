import { Notice } from 'obsidian'
import { nextPickupOrder, parseDocument } from 'mywork-md-parser'
import { MSG_ADDED_PICKUP, MSG_NO_DRAG_PICKUP, decidePickupDrop } from '../features/pickup'
import type MyworkPlugin from '../main'
import { applyToFile, readCurrentText } from './apply'

/**
 * ダッシュボードのタブ「ピックアップ」にエディタの文字が落とされたとき（onPickupDrop。TASK-138）。
 * 覚えたドラッグの行の持ち主に @pickup を 1 回の変更で書く（開いていれば Ctrl+Z 1 回で戻る）。
 * 日時ヘルパーは開かない・エディタを前に出さない・選択を動かさない。
 */
export async function handlePickupDrop(plugin: MyworkPlugin): Promise<void> {
  const mem = plugin.dragMemory.get()
  if (!mem) {
    new Notice(MSG_NO_DRAG_PICKUP)
    return
  }
  const text = await readCurrentText(plugin.app, mem.path)
  if (text === null) {
    new Notice(MSG_NO_DRAG_PICKUP)
    return
  }
  // 選んだ文字がまだ同じ場所にあれば、その位置の行を使う（ドラッグのあとに編集されていたら、覚えた行のまま）
  const unchanged = mem.to <= text.length && mem.from <= mem.to && text.slice(mem.from, mem.to) === mem.text
  const line = unchanged ? text.slice(0, mem.from).split('\n').length - 1 : mem.line
  const doc = parseDocument(text, mem.path)
  const decision = decidePickupDrop(mem, doc, line, nextPickupOrder(plugin.index.index))
  if (decision.type === 'notice') {
    new Notice(decision.message)
    return
  }
  await applyToFile(plugin.app, mem.path, decision.changes)
  new Notice(MSG_ADDED_PICKUP, 2000)
}
