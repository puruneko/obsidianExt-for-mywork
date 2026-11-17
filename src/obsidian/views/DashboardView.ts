import { ItemView, MarkdownRenderer, MarkdownView, Notice, type WorkspaceLeaf } from 'obsidian'
import { createDashboard, cssText, type ConditionVM, type DashboardProps, type JumpTarget, type Tab } from 'svelte-dashboard-lib'
import { createInShadow, type ViewHandle } from '../shadow-mount'
import type { EditorView } from '@codemirror/view'
import { parseDocument, renumberPriorities, resolveUnknown, setState, type QueryConditions } from 'mywork-md-parser'
import { openPropertyPanel } from 'mywork-md-editor'
import { conditionsFromVM, projectKey, toBoardVM, toMyViewVM, toNowVM, toWeeklyVM } from '../../bridge/dashboard'
import { planIncludeInsert } from '../../features/jump'
import { reorderViews, saveView, taskQueryBlock, VIEW_LIMIT } from '../../features/myview'
import { applyToFile, readCurrentText } from '../apply'
import { clearSchedules, pickDayFor } from '../carry-ops'
import { exportWeeklyReport } from '../weekly'
import { writeClipboard } from '../clipboard'
import { ClosedProjectsModal } from '../modals/closed-projects'
import { ConfirmModal } from '../modals/confirm'
import { openMilestoneModal } from '../milestone-ops'
import { openAtLine } from '../navigate'
import { locateTask } from '../task-locate'
import type MyworkPlugin from '../../main'

export const VIEW_TYPE_DASHBOARD = 'mywork-dashboard'

/** 今のタブを覚えておく鍵（doc-21 の 3.1） */
const TAB_KEY = 'db.tab'
/** 案件タブの表示（'task' か 'status'）を覚えておく鍵（svelte-dashboard-lib の BoardTab が読む） */
const BOARD_MODE_KEY = 'db.mode:board'

/**
 * ダッシュボードのビュー（Obsidian の ItemView）。svelte-dashboard-lib の DashboardView を mount する。
 * 索引が変わったら VM を作り直し、部品を作り直して渡す（部品の props は作り直しで渡す）。
 */
export class MyworkDashboardView extends ItemView {
  private handle: ViewHandle<DashboardProps> | null = null
  private stopWatching: (() => void) | null = null
  /** マイビューで、チップを変えたがまだ保存していない条件（ビューを選ぶと捨てる） */
  private working: QueryConditions | null = null

  constructor(
    leaf: WorkspaceLeaf,
    private readonly plugin: MyworkPlugin,
  ) {
    super(leaf)
  }

  getViewType(): string {
    return VIEW_TYPE_DASHBOARD
  }

  getDisplayText(): string {
    return 'ダッシュボード'
  }

  getIcon(): string {
    return 'layout-dashboard'
  }

  async onOpen(): Promise<void> {
    this.contentEl.addClass('mw-dashboard-host')
    this.stopWatching = this.plugin.index.onChange(() => this.refresh())
    this.refresh()
  }

  async onClose(): Promise<void> {
    this.stopWatching?.()
    this.stopWatching = null
    this.unmountView()
  }

  /** 今のタブ（覚えておいた値。なければ案件タブ） */
  get tab(): Tab {
    return this.plugin.memory.get<Tab>(TAB_KEY) ?? 'board'
  }

  /** 開くタブを決めて、中身を差し替える（コマンドから使う） */
  showTab(tab: Tab): void {
    this.plugin.memory.set(TAB_KEY, tab)
    this.refresh()
  }

  /** 案件タブの表示を タスク ⇄ 状況 に切り替える（Alt+B のもう一度） */
  toggleBoardMode(): void {
    const now = this.plugin.memory.get<string>(BOARD_MODE_KEY)
    this.plugin.memory.set(BOARD_MODE_KEY, now === 'status' ? 'task' : 'status')
    // 案件タブの「タスク／状況」は、dashboard の部品の中の状態で、props ではなく memory から 1 回だけ読む。
    // 利用者が押したコマンドの結果なので、この 1 回だけ部品を作り直して反映する（md の変更では作り直さない）
    this.unmountView()
    this.refresh()
  }

  private unmountView(): void {
    this.handle?.destroy()
    this.handle = null
  }

