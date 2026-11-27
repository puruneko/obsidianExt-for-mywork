// エディタの右クリックのメニューに足す項目を、行の中身から決める（Obsidian に触れない。単体テストする）。
// 項目の並びと言葉は doc-20 の 1.3。実際にメニューへ出すのは src/obsidian/commands.ts。
import { KIND_IDS, KINDS, STATE_IDS, STATES, stateLabel, type KindId, type StateId } from 'mywork-design-tokens'
import { itemAtLine, type MdDocument } from 'mywork-md-parser'

/** 項目を選んだときにすること */
export type MenuAction =
  | { type: 'suggest' } // 候補を開く（TASK-74。openSuggestAtCursor）
  | { type: 'panel' }
  | { type: 'setKind'; kind: KindId }
  | { type: 'setState'; state: StateId }
  | { type: 'addNotify' } // 通知を追加（M14 で TASK-56 の変えること 1 を先に入れた）
  | { type: 'addReminderTask' } // リマインドタスクを追加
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

/**
 * line（0 始まり）の行で出す右クリックの項目。行がなければ空の配列。どの行でも先頭は「候補を開く」。
 * - タスク：プロパティ・種類 ▸（7 つ）・状態 ▸（7 つ）。終わっていなければ通知を追加・リマインドタスクを追加。##会議 なら会議メモを作る
 * - ふつうの項目：プロパティ
 * - わからない の行：解決にする
 * - 見出し：プロパティ。見出し 1 なら自分のファイルにする。閉じた見出しならしまう
 * - 空白の行：テンプレートを入れる
 */
export function menuEntriesForLine(doc: MdDocument, line: number): MenuEntry[] {
  if (!doc.lines[line]) return []
  // どの行にも、先頭に「候補を開く」を 1 つ足す（TASK-74。Ctrl+右クリックと同じ動き）
  return [{ label: '候補を開く', action: { type: 'suggest' } }, ...lineSpecificEntries(doc, line)]
}

/** 行の中身に合わせた項目（「候補を開く」は含まない） */
function lineSpecificEntries(doc: MdDocument, line: number): MenuEntry[] {
  const info = doc.lines[line]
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
    // 終わっていないタスクには、種類に関係なく通知の 2 つを出す
    if (item.state === null || !STATES[item.state].closed) {
      entries.push({ label: '通知を追加', action: { type: 'addNotify' } })
      entries.push({ label: 'リマインドタスクを追加', action: { type: 'addReminderTask' } })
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

/**
 * line（0 始まり）の行に、通知の 2 つ（通知を追加・リマインドタスクを追加）を使えるか。
 * - 'task'：終わっていないタスク（右クリックの項目と同じ条件）
 * - 'closed'：完了・中止のタスク（右クリックには出さない。コマンドでも足さない。TASK-56 のレビュー-001）
 * - 'none'：タスクでない行
 */
export function notifyTargetAt(doc: MdDocument, line: number): 'task' | 'closed' | 'none' {
  const item = itemAtLine(doc, line)
  if (item?.role !== 'task') return 'none'
  return item.state !== null && STATES[item.state].closed ? 'closed' : 'task'
}
