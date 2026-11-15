// エディタの右クリックのメニューに足す項目を、行の中身から決める（Obsidian に触れない。単体テストする）。
// 項目の並びと言葉は doc-20 の 1.3。実際にメニューへ出すのは src/obsidian/commands.ts。
import { KIND_IDS, KINDS, STATE_IDS, stateLabel, type KindId, type StateId } from 'mywork-design-tokens'
import { itemAtLine, type MdDocument, type RequestButton } from 'mywork-md-parser'

/** 項目を選んだときにすること */
export type MenuAction =
  | { type: 'panel' }
  | { type: 'setKind'; kind: KindId }
  | { type: 'setState'; state: StateId }
  | { type: 'request'; button: RequestButton }
  | { type: 'resolveUnknown' }
  | { type: 'meetingMemo' } // TASK-14
  | { type: 'template'; name?: string } // TASK-10（name なし：「テンプレートを入れる ▸」の親。name あり：その名前のテンプレートを入れる）
  | { type: 'closeProject' } // TASK-11（しまう）
  | { type: 'ownFile' } // TASK-11（自分のファイルにする）

export interface MenuEntry {
  label: string
  /** 子（「種類 ▸」「状態 ▸」）があるときは action を持たない */
  action?: MenuAction
  children?: MenuEntry[]
}

/** 依頼のボタン（行によっては 4 つとも出す）。言葉は doc-20 の 1.3 */
const REQUEST_BUTTONS: { button: RequestButton; label: string }[] = [
  { button: 'requested', label: '依頼した' },
  { button: 'nudged', label: '催促した' },
  { button: 'replied', label: '返事あり' },
  { button: 'received', label: '受け取った' },
]

/**
 * line（0 始まり）の行で出す右クリックの項目。出す項目がなければ空の配列。
 * - タスク：プロパティ・種類 ▸（7 つ）・状態 ▸（7 つ）。##依頼 なら依頼のボタン 4 つ。##会議 なら会議メモを作る
 * - ふつうの項目：プロパティ
 * - わからない の行：解決にする
 * - 見出し：プロパティ。見出し 1 なら自分のファイルにする。閉じた見出しならしまう
 * - 空白の行：テンプレートを入れる
 */
export function menuEntriesForLine(doc: MdDocument, line: number): MenuEntry[] {
  const info = doc.lines[line]
  if (!info) return []
  const entries: MenuEntry[] = []

  const item = itemAtLine(doc, line)
  if (item?.role === 'unknown') {
    return [{ label: '解決にする', action: { type: 'resolveUnknown' } }]
  }
  if (item?.role === 'task') {
    entries.push({ label: 'プロパティ', action: { type: 'panel' } })
    entries.push({
      label: '種類',
      children: KIND_IDS.map((kind) => ({ label: KINDS[kind].label, action: { type: 'setKind', kind } as MenuAction })),
    })
    entries.push({
      label: '状態',
      children: STATE_IDS.map((state) => ({
        label: stateLabel(state, item.kind),
        action: { type: 'setState', state } as MenuAction,
      })),
    })
    if (item.kind === 'request') {
      for (const b of REQUEST_BUTTONS) entries.push({ label: b.label, action: { type: 'request', button: b.button } })
    }
    if (item.kind === 'meeting') entries.push({ label: '会議メモを作る', action: { type: 'meetingMemo' } })
    return entries
  }
  if (item?.role === 'item') {
    return [{ label: 'プロパティ', action: { type: 'panel' } }]
  }

  const heading = doc.headings.find((h) => h.line === line)
  if (heading) {
    entries.push({ label: 'プロパティ', action: { type: 'panel' } })
    if (heading.level === 1) {
      if (heading.closed) entries.push({ label: 'しまう', action: { type: 'closeProject' } })
      entries.push({ label: '自分のファイルにする', action: { type: 'ownFile' } })
    }
    return entries
  }

  if (info.text.trim() === '') {
    return [{ label: 'テンプレートを入れる', action: { type: 'template' } }]
  }
  return []
}