  /** 部品は 1 回だけ作り、以後は update で VM だけを差し替える（TASK-47。タブ・開いた案件を動かさない） */
  refresh(): void {
    const props = this.buildProps()
    if (this.handle) this.handle.update(props)
    // Shadow DOM の中に描く。Obsidian・テーマの CSS は入らない（TASK-33）
    else this.handle = createInShadow<DashboardProps>(this.contentEl, createDashboard, props, cssText)
  }

  /** 部品に渡す props（VM）を作る */
  private buildProps(): DashboardProps {
    const plugin = this.plugin
    const index = plugin.index.index
    const clock = plugin.host.getClock()
    const props = {
      tab: this.tab,
      board: toBoardVM(index, clock, plugin.settings),
      now: toNowVM(index, clock, plugin.settings),
      myView: toMyViewVM(index, clock, plugin.settings, this.working),
      weekly: toWeeklyVM(index, clock, plugin.settings),
      sortMode: plugin.settings.dashboard.sortMode,
      memory: plugin.memory,
      renderMarkdown: (el: HTMLElement, md: string, sourcePath: string) => {
        void MarkdownRenderer.render(this.app, md, el, sourcePath, this)
      },
      onTabChange: (t: Tab) => this.showTab(t),
      onJump: (t: JumpTarget) => void openAtLine(this.app, t.path, t.line),
      onSortModeChange: (m: DashboardProps['sortMode']) => {
        plugin.settings.dashboard.sortMode = m
        void plugin.saveAll()
        this.refresh()
      },
      onReorder: (ids: string[]) => void this.reorder(ids),
      onAddMilestone: (projectId: string) => this.askMilestone(projectId),
      onWriteGoal: (projectId: string) => void this.writeGoal(projectId),
      onCopy: (text: string) => void this.copy(text),
      onResolveUnknown: (t: JumpTarget) => void this.resolveUnknownAt(t),
      onToggleTask: (id: string) => void this.toggleTask(id),
      onShowClosed: () => this.showClosed(),
      onExportReport: () => void exportWeeklyReport(plugin),
      // 週次タブの右クリック：わからない → 解決にする／持ち越しの行 → 日を選ぶ…・予定から外す（カレンダーと同じ処理）
      contextMenu: (t: { type: 'task'; id: string } | { type: 'unknown'; target: JumpTarget }) =>
        t.type === 'unknown'
          ? [{ label: '解決にする', run: () => void this.resolveUnknownAt(t.target) }]
          : [
              { label: '日を選ぶ…', run: () => pickDayFor(plugin, t.id) },
              { label: '予定から外す', run: () => void clearSchedules(plugin, [t.id]) },
            ],
      onSelectView: (name: string) => this.selectView(name),
      onReorderViews: (names: string[]) => this.reorderMyViews(names),
      onConditionsChange: (c: ConditionVM[]) => {
        this.working = conditionsFromVM(c)
        this.refresh()
      },
      onSaveView: (name: string, c: ConditionVM[]) => this.saveMyView(name, conditionsFromVM(c)),
      onPasteAsBlock: (c: ConditionVM[]) => void this.pasteAsBlock(conditionsFromVM(c)),
    } satisfies DashboardProps
    return props
  }

  /** マイビューのタブを開き、名前のビューを選ぶ（カレンダーの小タスク枠から「小タスク」を開くときなど） */
  showMyView(name: string): void {
    this.plugin.memory.set(TAB_KEY, 'myview')
    this.selectView(name)
  }

  /** マイビューのビューを選ぶ（まだ保存していない条件の変更は捨てる） */
  private selectView(name: string): void {
    this.plugin.settings.dashboard.currentView = name
    this.working = null
    void this.plugin.saveAll()
    this.refresh()
  }

  /** ビューのボタンを並べ替えたあと：設定の一覧（最初からあるビューも入れる）に残す */
  private reorderMyViews(names: string[]): void {
    const s = this.plugin.settings.dashboard
    s.views = reorderViews(s.views, names)
    void this.plugin.saveAll()
    this.refresh()
  }

