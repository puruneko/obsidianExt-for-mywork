import { MarkdownView, Notice, type Editor, type Menu, type MenuItem } from 'obsidian'
import type { EditorView } from '@codemirror/view'
import { setKind } from 'mywork-md-parser'
import { addNotifyAtCursor, addReminderTaskAtCursor, applyTextChanges, docField, openPropertyPanel, openSuggestAtCursor, resolveUnknownAt, setStateCommand } from 'mywork-md-editor'
import { EDITOR_COMMANDS } from './editor-commands'
import { commandTarget } from './nested-keys'
import { COMMAND_DEFS } from '../bridge/commands'
import { planNormalizeAll } from '../features/normalize'
import { planMemo } from '../features/capture'
import { openCapture } from './modals/capture'
import { NormalizeModal } from './modals/normalize'
import { VIEW_TYPE_CALENDAR } from './views/CalendarView'
import { VIEW_TYPE_KANBAN } from './views/KanbanView'
import { VIEW_TYPE_GANTT } from './views/GanttView'
import { menuEntriesForLine, notifyTargetAt, type MenuAction, type MenuEntry } from '../bridge/menu'
import { insertTemplate, pickTemplate, runNewProject } from './templates'
import { archiveProject, ownFile } from './shelf-ops'
import { createMeetingNote, startMeeting } from './meeting'
import { openProjectJump } from './jump'
import { exportWeeklyReport } from './weekly'
import { FOLDER_KEYS } from '../features/folders'
import { changeFolder } from './modals/folder-field'
import type MyworkPlugin from '../main'

/** 中身がまだない機能の返事（それぞれの task で本物にする） */
const notReady = () => new Notice('準備中です')

/** 通知・リマインドタスクを、タスクの行でないところで使ったときの知らせ（画面の文字） */
const NOT_TASK_LINE = 'タスクの行で使ってください'
/** 通知・リマインドタスクを、終わったタスクで使ったときの知らせ（右クリックの項目と同じく出さない） */
const NOT_OPEN_TASK = '終わったタスクには使えません'

/**
 * 通知・リマインドタスクを、カーソルのタスクに足す（右クリックの項目と同じ条件）。
 * タスクでない行・終わったタスクでは、足さずに知らせるだけ。
 */
function runNotifyCommand(view: EditorView, add: (view: EditorView) => boolean): void {
  const doc = view.state.field(docField, false)
  const line = view.state.doc.lineAt(view.state.selection.main.head).number - 1
  const target = doc ? notifyTargetAt(doc, line) : 'none'
  if (target === 'closed') new Notice(NOT_OPEN_TASK)
  else if (target === 'none' || !add(view)) new Notice(NOT_TASK_LINE)
}

/** Obsidian の Editor の中の CodeMirror の EditorView（公開された型にはない） */
export function cmOf(editor: Editor): EditorView | null {
  return (editor as unknown as { cm?: EditorView }).cm ?? null
}


