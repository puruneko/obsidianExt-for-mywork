import { ItemView, MarkdownRenderer, Notice, type WorkspaceLeaf } from 'obsidian'
import { mount, unmount } from 'svelte'
import { DashboardView, type DashboardProps, type JumpTarget, type Tab } from 'svelte-dashboard-lib'
import type { EditorView } from '@codemirror/view'
import { addMilestone, listProjects, parseDateInput, parseDocument, renumberPriorities, resolveUnknown, setState } from 'mywork-md-parser'
import { openPropertyPanel } from 'mywork-md-editor'
import { emptyMyViewVM, emptyNowVM, emptyWeeklyVM, projectKey, toBoardVM } from '../../bridge/dashboard'
import { applyToFile, readCurrentText } from '../apply'
import { ClosedProjectsModal } from '../modals/closed-projects'
import { MilestoneModal } from '../modals/milestone'
import { openAtLine } from '../navigate'
import { locateTask } from '../task-locate'
import type MyworkPlugin from '../../main'

export const VIEW_TYPE_DASHBOARD = 'mywork-dashboard'

/** 今のタブを覚えておく鍵（doc-21 の 3.1） */
const TAB_KEY = 'db.tab'
/** 案件タブの表示（'task' か 'status'）を覚えておく鍵（svelte-dashboard-lib の BoardTab が読む） */
const BOARD_MODE_KEY = 'db.mode:board'

/** クリップボードへ書く（Obsidian の画面で使える方法を順に試す） */
async function writeClipboard(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    const electron = (window as unknown as { require?: (m: string) => { clipboard?: { writeText(t: string): void } } }).require?.('electron')
    electron?.clipboard?.writeText(text)
  }
}

/**
 * ダッシュボードのビュー（Obsidian の ItemView）。svelte-dashboard-lib の DashboardView を mount する。
 * 索引が変わったら VM を作り直し、部品を作り直して渡す（部品の props は作り直しで渡す）。
 * いま・マイビュー・週次のタブは、この段階では空の VM（TASK-13・17・18 で作る）。
 */
export class MyworkDashboardView extends ItemView {
  private instance: Record<string, unknown> | null = null
  private stopWatching: (() => void) | null = null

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
    this.stopWatching = this.plugin.index.onChange(() => this.render())
    this.render()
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

  /** 開くタブを決めて描き直す（コマンドから使う） */
  showTab(tab: Tab): void {
    this.plugin.memory.set(TAB_KEY, tab)
    this.render()
  }

  /** 案件タブの表示を タスク ⇄ 状況 に切り替える（Alt+B のもう一度） */
  toggleBoardMode(): void {
    const now = this.plugin.memory.get<string>(BOARD_MODE_KEY)
    this.plugin.memory.set(BOARD_MODE_KEY, now === 'status' ? 'task' : 'status')
    this.render()
  }

  private unmountView(): void {
    if (this.instance) void unmount(this.instance)
    this.instance = null
  }

  /** VM を作り直して、部品を mount し直す */
  render(): void {
    this.unmountView()
    const plugin = this.plugin
    const index = plugin.index.index
    const clock = plugin.host.getClock()
    const props = {
      tab: this.tab,
      board: toBoardVM(index, clock, plugin.settings),
      now: emptyNowVM(),
      myView: emptyMyViewVM(),
      weekly: emptyWeeklyVM(),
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
        this.render()
      },
      onReorder: (ids: string[]) => void this.reorder(ids),
      onAddMilestone: (projectId: string) => this.askMilestone(projectId),
      onWriteGoal: (projectId: string) => void this.writeGoal(projectId),
      onCopy: (text: string) => void this.copy(text),
      onResolveUnknown: (t: JumpTarget) => void this.resolveUnknownAt(t),
      onToggleTask: (id: string) => void this.toggleTask(id),
      onShowClosed: () => this.showClosed(),
    } satisfies DashboardProps
    this.instance = mount(DashboardView as never, { target: this.contentEl, props }) as Record<string, unknown>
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
    if (!project) return
    new MilestoneModal(this.app, project.name, async (title, dateText) => {
      if (title === '') return '名前を入れてください'
      const settings = this.plugin.settings
      const value = parseDateInput(dateText, { clock: this.plugin.host.getClock(), base: null, settings: settings.parser })
      if (!value) return '日付を読めません'
      if (value.type !== 'date') return '日付だけを入れてください（例：11/30）'
      // 書き換えの位置は、いまの文字から作る（索引より新しいことがあるため）
      const text = await readCurrentText(this.app, project.path)
      if (text === null) return 'ファイルが見つかりません'
      const doc = parseDocument(text, project.path)
      const current = listProjects(doc, settings.parser).find((p) => p.name === project.name)
      if (!current) return '案件が見つかりません'
      await applyToFile(this.app, project.path, addMilestone(doc, current.heading, title, value.date, settings.parser))
      return null
    }).open()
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
