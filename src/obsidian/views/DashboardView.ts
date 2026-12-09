import { ItemView, MarkdownRenderer, Notice, type WorkspaceLeaf } from 'obsidian'
import { createDashboard, cssText, type ConditionVM, type DashboardProps, type JumpTarget, type Tab } from 'svelte-dashboard-lib'
import { createInShadow, type ViewHandle } from '../shadow-mount'
import { narrowBoardVM, narrowMyViewVM, narrowNowVM, narrowWeeklyVM } from '../../bridge/scope-apply'
import { mountScopeBar, type ScopeBar } from '../scope-bar'
import { ScopeController } from '../scope-controller'
import type { EditorView } from '@codemirror/view'
import { parseDocument, renumberPickups, renumberPriorities, resolveUnknown, setProperty, setState, type QueryConditions } from 'mywork-md-parser'
import { openPropertyPanel } from 'mywork-md-editor'
import { conditionsFromVM, folderOf, inboxSignature, mergeFolderOrder, parseTaskKey, projectKey, shownBoardOf, toBoardVM, toInboxVM, toMyViewVM, toNowVM, toPickupVM, toWeeklyVM, isPriorityValue, priorityRaw } from '../../bridge/dashboard'
import { inboxOf } from '../../features/inbox'
import { pickupOwnerAt, pickupRefsOf } from '../../features/pickup'
import { projectOwnerOf } from '../../features/project-owner'
import { startNowTick } from '../now-tick'
import { reorderViews, saveView, taskQueryBlock, VIEW_LIMIT } from '../../features/myview'
import { applyToFile, readCurrentText } from '../apply'
import { handlePickupDrop } from '../pickup-drop'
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
  private stopFile: (() => void) | null = null
  private bar: ScopeBar | null = null
  /** 「対象」の動き（ItemView の scope は Obsidian のキーの範囲なので、別の名前） */
  private scopeCtl: ScopeController | null = null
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

  /** 通知の一覧の印（前回描いたときの値）。1 分ごとの確かめで、変わったときだけ描き直す（TASK-125） */
  private inboxSig = ''

  async onOpen(): Promise<void> {
    this.contentEl.addClass('mw-dashboard-host')
    // 1 段上の「対象」の行（ビューの部品の外。4 つのタブに共通）。部品の入れ物は、その下の bar.body に作る（TASK-52）
    this.bar = mountScopeBar(this.contentEl)
    this.scopeCtl = new ScopeController(this.plugin, 'dashboard', this.bar, () => this.refresh())
    this.stopWatching = this.plugin.index.onChange(() => this.refresh())
    this.stopFile = this.scopeCtl.watchFile(() => this.refresh())
    this.refresh()
    // 1 分ごと（分の境目にそろえる）。時刻をまたぐと「これから」が「未読」に変わるので、通知の印を確かめる。ビューを閉じると止まる
    startNowTick(this, () => this.tickInbox())
  }

  async onClose(): Promise<void> {
    this.stopWatching?.()
    this.stopWatching = null
    this.stopFile?.()
    this.stopFile = null
    this.unmountView()
    this.bar?.destroy()
    this.bar = null
    this.scopeCtl = null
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
    if (!this.bar || !this.scopeCtl) return
    this.scopeCtl.render()
    const props = this.buildProps()
    if (this.handle) this.handle.update(props)
    // Shadow DOM の中に描く。Obsidian・テーマの CSS は入らない（TASK-33）
    else this.handle = createInShadow<DashboardProps>(this.bar.body, createDashboard, props, cssText)
  }

  /** 部品に渡す props（VM）を作る */
  private buildProps(): DashboardProps {
    const plugin = this.plugin
    const index = plugin.index.index
    const clock = plugin.host.getClock()
    // 「対象」で絞る（見せるものだけ。書き込みは、いつも全体の索引から）。4 つのタブに共通。
    // 当たるものがなくても空の文は出さず、部品をそのまま出す（タブが見えなくなると戻れないため。「対象」のボタンが 案件 0 になる）
    const sc = this.scopeCtl!.dashboardScope()
    const board = toBoardVM(index, clock, plugin.settings)
    const now = toNowVM(index, clock, plugin.settings)
    const myView = toMyViewVM(index, clock, plugin.settings, this.working)
    const weekly = toWeeklyVM(index, clock, plugin.settings)
    // 通知は「対象」で絞らない（見落とさないための面。仮定）。既読の記録は plugin.getRead()
    const inboxData = inboxOf(index, clock, plugin.getRead())
    this.inboxSig = inboxSignature(inboxData)
    const groupByFolder = plugin.settings.dashboard.groupByFolder
    const narrowed = sc === 'all' ? board : narrowBoardVM(board, index, sc, clock)
    // フォルダごとにまとめるとき：フォルダの名前の順 → その中は今の並び。並べ替えはまとめの中だけで、受け取りは reorder（TASK-72）
    const shownBoard = shownBoardOf(narrowed, groupByFolder)
    const props = {
      tab: this.tab,
      board: shownBoard,
      now: sc === 'all' ? now : narrowNowVM(now, index, sc, clock),
      myView: sc === 'all' ? myView : narrowMyViewVM(myView, index, sc, clock),
      weekly: sc === 'all' ? weekly : narrowWeeklyVM(weekly, index, sc, clock),
      sortMode: plugin.settings.dashboard.sortMode,
      // 値は plugin.settings.dashboard.groupByFolder の 1 か所だけ（設定ページと同じデータ）
      groupByFolder,
      onGroupByFolderChange: (on: boolean) => {
        plugin.settings.dashboard.groupByFolder = on
        void plugin.saveAll()
        this.refresh()
      },
      inbox: toInboxVM(inboxData),
      pickup: toPickupVM(index),
      onMarkRead: (id: string) => void this.markRead(id),
      onMarkAllRead: () => void this.markAllRead(),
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
      onPriorityChange: (id: string, priority: number | null) => void this.changePriority(id, priority),
      onPickupReorder: (ids: string[]) => void this.reorderPickups(ids),
      onPickupRemove: (id: string) => void this.removePickup(id),
      onPickupDrop: () => void handlePickupDrop(this.plugin),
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
      onCopyQuery: (c: ConditionVM[]) => void this.copyQuery(conditionsFromVM(c)),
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
   * 「クエリをコピー」：task-query の囲みの文字を、いつもクリップボードに入れるだけ（TASK-49）。エディタには何も書かない。
   * 「コピーしました。md の入れたい場所に貼り付けてください」の知らせは、dashboard の部品がボタンの下に出すので、ここでは出さない。
   * 書き込みに失敗したときだけ、知らせを出す。
   */
  private async copyQuery(conditions: QueryConditions): Promise<void> {
    try {
      await writeClipboard(taskQueryBlock(conditions))
    } catch {
      new Notice('コピーできませんでした')
    }
  }

  /** ドラッグで並べ替えたあと：優先度を振り直し、ファイルごとに書き換える */
  private async reorder(receivedIds: string[]): Promise<void> {
    const index = this.plugin.index.index
    let ids = receivedIds
    if (this.plugin.settings.dashboard.groupByFolder) {
      // フォルダでまとめているときは、まとめの中の並びが来る。優先度の並び（来た案件だけ）の各フォルダの席に入れ直す
      const received = new Set(receivedIds)
      const baseIds = toBoardVM(index, this.plugin.host.getClock(), this.plugin.settings).projects.map((p) => p.id).filter((id) => received.has(id))
      ids = mergeFolderOrder(baseIds, receivedIds, (id) => folderOf(parseTaskKey(id)?.path ?? ''))
    }
    const byId = new Map(index.projects().map((p) => [projectKey(p), p]))
    const ordered = ids.flatMap((id) => {
      const p = byId.get(id)
      return p ? [p] : []
    })
    try {
      for (const [path, changes] of renumberPriorities(index, ordered)) {
        await applyToFile(this.app, path, changes)
      }
    } finally {
      // 書き換えがなくても・途中で書き込みが失敗しても、並びを差し替える（部品は、受けた側が並びを差し替えるまで、滑った行を戻さない）
      this.refresh()
    }
  }

  /**
   * 優先度を書く（カンバンでカードを別の優先度のレーンへ落とした）：案件の @優先度 を書き換える。無し（null）は行を消す。
   * 落とした 1 件だけ書く（ほかの案件の番号は振り直さない。カード・リストの並べ替えの renumberPriorities とは別。仮定-X-P1）。
   * 案件・ファイルが見つからない・不正な値のときは何も書かず、並びを描き直す。
   */
  private async changePriority(projectId: string, priority: number | null): Promise<void> {
    if (!isPriorityValue(priority)) {
      this.refresh()
      return
    }
    try {
      const project = this.plugin.index.index.projects().find((p) => projectKey(p) === projectId)
      if (!project) return
      const text = await readCurrentText(this.app, project.path)
      if (text === null) return
      const doc = parseDocument(text, project.path)
      // H1 のある案件は見出し、H1 のないファイル（ファイル名の案件）は先頭のメタ行に書く（projectOwnerOf）
      await applyToFile(this.app, project.path, setProperty(doc, projectOwnerOf(project), 'priority', priorityRaw(priority)))
    } finally {
      // 書き換えがなくても・失敗しても、カードの見た目を今の値に戻す（部品は、受けた側が並びを差し替えるまで、動かしたカードを戻さない）
      this.refresh()
    }
  }

  /** ピックアップのカードを並べ替えたあと：@pickup を 1…n に振り直し、ファイルごとに書き換える（重なった数も詰める） */
  private async reorderPickups(ids: string[]): Promise<void> {
    try {
      for (const [path, changes] of renumberPickups(this.plugin.index.index, pickupRefsOf(ids))) {
        await applyToFile(this.app, path, changes)
      }
    } finally {
      // 書き換えがなくても・失敗しても、並びを今の md の値に描き直す（部品は、受けた側が差し替えるまで滑った並びを戻さない）
      this.refresh()
    }
  }

  /** ピックアップの ✕：その持ち主の @pickup の行を消す（ほかの @pickup の番号は詰めない）。持ち主が見つからなければ何も書かない */
  private async removePickup(id: string): Promise<void> {
    try {
      const ref = parseTaskKey(id)
      if (!ref) return
      const text = await readCurrentText(this.app, ref.path)
      if (text === null) return
      const doc = parseDocument(text, ref.path)
      const owner = pickupOwnerAt(doc, ref.line)
      if (!owner) return
      await applyToFile(this.app, ref.path, setProperty(doc, owner, 'pickup', null))
    } finally {
      this.refresh()
    }
  }

  /** 1 分ごと：通知の印が変わったときだけ描き直す */
  private tickInbox(): void {
    const data = inboxOf(this.plugin.index.index, this.plugin.host.getClock(), this.plugin.getRead())
    if (inboxSignature(data) !== this.inboxSig) this.refresh()
  }

  /** 既読にする：通知の行の id を今の一覧から引いて記録する（一覧にない id は何もせず描き直す） */
  private async markRead(id: string): Promise<void> {
    const data = inboxOf(this.plugin.index.index, this.plugin.host.getClock(), this.plugin.getRead())
    const entry = [...data.today, ...data.older].find((e) => e.id === id)
    if (entry) await this.plugin.markRead(entry.id, entry.at)
    else this.refresh()
  }

  /** 全部既読にする：今の一覧の未読の全部を記録する（未読がなければ何もしない） */
  private async markAllRead(): Promise<void> {
    const data = inboxOf(this.plugin.index.index, this.plugin.host.getClock(), this.plugin.getRead())
    const list = [...data.today, ...data.older].filter((e) => e.status === 'unread').map((e) => ({ id: e.id, at: e.at }))
    if (list.length > 0) await this.plugin.markAllRead(list)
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
    // ファイル名の案件（H1 のないファイル）は、0 行目へ移るだけ。パネルは見出し・項目の行用で、0 行目は案件の行ではない（仮定-X3）
    if (cm && !project.file) openPropertyPanel(cm, project.line)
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
    // TASK-83：完了に入るときの @DONE は設定（既定 OFF）で決まる
    await applyToFile(this.app, found.path, setState(found.doc, found.item.id, next, this.plugin.host.getClock(), { addDone: this.plugin.settings.parser.addDoneOnCheck }))
  }

  /** 閉じた案件の一覧 */
  private showClosed(): void {
    const closed = this.plugin.index.index.projects().filter((p) => p.closed)
    new ClosedProjectsModal(this.app, closed, (p) => void openAtLine(this.app, p.path, p.line)).open()
  }
}