/** エディタの中だけで動き、プラグインの状態も使うコマンド */
const EDITOR_PLUGIN_COMMANDS: Record<string, (plugin: MyworkPlugin, view: EditorView) => void> = {
  // 一覧から選んで入れる（プリセットごとのコマンド「テンプレート：<名前>を入れる」は src/obsidian/templates.ts が足す）
  'insert-template': (plugin, view) => pickTemplate(plugin, view),
  // 案件を選び、見出しを選んで、カーソルの行に差し込みの囲みを入れる
  'insert-include': (plugin) => openProjectJump(plugin, 'insert'),
  // カーソルの行（空でなければ次の行）に ```memo の囲みを入れ、カーソルを中の空行に置く
  'insert-memo': (_plugin, view) => {
    const line = view.state.doc.lineAt(view.state.selection.main.head)
    const { change, cursor } = planMemo(line.from, line.text)
    view.dispatch({ changes: change, selection: { anchor: cursor }, scrollIntoView: true, userEvent: 'input.mywork.memo' })
  },
  // カーソルのタスクに、通知（@通知）・リマインドタスクを足す（右クリックの項目と同じ）。タスクの行でなければ知らせるだけ
  'add-notify': (_plugin, view) => runNotifyCommand(view, addNotifyAtCursor),
  'add-reminder-task': (_plugin, view) => runNotifyCommand(view, addReminderTaskAtCursor),
  // ライブプレビューとソースモードを切り替える（Obsidian の「ソースモードの切り替え」editor:toggle-source と同じ動き）。
  // 編集の画面（view.getMode() が 'source'。ライブプレビューとソースモードの両方）だけ動き、読む画面では何もしない（質問-001 の A）
  'toggle-source-mode': (plugin) => {
    const view = plugin.app.workspace.getActiveViewOfType(MarkdownView)
    if (!view || view.getMode() !== 'source') return
    const state = view.getState()
    state.source = !state.source
    void view.leaf.setViewState({ type: 'markdown', state, active: true })
    plugin.app.workspace.requestSaveLayout()
  },
}

/** エディタに依らないコマンドのうち、中身があるもの */
const APP_COMMANDS: Record<string, (plugin: MyworkPlugin) => void> = {
  'new-project': (plugin) => runNewProject(plugin),
  'start-meeting': (plugin) => startMeeting(plugin),
  'quick-capture': (plugin) => openCapture(plugin),
  'export-weekly-report': (plugin) => void exportWeeklyReport(plugin),
  'change-meeting-folder': (plugin) => void changeFolder(plugin, FOLDER_KEYS.meeting),
  'change-weekly-folder': (plugin) => void changeFolder(plugin, FOLDER_KEYS.weekly),
  'project-jump': (plugin) => openProjectJump(plugin, 'jump'),
  // 案件ボード：案件タブで開く。前に出ているときにもう一度で、タスク ⇄ 状況
  'open-board': (plugin) => void plugin.toggleBoard(),
  'open-dashboard': (plugin) => void plugin.openDashboard(),
  'open-inbox': (plugin) => void plugin.openDashboard('inbox'),
  'open-pickup': (plugin) => void plugin.openDashboard('pickup'),
  'open-calendar': (plugin) => void plugin.openViewType(VIEW_TYPE_CALENDAR),
  'open-kanban': (plugin) => void plugin.openViewType(VIEW_TYPE_KANBAN),
  'open-gantt': (plugin) => void plugin.openViewType(VIEW_TYPE_GANTT),
  'normalize-style': (plugin) => {
    // 索引の最新の状態から、古い書き方の候補を探す。なければ画面を開かない
    const plans = planNormalizeAll(plugin.index.index)
    if (plans.length === 0) new Notice('直すところはありません')
    else new NormalizeModal(plugin.app, plans).open()
  },
}

/**
 * コマンドの一覧（doc-20 の 1.3 の表）を登録する。既定のキーも付ける（Obsidian のホットキーで変えられる）。
 * この task で中身がないものは「準備中です」を出すだけ。
 */
export function registerCommands(plugin: MyworkPlugin): void {
  for (const def of COMMAND_DEFS) {
    const run = EDITOR_COMMANDS[def.id] ?? ((view: EditorView) => EDITOR_PLUGIN_COMMANDS[def.id]?.(plugin, view))
    const hasRun = def.id in EDITOR_COMMANDS || def.id in EDITOR_PLUGIN_COMMANDS
    const hotkeys = def.hotkey ? [{ modifiers: def.hotkey.modifiers, key: def.hotkey.key }] : undefined
    if (def.scope === 'editor') {
      plugin.addCommand({
        id: def.id,
        name: def.name,
        hotkeys,
        // エディタが開いているときだけ出す。中身のないもの（run なし）は押すと「準備中です」
        editorCheckCallback: (checking, editor) => {
          const cm = cmOf(editor)
          if (!cm) return false
          if (!checking) {
            if (hasRun) run(commandTarget(cm))
            else notReady()
          }
          return true
        },
      })
    } else {
      const action = APP_COMMANDS[def.id]
      plugin.addCommand({ id: def.id, name: def.name, hotkeys, callback: () => (action ? action(plugin) : notReady()) })
    }
  }
}

