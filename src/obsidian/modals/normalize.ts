import { Modal, Notice, type App } from 'obsidian'
import { parseDocument, planNormalize } from 'mywork-md-parser'
import type { NormalizePlan } from '../../features/normalize'
import { applyToFile, readCurrentText } from '../apply'

/**
 * 書き方をそろえる画面。左：古い書き方のあるファイルの一覧（件数・チェック欄）、
 * 右：選んだファイルの前と後（行ごとに before → after と理由）、下：「書き換える」「閉じる」。
 * チェックを付けたファイルだけを書き換える。何も選ばずに閉じれば何も変えない（元の spec の 5.4）。
 */
export class NormalizeModal extends Modal {
  private readonly checked = new Set<string>()
  private previewPath: string
  private listEl!: HTMLElement
  private previewEl!: HTMLElement
  private applyBtn!: HTMLButtonElement

  constructor(
    app: App,
    private readonly plans: NormalizePlan[],
  ) {
    super(app)
    this.previewPath = plans[0].path
  }

  onOpen(): void {
    const { contentEl } = this
    contentEl.addClass('mw-normalize')
    this.titleEl.setText('書き方をそろえる')

    const body = contentEl.createDiv({ cls: 'mw-normalize-body' })
    this.listEl = body.createDiv({ cls: 'mw-normalize-list' })
    this.previewEl = body.createDiv({ cls: 'mw-normalize-preview' })

    const footer = contentEl.createDiv({ cls: 'mw-normalize-footer' })
    this.applyBtn = footer.createEl('button', { text: '書き換える', cls: 'mod-cta' })
    this.applyBtn.setAttr('data-testid', 'mw-normalize-apply')
    this.applyBtn.addEventListener('click', () => void this.apply())
    const closeBtn = footer.createEl('button', { text: '閉じる' })
    closeBtn.setAttr('data-testid', 'mw-normalize-close')
    closeBtn.addEventListener('click', () => this.close())

    this.renderList()
    this.renderPreview()
    this.updateApplyState()
  }

  onClose(): void {
    this.contentEl.empty()
  }

  /** 左の一覧：ファイルごとに、チェック欄・パス・件数 */
  private renderList(): void {
    this.listEl.empty()
    for (const plan of this.plans) {
      const row = this.listEl.createDiv({ cls: 'mw-normalize-file' })
      row.setAttr('data-testid', 'mw-normalize-file')
      row.setAttr('data-path', plan.path)
      if (plan.path === this.previewPath) row.addClass('is-selected')

      const box = row.createEl('input', { type: 'checkbox' })
      box.checked = this.checked.has(plan.path)
      box.addEventListener('change', () => {
        if (box.checked) this.checked.add(plan.path)
        else this.checked.delete(plan.path)
        this.updateApplyState()
      })
      box.addEventListener('click', (e) => e.stopPropagation())

      row.createSpan({ text: plan.path, cls: 'mw-normalize-path' })
      row.createSpan({ text: `${plan.edits.length} 件`, cls: 'mw-normalize-count' })
      // 行を押すと、右に前と後を出す（チェックとは別）
      row.addEventListener('click', () => {
        this.previewPath = plan.path
        this.renderList()
        this.renderPreview()
      })
    }
  }

  /** 右の前と後 */
  private renderPreview(): void {
    this.previewEl.empty()
    const plan = this.plans.find((p) => p.path === this.previewPath)
    if (!plan) return
    for (const e of plan.edits) {
      const item = this.previewEl.createDiv({ cls: 'mw-normalize-edit' })
      item.createDiv({ text: `${e.line + 1} 行目：${e.reason}`, cls: 'mw-normalize-reason' })
      item.createEl('pre', { text: e.before, cls: 'mw-normalize-before' }).setAttr('data-testid', 'mw-normalize-before')
      item.createEl('pre', { text: e.after, cls: 'mw-normalize-after' }).setAttr('data-testid', 'mw-normalize-after')
    }
  }

  /** 何も選んでいなければ「書き換える」を押せなくする */
  private updateApplyState(): void {
    this.applyBtn.disabled = this.checked.size === 0
  }

  /**
   * チェックを付けたファイルだけ書き換える。1 つのファイルは、そのファイルの全部の候補を 1 回の変更で当てる。
   * 位置がずれないように、書き換える直前の「いまの文字」（開いていれば、エディタの文字）から計画し直す。
   */
  private async apply(): Promise<void> {
    let changed = 0
    for (const plan of this.plans) {
      if (!this.checked.has(plan.path)) continue
      const text = await readCurrentText(this.app, plan.path)
      if (text === null) continue
      const edits = planNormalize(parseDocument(text, plan.path))
      if (edits.length === 0) continue
      if (await applyToFile(this.app, plan.path, edits.map((e) => e.change))) changed += 1
    }
    this.close()
    new Notice(`${changed} 個のファイルを書き換えました`)
  }
}
