import { MarkdownView, Plugin, type WorkspaceLeaf } from 'obsidian'
import { Prec } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import type { TextChange } from 'mywork-md-parser'
import { myworkEditor } from 'mywork-md-editor'
import { ObsidianEditorHost } from './obsidian/editor-host'
import { registerCommands, registerEditorMenu } from './obsidian/commands'
import { registerStatusBar } from './obsidian/statusbar'
import { registerPaste } from './obsidian/paste'
import { registerNotifier } from './obsidian/notifier'
import { Templates } from './obsidian/templates'
import { shelfNotice } from './obsidian/shelf-notice'
import { MyworkDashboardView, VIEW_TYPE_DASHBOARD } from './obsidian/views/DashboardView'
import { MyworkCalendarView, VIEW_TYPE_CALENDAR } from './obsidian/views/CalendarView'
import { MyworkKanbanView, VIEW_TYPE_KANBAN } from './obsidian/views/KanbanView'
import { MyworkGanttView, VIEW_TYPE_GANTT } from './obsidian/views/GanttView'
import type { Tab } from 'svelte-dashboard-lib'
import { VIEWS } from './views'
import { mergeSettings, type MyworkSettings } from './settings/settings'
import { Memory } from './settings/memory'
import { IndexService } from './obsidian/index-service'
import { applyToFile } from './obsidian/apply'
import type { PluginData } from './types'

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

/** プラグインの入口。onload：設定 → 索引。エディタ・ビュー・コマンドなどは TASK-3 以降で足す */
export default class MyworkPlugin extends Plugin {
  // Obsidian の Plugin が持つ settings に、自分の型を付ける（obsidian.d.ts の説明どおり）
  declare settings: MyworkSettings
  index!: IndexService
  memory!: Memory
  host!: ObsidianEditorHost
  /** テンプレートの一覧（プリセット 5 つ＋設定のテンプレートのフォルダの md）。コマンドも足し直す */
  templates!: Templates
  /** カレンダーの右クリックで最後に写した md の文字（貼ったときの字下げ合わせに使う） */
  lastClip: string | null = null
  /** 最後に Markdown のエディタでカーソルがあった場所（ガントが、カーソルのある案件を出すために使う。行は 0 始まり） */
  cursor: { path: string; line: number } | null = null
  private readonly cursorListeners = new Set<() => void>()
  private remember: Record<string, unknown> = {}
  private notified: Record<string, string> = {}

  async onload() {
    // ビューの部品をバンドルに入れる（使うのは TASK-5・7）。Svelte が 1 つになることを確かめるため
    void VIEWS

    const data: unknown = await this.loadData()
    const saved = isRecord(data) ? data : {}
    const { settings, errors } = mergeSettings(saved.settings)
    this.settings = settings
    for (const e of errors) console.warn(`mywork: 設定を読めなかった項目（既定のまま）: ${e}`)
    this.remember = isRecord(saved.remember) ? saved.remember : {}
    this.notified = isRecord(saved.notified) ? (saved.notified as Record<string, string>) : {}
    this.memory = new Memory(this.remember, () => void this.saveAll())

    this.index = new IndexService(this.app, () => this.settings)
    await this.index.loadAll()
    this.index.watch()

    // 書く画面の部品を、Obsidian のエディタ（ライブプレビュー）に登録する
    this.host = new ObsidianEditorHost(this)
    // Obsidian のライブプレビューの飾りより先に効かせる。状態の箱が Obsidian のチェックボックスに負けないのは、
    // 優先（Prec）ではなく、箱を [c] の置き換えにしない部品の作り（markdownEditor の TASK-26）による。
    // Obsidian のチェックボックスは src/styles.css で隠す。
    this.registerEditorExtension(Prec.highest(myworkEditor(this.host)))
    // 棚の最初の行の上の「開いている案件 n 件 ・ 分ける」（docField を読むので、上の部品より後に登録する）
    this.registerEditorExtension(shelfNotice(this))
    this.registerView(VIEW_TYPE_DASHBOARD, (leaf) => new MyworkDashboardView(leaf, this))
    this.registerView(VIEW_TYPE_CALENDAR, (leaf) => new MyworkCalendarView(leaf, this))
    this.registerView(VIEW_TYPE_KANBAN, (leaf) => new MyworkKanbanView(leaf, this))
    this.registerView(VIEW_TYPE_GANTT, (leaf) => new MyworkGanttView(leaf, this))
    this.trackCursor()
    this.templates = new Templates(this)
    registerCommands(this)
    this.templates.watch()
    registerEditorMenu(this)
    registerStatusBar(this)
    registerPaste(this)
    registerNotifier(this)
    this.exposeTestHooks()

    console.log('mywork: loaded')
  }

