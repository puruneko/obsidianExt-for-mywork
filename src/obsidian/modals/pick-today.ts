import { Modal, type App } from 'obsidian'

export interface TodayChoice {
  id: string
  title: string
  /** 持ち越しの日数（1 以上のとき、題の横に出す） */
  carriedDays?: number
}

/**
 * 今日やるの一覧から、時間の欄に入れるタスクを 1 つ選ぶ小さな画面（A1 の 14）。
 * 0 件なら「今日やるはありません」だけを出す。
 */
export class PickTodayModal extends Modal {
  constructor(
    app: App,
    private readonly choices: TodayChoice[],
    private readonly onPick: (id: string) => void | Promise<void>,
  ) {
    super(app)
  }

  onOpen(): void {
    const { contentEl } = this
    contentEl.addClass('mw-pick-today')
    this.titleEl.setText('今日やるから選んで入れる')
    if (this.choices.length === 0) {
      contentEl.createDiv({ text: '今日やるはありません', cls: 'mw-pick-today-empty' }).setAttr('data-testid', 'mw-pick-today-empty')
      return
    }
    for (const c of this.choices) {
      const row = contentEl.createEl('button', { cls: 'mw-pick-today-item' })
      row.setAttr('data-testid', 'mw-pick-today-item')
      row.setAttr('data-id', c.id)
      row.createSpan({ text: c.title })
      if (c.carriedDays) row.createSpan({ text: ` （持ち越し ${c.carriedDays} 日）`, cls: 'mw-pick-today-carry' })
      row.addEventListener('click', () => {
        this.close()
        void this.onPick(c.id)
      })
    }
  }

  onClose(): void {
    this.contentEl.empty()
  }
}
