import { MarkdownView, Plugin, TFile, type TAbstractFile, type WorkspaceLeaf } from 'obsidian'
import { Prec, Transaction, type Extension } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import type { TextChange } from 'mywork-md-parser'
import { myworkEditor, nestedEditorExtensions } from 'mywork-md-editor'
import { nestedKeymap } from './obsidian/nested-keys'
import { releaseActiveEditorGuard } from './obsidian/embedded-editor'
import { installEmbeddedCommandRouter } from './obsidian/embedded-commands'
import { planIncludeRename } from './features/include-rename'
import { syncOpenFiles } from './obsidian/shelf-ops'
import { ObsidianEditorHost } from './obsidian/editor-host'
import { registerCommands, registerEditorMenu } from './obsidian/commands'
import { registerEscape } from './obsidian/escape'
import { registerDragMemory } from './obsidian/external-drop'
import { DragMemoryStore } from './features/external-drop'
import { pruneRead, sanitizeRead, withAllRead, withRead } from './features/inbox'
import { registerStatusBar } from './obsidian/statusbar'
import { registerPaste } from './obsidian/paste'
import { registerNotifier } from './obsidian/notifier'
import { registerTaskQuery } from './obsidian/task-query'
import { MyworkSettingTab } from './obsidian/setting-tab'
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
  /** 埋め込みエディタにフォーカスがあるときのコマンドの差し替えを戻す関数（M96・TASK-152） */
  private restoreCommandRouter?: () => void
  /** テンプレートの一覧（プリセット 5 つ＋設定のテンプレートのフォルダの md）。コマンドも足し直す */
  templates!: Templates
  /** カレンダーの右クリックで最後に写した md の文字（貼ったときの字下げ合わせに使う） */
  lastClip: string | null = null
  /** エディタで選んだ文字のドラッグの記録（dragstart で入れ、dragend で消す。カレンダー・ガントへの落としが読む） */
  readonly dragMemory = new DragMemoryStore()
  /** 最後に Markdown のエディタでカーソルがあった場所（ガントが、カーソルのある案件を出すために使う。行は 0 始まり） */
  cursor: { path: string; line: number } | null = null
  private readonly cursorListeners = new Set<() => void>()
  private remember: Record<string, unknown> = {}
  private notified: Record<string, string> = {}
  /** 読んだ通知の記録（id → 通知の日時）。14 日より前は保存のたびに捨てる（TASK-118） */
  private notifyRead: Record<string, string> = {}
  /**
   * エディタの部品の入れ物。空の配列を先に登録し、中身はあとから入れる（TASK-63）。
   * 読み込みが途中で失敗したら、配列を空にして外す。Obsidian は、登録した配列の中身を失敗のあとも残すため。
   */
  private readonly editorParts: Extension[] = []

  /** コマンドの今のホットキー（利用者の設定があればそれ、なければ既定）。設定が空（外した）なら空の一覧 */
  hotkeysOf(id: string): Array<{ modifiers: string[]; key: string }> | null {
    const hm = (this.app as unknown as { hotkeyManager?: { getHotkeys?: (id: string) => unknown; getDefaultHotkeys?: (id: string) => unknown } }).hotkeyManager
    const full = `${this.manifest.id}:${id}`
    const custom = hm?.getHotkeys?.(full)
    const list = Array.isArray(custom) ? custom : hm?.getDefaultHotkeys?.(full)
    return Array.isArray(list) ? (list as Array<{ modifiers: string[]; key: string }>) : null
  }

  async onload() {
    try {
      await this.loadPlugin()
    } catch (e) {
      // 順番が大事：部品を空にしてから外す（deactivate・unload で、登録したものを全部片付ける）。
      // 片付けの途中で例外が出ても、元の例外 e を隠さないように、片付けは try で包んで記録だけ残す。
      try {
        this.editorParts.length = 0
        this.host?.deactivate()
        this.unload()
      } catch (cleanupError) {
        console.error('mywork: 片付けに失敗しました', cleanupError)
      }
      // 片付けが途中で止まると、外れた部品の反映（unregisterEditorExtension の中の updateOptions）が呼ばれない。
      // 空にした部品をエディタに反映させるため、ここでもう一度呼ぶ（これも例外で元の例外を隠さないように包む）
      try {
        this.app.workspace.updateOptions()
      } catch (refreshError) {
        console.error('mywork: 部品の反映に失敗しました', refreshError)
      }
      console.error('mywork: 読み込みに失敗しました', e)
      throw e
    }
  }

  private async loadPlugin(): Promise<void> {
    // ビューの部品をバンドルに入れる（使うのは TASK-5・7）。Svelte が 1 つになることを確かめるため
    void VIEWS

    // 空の配列を先に登録する（この時点では中身がないので、あとで入れ直しても例外にならず、片付けが必ず予約される）
    this.registerEditorExtension(this.editorParts)

    const data: unknown = await this.loadData()
    const saved = isRecord(data) ? data : {}
    const { settings, errors, migrated } = mergeSettings(saved.settings)
    this.settings = settings
    for (const e of errors) console.warn(`mywork: 設定を読めなかった項目（既定のまま）: ${e}`)
    this.remember = isRecord(saved.remember) ? saved.remember : {}
    this.notified = isRecord(saved.notified) ? (saved.notified as Record<string, string>) : {}
    this.notifyRead = sanitizeRead(saved.notifyRead)
    this.memory = new Memory(this.remember, () => void this.saveAll())
    // 並びの既定の移行（TASK-71）をしたら、1 回だけ保存する（次からは migrated が false になる）
    if (migrated) void this.saveAll()

    this.index = new IndexService(this.app, () => this.settings)
    await this.index.loadAll()
    this.index.watch()
    // ファイルの名前が変わったら、差し込みの囲みの中のリンクを新しい名前に直す（この時点では、索引はまだ古い名前のまま）
    this.registerEvent(this.app.vault.on('rename', (file, oldPath) => void this.followRename(file, oldPath)))

    // 書く画面の部品を、Obsidian のエディタ（ライブプレビュー）に登録する
    this.host = new ObsidianEditorHost(this)
    // Obsidian のライブプレビューの飾りより先に効かせる。状態の箱が Obsidian のチェックボックスに負けないのは、
    // 優先（Prec）ではなく、箱を [c] の置き換えにしない部品の作り（markdownEditor の TASK-26）による。
    // Obsidian のチェックボックスは src/styles.css で隠す。
    this.editorParts.push(Prec.highest(myworkEditor(this.host)))
    // 案件ファイルの最初の行の上の「開いている案件 n 件 ・ 分ける」（docField を読むので、上の部品より後に登録する）
    this.editorParts.push(shelfNotice(this))
    // 差し込みの中の小さなエディタには Obsidian のホットキーが届かないので、既定のキーを外のエディタ経由で渡す
    // キーは押すたびに Obsidian のホットキー設定を引くので、利用者が変えたキー（iPad が Ctrl+Space を奪うときの別のキーなど）に追従する
    this.editorParts.push(nestedEditorExtensions.of(nestedKeymap((id) => this.hotkeysOf(id))))
    this.registerView(VIEW_TYPE_DASHBOARD, (leaf) => new MyworkDashboardView(leaf, this))
    this.registerView(VIEW_TYPE_CALENDAR, (leaf) => new MyworkCalendarView(leaf, this))
    this.registerView(VIEW_TYPE_KANBAN, (leaf) => new MyworkKanbanView(leaf, this))
    this.registerView(VIEW_TYPE_GANTT, (leaf) => new MyworkGanttView(leaf, this))
    this.trackCursor()
    // 部品をすべて入れたあとで、Obsidian に反映させる（空の配列に中身が入るのは、ここから）
    this.app.workspace.updateOptions()
    // テストのための失敗の入口（実機の E2E・TASK-64 だけが使う。ふだんは何もしない）
    if ((window as unknown as { __myworkFailLoad?: boolean }).__myworkFailLoad) {
      throw new Error('mywork: テストのための失敗')
    }
    this.templates = new Templates(this)
    registerCommands(this)
    // 差し込みの中（埋め込みエディタ）にフォーカスがあるとき、ホットキーで動く Obsidian のエディタのコマンドを中に作用させる（M96・TASK-152）
    this.restoreCommandRouter = installEmbeddedCommandRouter((this.app as unknown as { commands?: unknown }).commands, () => document.activeElement)
    this.templates.watch()
    registerEditorMenu(this)
    registerEscape(this)
    registerDragMemory(this)
    registerStatusBar(this)
    registerPaste(this)
    registerNotifier(this)
    registerTaskQuery(this)
    this.addSettingTab(new MyworkSettingTab(this.app, this))
    this.exposeTestHooks()

    console.log('mywork: loaded')
  }

  onunload() {
    // 無効にする・読み込みに失敗したとき、エディタの部品は動きを止める（M18・TASK-63）
    this.host?.deactivate()
    this.index?.unwatch()
    releaseActiveEditorGuard(this.app?.workspace)
    this.restoreCommandRouter?.()
    this.restoreCommandRouter = undefined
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

  /**
   * md の名前の変更（Vault の rename）に、差し込みの囲みの中のリンクを追従させる（見出しの名前の変更には追従しない）。
   * md でないファイル・フォルダの名前の変更は何もしない（フォルダの中の md は、Obsidian がファイルごとに rename を知らせる）。
   * 書き直すファイルが開いていれば、applyToFile がそのエディタに当てる。
   */
  private async followRename(file: TAbstractFile, oldPath: string): Promise<void> {
    if (!(file instanceof TFile) || file.extension !== 'md' || !oldPath.endsWith('.md')) return
    syncOpenFiles(this)
    const plan = planIncludeRename(this.index.index, oldPath, file.path)
    if (plan.length === 0) return
    // 索引が新しい名前を取り込んでから書く（先に書くと、差し込みの枠が新しい名前を見つけられずに、エラーの表示になる）
    await this.waitUntilIndexed(file.path, 3000)
    for (const p of plan) await this.applyToFile(p.path, p.changes)
  }

  /** 索引にそのパスが入るまで待つ（最大 timeoutMs。入らなくても戻る） */
  private waitUntilIndexed(path: string, timeoutMs: number): Promise<void> {
    return new Promise((resolve) => {
      if (this.index.index.doc(path)) return resolve()
      let stop: (() => void) | null = null
      const done = () => {
        window.clearTimeout(timer)
        stop?.()
        resolve()
      }
      const timer = window.setTimeout(done, timeoutMs)
      stop = this.index.onChange(() => {
        if (this.index.index.doc(path)) done()
      })
    })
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
    this.editorParts.push(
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

  /** 読んだ通知の記録（id → 通知の日時） */
  getRead(): Record<string, string> {
    return this.notifyRead
  }

  /** 1 件の通知を既読にして保存し、開いているダッシュボードを描き直す（TASK-118） */
  async markRead(id: string, at: string): Promise<void> {
    this.notifyRead = pruneRead(withRead(this.notifyRead, id, at), this.host.getClock().today)
    await this.saveAll()
    this.refreshDashboards()
  }

  /** 一覧のすべてを既読にして保存し、開いているダッシュボードを描き直す（TASK-118） */
  async markAllRead(list: { id: string; at: string }[]): Promise<void> {
    this.notifyRead = pruneRead(withAllRead(this.notifyRead, list), this.host.getClock().today)
    await this.saveAll()
    this.refreshDashboards()
  }

  /** 開いているダッシュボードだけを描き直す（既読を反映するため。ほかのビューは触らない） */
  private refreshDashboards(): void {
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_DASHBOARD)) {
      const view = leaf.view as { refresh?: () => void }
      view.refresh?.()
    }
  }

  /** 設定・覚えておく値・通知の記録を、プラグインのデータにまとめて保存する */
  async saveAll(): Promise<void> {
    const data: PluginData = { settings: this.settings, remember: this.remember, notified: this.notified, notifyRead: this.notifyRead }
    await this.saveData(data)
  }

  /**
   * 設定画面で値を変えたあと：保存し、設定を読む部品に知らせる。
   * parser の設定が変わっていれば索引を作り直し、テンプレートを読み直し、開いている 4 つのビューを描き直す。
   * editor が true なら、エディタの部品を作り直す（タグの見た目はエディタが文書の変更のときにしか読まないため）。
   */
  async applySettings(opts: { editor?: boolean } = {}): Promise<void> {
    await this.saveAll()
    await this.index.applySettingsChange()
    void this.templates.reload()
    if (opts.editor) this.refreshEditors()
    for (const type of [VIEW_TYPE_DASHBOARD, VIEW_TYPE_CALENDAR, VIEW_TYPE_KANBAN, VIEW_TYPE_GANTT]) {
      for (const leaf of this.app.workspace.getLeavesOfType(type)) {
        // TASK-47 で render() は refresh() になった（設定を変えたら、中身だけを差し替える）
        const view = leaf.view as { refresh?: () => void }
        view.refresh?.()
      }
    }
  }

  /**
   * 開いている Markdown のエディタに、タグの見た目の変更を反映させる。
   * markdownEditor のタグの範囲（tagScope）は文書が変わったときにしか作り直されず、設定だけ変わっても再計算を頼む口がない
   * （registerEditorExtension を作り直して updateOptions しても、tagScope は部品の中の 1 つの定義なので入れ替わらない）。
   * そのため、文書の先頭の 1 文字を同じ文字で置き換える変更を入れる（文字は変わらない・元に戻す履歴には積まない）。
   */
  private refreshEditors(): void {
    for (const leaf of this.app.workspace.getLeavesOfType('markdown')) {
      const view = leaf.view
      const cm = view instanceof MarkdownView ? (view.editor as unknown as { cm?: EditorView }).cm : undefined
      if (!cm || cm.state.doc.length === 0) continue
      const first = cm.state.doc.sliceString(0, 1)
      cm.dispatch({ changes: { from: 0, to: 1, insert: first }, annotations: Transaction.addToHistory.of(false) })
    }
  }

  /** ダッシュボードを開く（開いていればそのタブへ）。tab を渡すと、そのタブにする */
  async openDashboard(tab?: Tab): Promise<void> {
    const leaf = await this.openViewType(VIEW_TYPE_DASHBOARD)
    if (tab && leaf.view instanceof MyworkDashboardView) leaf.view.showTab(tab)
  }

  /** ダッシュボードのマイビューを、名前のビュー（「小タスク」など）で開く */
  async openMyView(name: string): Promise<void> {
    const leaf = await this.openViewType(VIEW_TYPE_DASHBOARD)
    if (leaf.view instanceof MyworkDashboardView) leaf.view.showMyView(name)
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
