import { Modal, type App } from 'obsidian'

/**
 * 文と、いくつかのボタンを出し、押したボタンの番号を返す（やめる・閉じるは null）。
 * 「見出しの段を 1 つ下げますか？」のように、実行・取り消しではない 2 択に使う。
 */
export function askChoice(app: App, message: string, labels: string[]): Promise<number | null> {
  return new Promise((resolve) => {
    let picked: number | null = null
    class ChoiceModal extends Modal {
      onOpen(): void {
        this.contentEl.addClass('mw-choice')
        this.contentEl.createDiv({ text: message, cls: 'mw-choice-message' }).setAttr('data-testid', 'mw-choice-message')
        const footer = this.contentEl.createDiv({ cls: 'mw-choice-footer' })
        labels.forEach((label, i) => {
          const b = footer.createEl('button', { text: label, cls: i === 0 ? 'mod-cta' : '' })
          b.setAttr('data-testid', `mw-choice-${i}`)
          b.addEventListener('click', () => {
            picked = i
            this.close()
          })
        })
        footer.createEl('button', { text: 'やめる' }).addEventListener('click', () => this.close())
      }
      onClose(): void {
        this.contentEl.empty()
        resolve(picked)
      }
    }
    new ChoiceModal(app).open()
  })
}
