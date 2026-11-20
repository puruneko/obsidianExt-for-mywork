import { FuzzySuggestModal, TFolder, type App } from 'obsidian'
import { folderChoices, folderLabel, normalizeFolderPath, parseRememberedFolder } from '../../features/folders'
import type MyworkPlugin from '../../main'

/** Obsidian のフォルダの候補から選ぶ小窓。いちばん上は「（Vault の直下）」。選ばずに閉じたら null */
class FolderSuggestModal extends FuzzySuggestModal<string> {
  private chosen = false

  constructor(
    app: App,
    private readonly onDone: (folder: string | null) => void,
  ) {
    super(app)
    this.setPlaceholder('置くフォルダを選ぶ')
  }

  getItems(): string[] {
    const folders = this.app.vault
      .getAllLoadedFiles()
      .filter((f): f is TFolder => f instanceof TFolder && !f.isRoot())
      .map((f) => f.path)
    return folderChoices(folders)
  }

  getItemText(folder: string): string {
    return folderLabel(folder)
  }

  onChooseItem(folder: string): void {
    this.chosen = true
    this.onDone(folder)
  }

  onClose(): void {
    super.onClose()
    // 選んだときは onChooseItem が先か後かが決まっていないので、1 回待ってから「選ばなかった」を知らせる
    window.setTimeout(() => {
      if (!this.chosen) this.onDone(null)
    }, 0)
  }
}

/** フォルダの候補の小窓を出し、選んだフォルダ（末尾に `/`。Vault の直下は ''）を返す。選ばずに閉じたら null */
export function pickFolder(app: App): Promise<string | null> {
  return new Promise((resolve) => {
    let settled = false
    new FolderSuggestModal(app, (f) => {
      if (settled) return
      settled = true
      resolve(f)
    }).open()
  })
}

/**
 * 覚えたフォルダ（plugin.memory の key）を返す。覚えていない・もうない（消された・名前が変わった）ときは null。
 * Vault の直下（''）を覚えているときは ''。
 */
export function rememberedFolder(plugin: MyworkPlugin, key: string): string | null {
  const f = parseRememberedFolder(plugin.memory.get(key))
  if (f === null) return null
  if (f === '') return ''
  return plugin.app.vault.getAbstractFileByPath(f.replace(/\/$/, '')) instanceof TFolder ? f : null
}

/** 選んだフォルダを覚える */
export function rememberFolder(plugin: MyworkPlugin, key: string, folder: string): void {
  plugin.memory.set(key, normalizeFolderPath(folder))
}

/**
 * 置くフォルダを、覚えたものから返す。覚えていなければ（初めて・もうない）フォルダの候補の小窓を出して選ばせ、覚える。
 * 選ばずに閉じたら null（呼ぶ側は何も作らない）。
 */
export async function folderForCreate(plugin: MyworkPlugin, key: string): Promise<string | null> {
  const known = rememberedFolder(plugin, key)
  if (known !== null) return known
  const picked = await pickFolder(plugin.app)
  if (picked === null) return null
  rememberFolder(plugin, key, picked)
  return picked
}

/** コマンド「…を置くフォルダを変える」の本体：候補の小窓を出し、選んだら覚える（選ばずに閉じたら何もしない） */
export async function changeFolder(plugin: MyworkPlugin, key: string): Promise<void> {
  const picked = await pickFolder(plugin.app)
  if (picked !== null) rememberFolder(plugin, key, picked)
}

/**
 * 小窓の中の 1 行「置くフォルダ　<今のフォルダ>　[変える…]」を作る。
 * 変える… を押すとフォルダの候補の小窓を出し、選ぶと行の文字が変わって onChange を呼ぶ（選ばずに閉じたら前のまま）。
 */
export function mountFolderField(
  parent: HTMLElement,
  app: App,
  initial: string,
  onChange: (folder: string) => void,
): { getValue(): string; row: HTMLElement } {
  let value = initial
  const row = parent.createDiv({ cls: 'mw-np-row mw-folder-field' })
  row.setAttr('data-testid', 'mw-folder-field')
  row.createEl('label', { text: '置くフォルダ' })
  const text = row.createSpan({ cls: 'mw-folder-text', text: folderLabel(value) })
  text.setAttr('data-testid', 'mw-folder-text')
  const button = row.createEl('button', { text: '変える…' })
  button.setAttr('data-testid', 'mw-folder-change')
  button.addEventListener('click', () => {
    void pickFolder(app).then((f) => {
      if (f === null) return
      value = f
      text.setText(folderLabel(value))
      onChange(value)
    })
  })
  return { getValue: () => value, row }
}
