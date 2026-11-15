import { Modal, type App } from 'obsidian'

/**
 * 1 行の文字を聞く小さな画面（会議の件名など）。決めたときだけ onSubmit に文字を渡す（空でも渡す。使えるかは呼ぶ側）。
 * Enter か「作る」で決め、「やめる」・閉じるでは何もしない。
 */
export class PromptModal extends Modal {
  constructor(
    app: App,
    private readonly opts: { title: string; label: string; placeholder: string; okLabel: string; testId: string },
    private readonly onSubmit: (value: string) => void | Promise<void>,
  ) {
    super(app)
  }

  onOpen(): void {
    const { contentEl } = this
    contentEl.addClass('mw-prompt')
    this.titleEl.setText(this.opts.title)
    const row = contentEl.createDiv({ cls: 'mw-np-row' })
    row.createEl('label', { text: this.opts.label })
    const input = row.createEl('input', { type: 'text', placeholder: this.opts.placeholder })
    input.setAttr('data-testid', `${this.opts.testId}-input`)
    const submit = () => {
      const value = input.value
      this.close()
      void this.onSubmit(value)
    }
    input.addEventListener('keydown', (e) => {
      // 日本語の変換の確定の Enter では決めない
      if (e.key === 'Enter' && !e.isComposing) submit()
    })
    const footer = contentEl.createDiv({ cls: 'mw-np-footer' })
    const ok = footer.createEl('button', { text: this.opts.okLabel, cls: 'mod-cta' })
    ok.setAttr('data-testid', `${this.opts.testId}-ok`)
    ok.addEventListener('click', submit)
    footer.createEl('button', { text: 'やめる' }).addEventListener('click', () => this.close())
    input.focus()
  }

  onClose(): void {
    this.contentEl.empty()
  }
}
