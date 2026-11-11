import { Modal, type App } from 'obsidian'

/** 確かめの画面：文と、「実行する」ボタンと「やめる」。実行するを押したときだけ onConfirm を呼ぶ */
export class ConfirmModal extends Modal {
  constructor(
    app: App,
    private readonly message: string,
    private readonly confirmLabel: string,
    private readonly onConfirm: () => void | Promise<void>,
  ) {
    super(app)
  }

  onOpen(): void {
    const { contentEl } = this
    contentEl.addClass('mw-confirm')
    contentEl.createDiv({ text: this.message, cls: 'mw-confirm-message' }).setAttr('data-testid', 'mw-confirm-message')
    const footer = contentEl.createDiv({ cls: 'mw-confirm-footer' })
    const ok = footer.createEl('button', { text: this.confirmLabel, cls: 'mod-warning' })
    ok.setAttr('data-testid', 'mw-confirm-ok')
    ok.addEventListener('click', () => {
      this.close()
      void this.onConfirm()
    })
    const cancel = footer.createEl('button', { text: 'やめる' })
    cancel.setAttr('data-testid', 'mw-confirm-cancel')
    cancel.addEventListener('click', () => this.close())
  }

  onClose(): void {
    this.contentEl.empty()
  }
}
