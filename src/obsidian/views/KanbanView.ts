import { ItemView, type WorkspaceLeaf } from 'obsidian'
import type { StateId } from 'mywork-design-tokens'
import { setState } from 'mywork-md-parser'
import { createKanban, cssText, type KanbanProps } from 'svelte-kanban-lib'
import { toKanbanCards } from '../../bridge/kanban'
import { applyToFile } from '../apply'
import { createInShadow, type ViewHandle } from '../shadow-mount'
import { narrowKanbanCards } from '../../bridge/scope-apply'
import { mountScopeBar, type ScopeBar } from '../scope-bar'
import { ScopeController } from '../scope-controller'
import { openAtLine } from '../navigate'
import { locateTask, parseTaskKey } from '../task-locate'
import type MyworkPlugin from '../../main'

export const VIEW_TYPE_KANBAN = 'mywork-kanban'

/**
 * かんばんのビュー（Obsidian の ItemView）。svelte-kanban-lib の KanbanView を mount する。
 * カードを別のレーンへ動かすと、md の状態を変える（setState → applyToFile）。カードを押すと、その行へ移る。
 */
export class MyworkKanbanView extends ItemView {
  private handle: ViewHandle<KanbanProps> | null = null
  private stopWatching: (() => void) | null = null
  private stopFile: (() => void) | null = null
  private bar: ScopeBar | null = null
  /** 「対象」の動き（ItemView の scope は Obsidian のキーの範囲なので、別の名前） */
  private scopeCtl: ScopeController | null = null

  constructor(
    leaf: WorkspaceLeaf,
    private readonly plugin: MyworkPlugin,
  ) {
    super(leaf)
  }

  getViewType(): string {
    return VIEW_TYPE_KANBAN
  }

  getDisplayText(): string {
    return 'かんばん'
  }

  getIcon(): string {
    return 'kanban'
  }

  async onOpen(): Promise<void> {
    this.contentEl.addClass('mw-kanban-host')
    // 1 段上の「対象」の行（ビューの部品の外）。部品の入れ物は、その下の bar.body に作る（TASK-52）
    this.bar = mountScopeBar(this.contentEl)
    this.scopeCtl = new ScopeController(this.plugin, 'kanban', this.bar, () => this.refresh())
    this.stopWatching = this.plugin.index.onChange(() => this.refresh())
    this.stopFile = this.scopeCtl.watchFile(() => this.refresh())
    this.refresh()
  }

  async onClose(): Promise<void> {
    this.stopWatching?.()
    this.stopWatching = null
    this.stopFile?.()
    this.stopFile = null
    this.handle?.destroy()
    this.handle = null
    this.bar?.destroy()
    this.bar = null
    this.scopeCtl = null
  }

  /** 部品は 1 回だけ作り、以後は update でカードだけを差し替える（TASK-47。横のスクロールを動かさない） */
  refresh(): void {
    if (!this.bar || !this.scopeCtl) return
    this.scopeCtl.render()
    const built = this.buildProps()
    // 範囲に当たるものがないときだけ、部品を外して空の文を出す（当たるものができたら、また作る）
    if ('empty' in built) {
      this.handle?.destroy()
      this.handle = null
      this.bar.showEmpty(built.empty, () => this.scopeCtl?.resetToVault())
      return
    }
    this.bar.clearEmpty()
    if (this.handle) this.handle.update(built.props)
    // Shadow DOM の中に描く。Obsidian・テーマの CSS は入らない（TASK-33）
    else this.handle = createInShadow<KanbanProps>(this.bar.body, createKanban, built.props, cssText)
  }

  /** 部品に渡す props（カード）を作る。範囲に当たるものがなければ、空の文（empty） */
  private buildProps(): { props: KanbanProps } | { empty: string } {
    const plugin = this.plugin
    const index = plugin.index.index
    const clock = plugin.host.getClock()
    // 「対象」で絞る（見せるカードだけ。書き込みは、いつも全体の索引から）
    const plan = this.scopeCtl!.narrowPlan([])
    if (plan.type === 'empty') return { empty: plan.text }
    const all = toKanbanCards(index, clock, plugin.settings)
    const cards = plan.type === 'scope' ? narrowKanbanCards(all, index, plan.scope, clock) : all
    const props = {
      cards,
      projects: [...new Set(cards.flatMap((c) => (c.project ? [c.project] : [])))],
      onMoveState: (id: string, state: StateId) => void this.moveState(id, state),
      onOpen: (id: string) => {
        const key = parseTaskKey(id)
        if (key) void openAtLine(this.app, key.path, key.line)
      },
    } satisfies KanbanProps
    return { props }
  }

  /** カードを動かしたレーンの状態にする */
  private async moveState(id: string, state: StateId): Promise<void> {
    const found = await locateTask(this.app, this.plugin.index.index, id)
    if (!found) return
    // TASK-83：完了に入るときの @DONE は設定（既定 OFF）で決まる
    await applyToFile(this.app, found.path, setState(found.doc, found.item.id, state, this.plugin.host.getClock(), { addDone: this.plugin.settings.parser.addDoneOnCheck }))
  }
}