  /** 名前を付けて保存する。同じ名前があれば上書きするか聞く。最初からあるビューの名前・9 つ目は保存しない */
  private saveMyView(name: string, conditions: QueryConditions, overwrite = false): void {
    const s = this.plugin.settings.dashboard
    const r = saveView(s.views, name, conditions, overwrite)
    if (r.result === 'empty') return
    if (r.result === 'builtin') return void new Notice('最初からあるビューの名前です')
    if (r.result === 'full') return void new Notice(`ビューは ${VIEW_LIMIT} つまでです`)
    if (r.result === 'exists') {
      // 名前の入力の Enter の続き（キーを押した結果の動き）で、開いた確かめの「上書きする」が押されないよう、少し待ってから開く
      const modal = new ConfirmModal(this.app, '同じ名前のビューがあります（上書きしますか）', '上書きする', () => this.saveMyView(name, conditions, true))
      window.setTimeout(() => modal.open(), 100)
      return
    }
    s.views = r.views
    s.currentView = name.trim()
    this.working = null
    void this.plugin.saveAll()
    this.refresh()
  }

  /**
   * 「md に貼る」：最後にカーソルがあった Markdown のエディタの、カーソルの行（空でなければ次の行）に task-query の囲みを入れる。
   * Markdown のエディタが開いていなければ、クリップボードに写す。
   */
  private async pasteAsBlock(conditions: QueryConditions): Promise<void> {
    const block = taskQueryBlock(conditions)
    const leaves = this.app.workspace.getLeavesOfType('markdown').filter((l) => l.view instanceof MarkdownView && l.view.file)
    const cursor = this.plugin.cursor
    const leaf = leaves.find((l) => (l.view as MarkdownView).file?.path === cursor?.path) ?? leaves[0]
    const view = leaf?.view
    if (!(view instanceof MarkdownView) || !view.file) {
      await writeClipboard(block)
      new Notice('エディタがないのでコピーしました')
      return
    }
    const line = cursor && cursor.path === view.file.path ? cursor.line : view.editor.getCursor().line
    await applyToFile(this.app, view.file.path, [planIncludeInsert(view.editor.getValue(), line, block)])
    new Notice('task-query の囲みを入れました', 2000)
  }

  /** ドラッグで並べ替えたあと：優先度を振り直し、ファイルごとに書き換える */
  private async reorder(ids: string[]): Promise<void> {
    const index = this.plugin.index.index
    const byId = new Map(index.projects().map((p) => [projectKey(p), p]))
    const ordered = ids.flatMap((id) => {
      const p = byId.get(id)
      return p ? [p] : []
    })
    for (const [path, changes] of renumberPriorities(index, ordered)) {
      await applyToFile(this.app, path, changes)
    }
  }

  /** 区切りを置く：名前と日付を聞き、案件の「## タスク」の最後に足す */
  private askMilestone(projectId: string): void {
    const project = this.plugin.index.index.projects().find((p) => projectKey(p) === projectId)
    if (project) openMilestoneModal(this.plugin, project)
  }

  /** ゴールを書く：案件の見出し 1 へ移り、プロパティパネルを開く */
  private async writeGoal(projectId: string): Promise<void> {
    const project = this.plugin.index.index.projects().find((p) => projectKey(p) === projectId)
    if (!project) return
    const view = await openAtLine(this.app, project.path, project.line)
    const cm = (view?.editor as unknown as { cm?: EditorView } | undefined)?.cm
    if (cm) openPropertyPanel(cm, project.line)
  }

  private async copy(text: string): Promise<void> {
    await writeClipboard(text)
    new Notice('コピーしました', 2000)
  }

  /** わからない を わかった にする */
  private async resolveUnknownAt(t: JumpTarget): Promise<void> {
    const text = await readCurrentText(this.app, t.path)
    if (text === null) return
    try {
      await applyToFile(this.app, t.path, resolveUnknown(parseDocument(text, t.path), t.line))
    } catch {
      new Notice('わからない の行が見つかりませんでした')
    }
  }

  /** チェック：完了なら「まだ」に、ほかは「完了」にする */
  private async toggleTask(id: string): Promise<void> {
    const found = await locateTask(this.app, this.plugin.index.index, id)
    if (!found) return
    const next = found.item.state === 'done' ? 'todo' : 'done'
    await applyToFile(this.app, found.path, setState(found.doc, found.item.id, next, this.plugin.host.getClock()))
  }

  /** 閉じた案件の一覧 */
  private showClosed(): void {
    const closed = this.plugin.index.index.projects().filter((p) => p.closed)
    new ClosedProjectsModal(this.app, closed, (p) => void openAtLine(this.app, p.path, p.line)).open()
  }
}
