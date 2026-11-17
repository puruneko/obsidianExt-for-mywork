import { Modal, type App } from 'obsidian'
import { pathPreview } from '../../features/folders'
import { newShelfPath, type ShelfChoice } from '../../features/templates'
import { mountFolderField } from './folder-field'

/** 選んだ案件ファイル（既存のファイルのパス、または新しい案件ファイルの名前） */
export type ShelfPick = { type: 'existing'; path: string } | { type: 'new'; name: string; folder: string }

export interface NewProjectModalOptions {
  title: string
  okLabel: string
  /** 「置くフォルダ」の初めの値（覚えていたフォルダ。末尾 `/`。Vault の直下は ''）。choices があるときだけ使う */
  initialFolder?: string
  /** 案件ファイルの候補。null なら案件ファイルを聞かない（案件のテンプレートを、いまの場所に入れるとき） */
  choices: ShelfChoice[] | null
  /** 画面が閉じたとき（決めて閉じたときも、やめたときも）に呼ぶ */
  onClosed?: () => void
}

/**
 * 新しい案件の名前（と入れる案件ファイル）を聞く小さな画面（doc-20 の 1.8）。
 * onSubmit は、足りない・使えないときにエラーの文字を返す（画面は開いたまま、エラーを出す）。通れば null（画面を閉じる）。
 * 案件ファイルの既定は choices の最初（今開いている案件ファイルがあればそれ）。「新しい案件ファイル…」を選ぶと、名前の欄が出る。
 */
export class NewProjectModal extends Modal {
  /** 「置くフォルダ」の今の値 */
  private folder: string

  constructor(
    app: App,
    private readonly opts: NewProjectModalOptions,
    private readonly onSubmit: (name: string, shelf: ShelfPick | null) => string | null | Promise<string | null>,
  ) {
    super(app)
    this.folder = opts.initialFolder ?? ''
  }

  onOpen(): void {
    const { contentEl } = this
    contentEl.addClass('mw-new-project')
    this.titleEl.setText(this.opts.title)

    const nameInput = this.row('案件の名前', 'mw-np-name').createEl('input', { type: 'text', placeholder: '例：展示会の準備' })
    nameInput.setAttr('data-testid', 'mw-np-name')

    let select: HTMLSelectElement | null = null
    let newShelfInput: HTMLInputElement | null = null
    const choices = this.opts.choices
    if (choices) {
      const shelfRow = this.row('入れる案件ファイル', 'mw-np-shelf-row')
      select = shelfRow.createEl('select')
      select.setAttr('data-testid', 'mw-np-shelf')
      choices.forEach((c, i) => select?.createEl('option', { text: c.label, value: String(i) }))
      const newRow = this.row('新しい案件ファイルの名前', 'mw-np-newshelf-row')
      newShelfInput = newRow.createEl('input', { type: 'text', placeholder: '例：イベント' })
      newShelfInput.setAttr('data-testid', 'mw-np-newshelf')
      // 新しい案件ファイルを選んだときだけ、名前の下に「置くフォルダ」の行と、できるパスの文字を出す
      const field = mountFolderField(newRow.parentElement ?? contentEl, this.app, this.folder, (f) => {
        this.folder = f
        sync()
      })
      // mountFolderField は末尾に足すので、新しい案件ファイルの名前の行の直後へ動かす
      newRow.after(field.row)
      const preview = createDiv({ cls: 'mw-np-path' })
      preview.setAttr('data-testid', 'mw-np-path')
      field.row.after(preview)
      newRow.addClass('mw-np-newshelf')
      const sync = () => {
        const isNew = choices[Number(select?.value ?? 0)]?.path === null
        newRow.toggleClass('mw-hidden', !isNew)
        field.row.toggleClass('mw-hidden', !isNew)
        preview.toggleClass('mw-hidden', !isNew)
        const made = newShelfPath(newShelfInput?.value ?? '', this.folder)
        preview.setText(made.ok ? pathPreview(made.path) : '')
      }
      select.addEventListener('change', sync)
      newShelfInput.addEventListener('input', sync)
      sync()
    }

    const error = contentEl.createDiv({ cls: 'mw-np-error' })
    error.setAttr('data-testid', 'mw-np-error')

    const submit = async () => {
      let shelf: ShelfPick | null = null
      if (choices && select) {
        const choice = choices[Number(select.value)]
        shelf = choice.path === null ? { type: 'new', name: newShelfInput?.value ?? '', folder: this.folder } : { type: 'existing', path: choice.path }
      }
      const message = await this.onSubmit(nameInput.value, shelf)
      if (message === null) this.close()
      else error.setText(message)
    }
    for (const input of [nameInput, ...(newShelfInput ? [newShelfInput] : [])]) {
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') void submit()
      })
    }
    const footer = contentEl.createDiv({ cls: 'mw-np-footer' })
    const ok = footer.createEl('button', { text: this.opts.okLabel, cls: 'mod-cta' })
    ok.setAttr('data-testid', 'mw-np-ok')
    ok.addEventListener('click', () => void submit())
    footer.createEl('button', { text: 'やめる' }).addEventListener('click', () => this.close())
    nameInput.focus()
  }

  onClose(): void {
    this.contentEl.empty()
    this.opts.onClosed?.()
  }

  private row(label: string, testId: string): HTMLElement {
    const row = this.contentEl.createDiv({ cls: 'mw-np-row' })
    row.setAttr('data-testid', `${testId}-row`)
    row.createEl('label', { text: label })
    return row
  }
}
