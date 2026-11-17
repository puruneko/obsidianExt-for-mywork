import { ItemView, type WorkspaceLeaf } from 'obsidian'
import type { StateId } from 'mywork-design-tokens'
import { setState } from 'mywork-md-parser'
import { createKanban, cssText, type KanbanProps } from 'svelte-kanban-lib'
import { toKanbanCards } from '../../bridge/kanban'
import { applyToFile } from '../apply'
import { createInShadow, type ViewHandle } from '../shadow-mount'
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
    this.stopWatching = this.plugin.index.onChange(() => this.refresh())
    this.refresh()
  }

  async onClose(): Promise<void> {
    this.stopWatching?.()
    this.stopWatching = null
    this.handle?.destroy()
    this.handle = null
  }

  /** 部品は 1 回だけ作り、以後は update でカードだけを差し替える（TASK-47。横のスクロールを動かさない） */
  refresh(): void {
    const props = this.buildProps()
    if (this.handle) this.handle.update(props)
    // Shadow DOM の中に描く。Obsidian・テーマの CSS は入らない（TASK-33）
    else this.handle = createInShadow<KanbanProps>(this.contentEl, createKanban, props, cssText)
  }

  /** 部品に渡す props（カード）を作る */
  private buildProps(): KanbanProps {
    const plugin = this.plugin
    const index = plugin.index.index
    const cards = toKanbanCards(index, plugin.host.getClock(), plugin.settings)
    const props = {
      cards,
      projects: [...new Set(cards.flatMap((c) => (c.project ? [c.project] : [])))],
      onMoveState: (id: string, state: StateId) => void this.moveState(id, state),
      onOpen: (id: string) => {
        const key = parseTaskKey(id)
        if (key) void openAtLine(this.app, key.path, key.line)
      },
    } satisfies KanbanProps
    return props
  }

  /** カードを動かしたレーンの状態にする */
  private async moveState(id: string, state: StateId): Promise<void> {
    const found = await locateTask(this.app, this.plugin.index.index, id)
    if (!found) return
    await applyToFile(this.app, found.path, setState(found.doc, found.item.id, state, this.plugin.host.getClock()))
  }
}
