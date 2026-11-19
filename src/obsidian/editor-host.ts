import { MarkdownView, Notice, TFile, editorInfoField } from 'obsidian'
import type { EditorState } from '@codemirror/state'
import type { Clock, VaultIndex } from 'mywork-md-parser'
import { DEFAULT_EDITOR_SETTINGS } from 'mywork-md-editor'
import type { EditorHost, EditorSettings } from 'mywork-md-editor'
import type MyworkPlugin from '../main'
import { isSourceState } from '../features/source-mode'

const pad = (n: number) => String(n).padStart(2, '0')

/** PC の今の時刻（地方時）。now は日付つき（parser は now.slice(11, 16) で時刻を読む） */
export function clockFromDate(d: Date): Clock {
  const today = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  return { today, now: `${today}T${pad(d.getHours())}:${pad(d.getMinutes())}` }
}

/**
 * markdownEditor の EditorHost を、Obsidian の Vault・設定・時計でつなぐ（doc-21 の 3.5）。
 * エディタの部品は Obsidian に依存しないので、ファイル・設定・時計はすべてここから渡す。
 */
export class ObsidianEditorHost implements EditorHost {
  private active = true

  constructor(private readonly plugin: MyworkPlugin) {}

  /** 読み込みの失敗・無効化のあとに呼ぶ。以後 isActive() は false になり、エディタの部品は何もしない */
  deactivate(): void {
    this.active = false
  }

  /** プラグインがまだ動いているか（markdownEditor の EditorHost の isActive?() に答える） */
  isActive(): boolean {
    return this.active
  }

  /** そのエディタ（state）が開いているファイルのパス。Obsidian ではエディタごとにファイルが違う */
  getPath(state?: EditorState): string {
    return state?.field(editorInfoField, false)?.file?.path ?? ''
  }

  /**
   * そのエディタ（state）がソースモードか。エディタの持ち主（editorInfoField）が MarkdownView のときだけ、その state を読む。
   * 差し込みの中の小さなエディタは持ち主が MarkdownView ではないので、false（ライブプレビューの形）になる。
   * editorInfoField は公開の型にあるが、モードを表す値（source）は公開の型にないため、getState() の値を isSourceState で読む。
   */
  isSourceMode(state?: EditorState): boolean {
    const owner = state?.field(editorInfoField, false)
    return owner instanceof MarkdownView && isSourceState(owner.getState())
  }

  getClock(): Clock {
    return clockFromDate(new Date())
  }

  /** MyworkSettings から EditorSettings を作る。dateHintPatterns は設定画面に出さず、部品の既定を使う */
  getSettings(): EditorSettings {
    const s = this.plugin.settings
    return {
      parser: s.parser,
      quickDays: s.quickDays,
      dateHintEnabled: s.dateHintEnabled,
      dateHintPatterns: DEFAULT_EDITOR_SETTINGS.dateHintPatterns,
      askGoalOnStart: s.askGoalOnStart,
      tagStyles: s.tagStyles,
    }
  }

  getIndex(): VaultIndex {
    return this.plugin.index.index
  }

  async readFile(path: string): Promise<string | null> {
    const file = this.plugin.app.vault.getAbstractFileByPath(path)
    return file instanceof TFile ? this.plugin.app.vault.cachedRead(file) : null
  }

  async writeFile(path: string, text: string): Promise<void> {
    const vault = this.plugin.app.vault
    const file = vault.getAbstractFileByPath(path)
    if (file instanceof TFile) await vault.modify(file, text)
    else await vault.create(path, text)
  }

  onFileChanged(cb: (path: string) => void): () => void {
    const vault = this.plugin.app.vault
    const ref = vault.on('modify', (f) => cb(f.path))
    return () => vault.offref(ref)
  }

  /** ファイルを開き、line（0 始まり）があればその行へ移る */
  openFile(path: string, line?: number): void {
    const app = this.plugin.app
    void app.workspace.openLinkText(path, '', false).then(() => {
      if (line === undefined) return
      const editor = app.workspace.getActiveViewOfType(MarkdownView)?.editor
      if (!editor) return
      const pos = { line: Math.min(line, editor.lastLine()), ch: 0 }
      editor.setCursor(pos)
      editor.scrollIntoView({ from: pos, to: pos }, true)
    })
  }

  notify(message: string): void {
    new Notice(message, 3000)
  }

  get remember() {
    return this.plugin.memory
  }
}
