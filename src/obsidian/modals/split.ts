import { Modal, type App } from 'obsidian'

/**
 * ファイルを分ける小さな画面：開いている案件の一覧（チェック）と、新しいファイルの名前を聞く。
 * onSubmit は、選んだ案件の見出しの行の一覧とファイルの名前を受け、使えないときはエラーの文字を返す（画面は開いたまま）。通れば null（閉じる）。
 */
export class SplitModal extends Modal {
  constructor(
    app: App,
    private readonly shelfPath: string,
    private readonly projects: { name: string; line: number }[],
    private readonly onSubmit: (lines: number[], shelfName: string) => string | null | Promise<string | null>,
  ) {
    super(app)
  }

  onOpen(): void {
    const { contentEl } = this
    contentEl.addClass('mw-split')
    this.titleEl.setText(`ファイルを分ける（${this.shelfPath}）`)
    contentEl.createDiv({ text: '新しいファイルへ移す案件を選んでください', cls: 'mw-split-hint' })

    const list = contentEl.createDiv({ cls: 'mw-split-list' })
    const boxes: { box: HTMLInputElement; line: number }[] = []
    for (const p of this.projects) {
      const row = list.createEl('label', { cls: 'mw-split-item' })
      row.setAttr('data-testid', 'mw-split-item')
      const box = row.createEl('input', { type: 'checkbox' })
      row.createSpan({ text: p.name })
      boxes.push({ box, line: p.line })
    }

    const nameRow = contentEl.createDiv({ cls: 'mw-split-name-row' })
    nameRow.createEl('label', { text: '新しいファイルの名前' })
    const nameInput = nameRow.createEl('input', { type: 'text', placeholder: '例：分けたファイル' })
    nameInput.setAttr('data-testid', 'mw-split-name')
    const error = contentEl.createDiv({ cls: 'mw-np-error' })
    error.setAttr('data-testid', 'mw-split-error')

    const submit = async () => {
      const lines = boxes.filter((b) => b.box.checked).map((b) => b.line)
      const message = await this.onSubmit(lines, nameInput.value)
      if (message === null) this.close()
      else error.setText(message)
    }
    nameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') void submit()
    })
    const footer = contentEl.createDiv({ cls: 'mw-np-footer' })
    const ok = footer.createEl('button', { text: '分ける', cls: 'mod-cta' })
    ok.setAttr('data-testid', 'mw-split-ok')
    ok.addEventListener('click', () => void submit())
    footer.createEl('button', { text: 'やめる' }).addEventListener('click', () => this.close())
  }

  onClose(): void {
    this.contentEl.empty()
  }
}
