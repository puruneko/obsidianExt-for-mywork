// コマンドの一覧と既定のキー（doc-20 の 1.3 の表）。Obsidian に触れない。単体テストする。
// 実際の登録は src/obsidian/commands.ts。コマンドの一覧には、Obsidian が名前の前に「mywork: 」を付けて出す。

export interface HotkeySpec {
  /** Obsidian の修飾キーの名前（Alt・Shift・Ctrl・Mod） */
  modifiers: ('Alt' | 'Shift' | 'Ctrl' | 'Mod')[]
  /** KeyboardEvent.key（小文字） */
  key: string
}

export interface CommandDef {
  id: string
  /** 表の「コマンドの名前」（接頭辞の mywork: は付けない） */
  name: string
  hotkey?: HotkeySpec
  /** editor：エディタが開いているときだけ動く。app：どこでも動く */
  scope: 'editor' | 'app'
}

const alt = (key: string, extra: HotkeySpec['modifiers'] = []): HotkeySpec => ({ modifiers: ['Alt', ...extra], key })

/** doc-20 の 1.3 の表のすべて（表の順） */
export const COMMAND_DEFS: readonly CommandDef[] = [
  { id: 'open-property-panel', name: 'プロパティパネルを開く', hotkey: alt('p'), scope: 'editor' },
  { id: 'open-board', name: '案件ボードを開く（もう一度で状況）', hotkey: alt('b'), scope: 'app' },
  { id: 'project-jump', name: '案件へジャンプ', hotkey: alt('j'), scope: 'app' },
  { id: 'start-meeting', name: '会議を始める', hotkey: alt('m'), scope: 'app' },
  { id: 'toggle-list-task', name: 'リストとタスクを切り替える', hotkey: alt('t'), scope: 'editor' },
  { id: 'lens-all', name: '表示：全部', hotkey: alt('1'), scope: 'editor' },
  { id: 'lens-headings', name: '表示：見出しだけ', hotkey: alt('2'), scope: 'editor' },
  { id: 'lens-tasks', name: '表示：タスクだけ', hotkey: alt('3'), scope: 'editor' },
  { id: 'lens-focus', name: '表示：いまのタスク', hotkey: alt('4'), scope: 'editor' },
  { id: 'state-next', name: '状態を次へ', hotkey: alt('s'), scope: 'editor' },
  { id: 'state-prev', name: '状態を前へ', hotkey: alt('s', ['Shift']), scope: 'editor' },
  { id: 'cycle-check', name: '完了を切り替える（完了 ↔ まだ）', hotkey: alt('q'), scope: 'editor' },
  // キーの値は ' '（押した Space の KeyboardEvent.key。Obsidian の本体は 'Space' では一致しない。app.js で確かめた）
  // TASK-73（要望 2026-11-25）：候補 Ctrl+Space・補助 Ctrl+Shift+Space・ソースモード Ctrl+Q。Alt+K・Ctrl+Alt+Space は外した
  { id: 'open-helper', name: 'カーソルの場所の補助を開く（日付・プロパティ）', hotkey: { modifiers: ['Ctrl', 'Shift'], key: ' ' }, scope: 'editor' },
  { id: 'open-suggest', name: 'カーソルの場所の候補を開く', hotkey: { modifiers: ['Ctrl'], key: ' ' }, scope: 'editor' },
  { id: 'toggle-source-mode', name: 'ライブプレビューとソースモードを切り替える', hotkey: { modifiers: ['Ctrl'], key: 'q' }, scope: 'editor' },
  { id: 'toggle-meta-lines', name: 'メタ行を開く・たたむ', hotkey: { modifiers: ['Ctrl', 'Shift'], key: 'm' }, scope: 'editor' },
  { id: 'new-project', name: '新しい案件を作成', scope: 'app' },
  { id: 'insert-template', name: 'テンプレート：<名前>を入れる', scope: 'editor' },
  { id: 'insert-include', name: '案件を差し込む', scope: 'editor' },
  { id: 'quick-capture', name: 'すばやく書き留める', scope: 'app' },
  { id: 'normalize-style', name: '書き方をそろえる', scope: 'app' },
  { id: 'insert-memo', name: 'メモ帳を入れる', scope: 'editor' },
  // タスクの行で使う（右クリックの「通知を追加」「リマインドタスクを追加」と同じ動き。キーは付けない）
  { id: 'add-notify', name: '通知を追加', scope: 'editor' },
  { id: 'add-reminder-task', name: 'リマインドタスクを追加', scope: 'editor' },
  { id: 'open-calendar', name: 'カレンダーを開く', scope: 'app' },
  { id: 'open-gantt', name: 'ガントを開く', scope: 'app' },
  { id: 'open-kanban', name: 'かんばんを開く', scope: 'app' },
  { id: 'open-dashboard', name: 'ダッシュボードを開く', scope: 'app' },
  { id: 'open-inbox', name: '通知の一覧を開く', scope: 'app' },
  { id: 'open-pickup', name: 'ピックアップの一覧を開く', scope: 'app' },
  { id: 'export-weekly-report', name: '週報を書き出す', scope: 'app' },
  { id: 'change-meeting-folder', name: '会議メモを置くフォルダを変える', scope: 'app' },
  { id: 'change-weekly-folder', name: '週報を置くフォルダを変える', scope: 'app' },
  { id: 'import-ics-now', name: 'ICS を今すぐ読む', scope: 'app' },
]

/** キーの組を比べるための文字（修飾キーを並べ替え、Mod は Ctrl として扱う。例 "Alt+Shift+s"） */
export function hotkeyId(h: HotkeySpec): string {
  const mods = [...new Set(h.modifiers.map((m) => (m === 'Mod' ? 'Ctrl' : m)))].sort()
  return [...mods, h.key.toLowerCase()].join('+')
}