  onunload() {
    this.index?.unwatch()
    delete (window as unknown as { __mywork?: unknown }).__mywork
  }

  /**
   * Obsidian 実機の E2E 用に、開いているエディタごとの host.getPath(state) を window.__mywork.paths() で見せる。
   * 画面の機能ではなく、確かめのための読み取り専用の入口。
   */
  private exposeTestHooks(): void {
    ;(window as unknown as { __mywork: unknown }).__mywork = {
      paths: (): string[] =>
        this.app.workspace.getLeavesOfType('markdown').flatMap((leaf) => {
          const view = leaf.view
          const cm = view instanceof MarkdownView ? (view.editor as unknown as { cm?: EditorView }).cm : undefined
          return cm ? [this.host.getPath(cm.state)] : []
        }),
    }
  }

  /** カーソルが動いたときの知らせを受ける。戻り値で受けるのをやめる */
  onCursor(cb: () => void): () => void {
    this.cursorListeners.add(cb)
    return () => this.cursorListeners.delete(cb)
  }

  private setCursor(path: string, line: number): void {
    if (this.cursor?.path === path && this.cursor.line === line) return
    this.cursor = { path, line }
    for (const cb of this.cursorListeners) cb()
  }

  /** Markdown のエディタのカーソルの場所を覚える（文字の変更・カーソルの移動・開いているタブの切り替えのとき） */
  private trackCursor(): void {
    this.registerEditorExtension(
      EditorView.updateListener.of((update) => {
        if (!update.selectionSet && !update.docChanged) return
        const path = this.host.getPath(update.state)
        if (path) this.setCursor(path, update.state.doc.lineAt(update.state.selection.main.head).number - 1)
      }),
    )
    this.registerEvent(
      this.app.workspace.on('active-leaf-change', (leaf) => {
        const view = leaf?.view
        if (view instanceof MarkdownView && view.file) this.setCursor(view.file.path, view.editor.getCursor().line)
      }),
    )
  }

  /** 知らせたリマインドの記録（id → 実施日時） */
  getNotified(): Record<string, string> {
    return this.notified
  }

  /** 知らせた記録を置き換えて、プラグインのデータに保存する */
  async setNotified(notified: Record<string, string>): Promise<void> {
    this.notified = notified
    await this.saveAll()
  }

  /** 設定・覚えておく値・通知の記録を、プラグインのデータにまとめて保存する */
  async saveAll(): Promise<void> {
    const data: PluginData = { settings: this.settings, remember: this.remember, notified: this.notified }
    await this.saveData(data)
  }

  /** ダッシュボードを開く（開いていればそのタブへ）。tab を渡すと、そのタブにする */
  async openDashboard(tab?: Tab): Promise<void> {
    const leaf = await this.openViewType(VIEW_TYPE_DASHBOARD)
    if (tab && leaf.view instanceof MyworkDashboardView) leaf.view.showTab(tab)
  }

  /** 見るためのビューを開く（開いていれば、そのタブを前に出す）。なければ新しいタブに開く */
  async openViewType(type: string): Promise<WorkspaceLeaf> {
    const existing = this.app.workspace.getLeavesOfType(type)[0]
    const leaf = existing ?? this.app.workspace.getLeaf('tab')
    if (!existing) await leaf.setViewState({ type, active: true })
    await this.app.workspace.revealLeaf(leaf)
    this.app.workspace.setActiveLeaf(leaf, { focus: true })
    return leaf
  }

  /**
   * Alt+B：案件ボードを開く。すでに案件ボードが前に出ているときは、もう一度で タスク ⇄ 状況 を切り替える。
   */
  async toggleBoard(): Promise<void> {
    const existing = this.app.workspace.getLeavesOfType(VIEW_TYPE_DASHBOARD)[0]
    const view = existing?.view
    const showing = view instanceof MyworkDashboardView && this.app.workspace.getActiveViewOfType(MyworkDashboardView) === view
    if (showing && view.tab === 'board') view.toggleBoardMode()
    else await this.openDashboard('board')
  }

  /** md への書き換えの入口（開いていればエディタに当てて Ctrl+Z で戻せる） */
  applyToFile(path: string, changes: TextChange[]): Promise<boolean> {
    return applyToFile(this.app, path, changes)
  }
}