/** エディタの右クリックのメニューに、行の中身に合わせた項目を足す */
export function registerEditorMenu(plugin: MyworkPlugin): void {
  plugin.registerEvent(
    plugin.app.workspace.on('editor-menu', (menu, editor) => {
      const cm = cmOf(editor)
      if (!cm) return
      const doc = cm.state.field(docField, false)
      if (!doc) return
      const line = cm.state.doc.lineAt(cm.state.selection.main.head).number - 1
      const entries = menuEntriesForLine(doc, line)
      if (entries.length === 0) return
      menu.addSeparator()
      for (const entry of entries) addEntry(plugin, menu, withTemplates(plugin, entry), cm, line)
    }),
  )
}

/** 「テンプレートを入れる」の項目に、テンプレートの名前の子を付ける（プリセット 5 つ＋テンプレートのフォルダの md） */
function withTemplates(plugin: MyworkPlugin, entry: MenuEntry): MenuEntry {
  if (entry.action?.type !== 'template' || entry.action.name !== undefined) return entry
  return {
    label: entry.label,
    children: plugin.templates.entries.map((t) => ({ label: t.name, action: { type: 'template', name: t.name } as MenuAction })),
  }
}

/** 項目（子があれば子のメニュー）を Obsidian のメニューに足す */
function addEntry(plugin: MyworkPlugin, menu: Menu, entry: MenuEntry, cm: EditorView, line: number): void {
  menu.addItem((item: MenuItem) => {
    item.setTitle(entry.label)
    if (entry.children) {
      // setSubmenu は Obsidian の型定義にはないが、実機にある（子のメニューを開く）
      const sub = (item as unknown as { setSubmenu(): Menu }).setSubmenu()
      for (const child of entry.children) addEntry(plugin, sub, child, cm, line)
    } else if (entry.action) {
      const action = entry.action
      item.onClick(() => runMenuAction(plugin, action, cm, line))
    }
  })
}

/** 右クリックの項目を選んだときにすること */
function runMenuAction(plugin: MyworkPlugin, action: MenuAction, cm: EditorView, line: number): void {
  switch (action.type) {
    case 'suggest':
      // 右クリックした行にカーソルがある（Obsidian が動かす）。選択範囲・候補 0 件のときは何も開かない（部品の動き）
      openSuggestAtCursor(cm)
      break
    case 'panel':
      openPropertyPanel(cm, line)
      break
    case 'setKind': {
      const doc = cm.state.field(docField)
      const item = doc.items.find((i) => i.line === line)
      if (item) applyTextChanges(cm, setKind(doc, item.id, action.kind), 'input.mywork.kind')
      break
    }
    case 'setState':
      setStateCommand(action.state)(cm)
      break
    case 'addNotify':
      addNotifyAtCursor(cm)
      break
    case 'addReminderTask':
      addReminderTaskAtCursor(cm)
      break
    case 'resolveUnknown':
      resolveUnknownAt(cm, line)
      break
    case 'template': {
      const entry = plugin.templates.entries.find((t) => t.name === action.name)
      if (entry) void insertTemplate(plugin, cm, entry)
      break
    }
    case 'closeProject':
      void archiveProject(plugin, plugin.host.getPath(cm.state), line)
      break
    case 'ownFile':
      void ownFile(plugin, plugin.host.getPath(cm.state), line)
      break
    case 'meetingMemo':
      void createMeetingNote(plugin, plugin.host.getPath(cm.state), line)
      break
    default:
      notReady()
  }
}
