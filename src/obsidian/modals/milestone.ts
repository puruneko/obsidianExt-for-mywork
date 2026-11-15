import { Modal, type App } from 'obsidian'

/**
 * 区切りを置く小さな画面：名前と日付を聞く。
 * onSubmit は、読めなければエラーの文字を返す（画面は開いたまま、エラーを出す）。通れば null（画面を閉じる）。
 */
export class MilestoneModal extends Modal {
  constructor(
    app: App,
    private readonly projectName: string,
    private readonly onSubmit: (title: string, dateText: string) => string | null | Promise<string | null>,
  ) {
    super(app)
  }

  onOpen(): void {
    const { contentEl } = this
    contentEl.addClass('mw-milestone')
    this.titleEl.setText(`区切りを置く（${this.projectName}）`)

    const nameInput = this.field('名前', 'mw-milestone-name', '例：設計')
    const dateInput = this.field('日付', 'mw-milestone-date', '例：11/30')
    const error = contentEl.createDiv({ cls: 'mw-milestone-error' })
    error.setAttr('data-testid', 'mw-milestone-error')

    const submit = async () => {
      const message = await this.onSubmit(nameInput.value.trim(), dateInput.value.trim())
      if (message === null) this.close()
      else error.setText(message)
    }
    // Enter で決める
    for (const input of [nameInput, dateInput]) {
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') void submit()
      })
    }
    const footer = contentEl.createDiv({ cls: 'mw-milestone-footer' })
    const ok = footer.createEl('button', { text: '置く', cls: 'mod-cta' })
    ok.setAttr('data-testid', 'mw-milestone-ok')
    ok.addEventListener('click', () => void submit())
    footer.createEl('button', { text: 'やめる' }).addEventListener('click', () => this.close())
    nameInput.focus()
  }

  onClose(): void {
    this.contentEl.empty()
  }

  private field(label: string, testId: string, placeholder: string): HTMLInputElement {
    const row = this.contentEl.createDiv({ cls: 'mw-milestone-row' })
    row.createEl('label', { text: label })
    const input = row.createEl('input', { type: 'text', placeholder })
    input.setAttr('data-testid', testId)
    return input
  }
}
