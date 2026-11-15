import { Notice, TFile } from 'obsidian'
import { captureChange, captureText } from '../../features/capture'
import { applyToFile, readCurrentText } from '../apply'
import { ensureFolders } from '../templates'
import { PromptModal } from './prompt'
import type MyworkPlugin from '../../main'

/**
 * すばやく書き留める：1 行の入力の小さな画面。Enter で `_その他.md`（設定の「案件でないもののファイル」）の最後に
 * `- [ ] <文>` を足す（ファイルを開かない。なければ作る）。空のまま Enter なら何もせず閉じる。
 */
export function openCapture(plugin: MyworkPlugin): void {
  new PromptModal(
    plugin.app,
    { title: 'すばやく書き留める', label: '内容', placeholder: '例：牛乳を買う', okLabel: '書き留める', testId: 'mw-capture' },
    (text) => capture(plugin, text),
  ).open()
}

/** 文を `_その他.md` の最後に足して「書き留めました」を 2 秒出す。空の文は何もしない */
export async function capture(plugin: MyworkPlugin, sentence: string): Promise<void> {
  const { app } = plugin
  const path = plugin.settings.parser.otherFile
  const file = app.vault.getAbstractFileByPath(path)
  if (file instanceof TFile) {
    // エディタで開いていれば、保存前の編集も含めた文字から位置を決める
    const current = (await readCurrentText(app, path)) ?? ''
    const change = captureChange(current, sentence)
    if (!change) return
    await applyToFile(app, path, [change])
  } else {
    const text = captureText(null, sentence)
    if (text === null) return
    await ensureFolders(app, path)
    await app.vault.create(path, text)
  }
  new Notice('書き留めました', 2000)
}
