import { Modal, type App } from 'obsidian'

/** 日付を 1 つ選ぶ小さな画面（markdownEditor の日付ピッカーではなく、日付の入力欄と「決める」） */
export class PickDayModal extends Modal {
  constructor(
    app: App,
    private readonly title: string,
    private readonly initial: string,
    private readonly onPick: (date: string) => void | Promise<void>,
  ) {
    super(app)
  }

  onOpen(): void {
    const { contentEl } = this
    contentEl.addClass('mw-pick-day')
    this.titleEl.setText(this.title)
    const input = contentEl.createEl('input', { type: 'date' })
    input.value = this.initial
    input.setAttr('data-testid', 'mw-pick-day-input')
    const footer = contentEl.createDiv({ cls: 'mw-pick-day-footer' })
    const ok = footer.createEl('button', { text: '決める', cls: 'mod-cta' })
    ok.setAttr('data-testid', 'mw-pick-day-ok')
    ok.addEventListener('click', () => {
      // 空の入力（日付なし）では何もしない
      if (!/^\d{4}-\d{2}-\d{2}$/.test(input.value)) return
      this.close()
      void this.onPick(input.value)
    })
    footer.createEl('button', { text: 'やめる' }).addEventListener('click', () => this.close())
  }

  onClose(): void {
    this.contentEl.empty()
  }
}
