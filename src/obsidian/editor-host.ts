import { MarkdownView, Notice, TFile, editorInfoField, editorLivePreviewField } from 'obsidian'
import type { EditorState } from '@codemirror/state'
import type { Clock, VaultIndex } from 'mywork-md-parser'
import { DEFAULT_EDITOR_SETTINGS, normalizeTimeStep } from 'mywork-md-editor'
import type { EditorHost, EditorSettings, EmbeddedEditorHandle, EmbeddedEditorRequest } from 'mywork-md-editor'
import { createEmbeddedEditor, isEmbeddedState } from './embedded-editor'
import type MyworkPlugin from '../main'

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
   * そのエディタ（state）がソースモードか。取引のたびに、Obsidian の公開の値（editorLivePreviewField）を読む（TASK-65）。
   * ライブプレビューの値が false のときだけ、ソースモード。値がない state はライブプレビューとして扱う。
   * エディタの持ち主（editorInfoField）が MarkdownView でないとき（差し込みの中の小さなエディタ）は、false（今と同じ）。
   * 差し込みの中のエディタは、markdownEditor の childHostOf が外のエディタのモードを読むので、この関数は外のエディタだけ（M26）。
   */
  readSourceMode(state: EditorState): boolean {
    // 外のエディタ（MarkdownView）と、埋め込みエディタの編集欄（印つき。TASK-143）だけがモードを持つ
    if (!(state.field(editorInfoField, false) instanceof MarkdownView) && !isEmbeddedState(state)) return false
    return !(state.field(editorLivePreviewField, false) ?? true)
  }

  /**
   * 部品が readSourceMode を使わないときの読み方。state がないときは false（ライブプレビュー）。
   * 差し込みの中のエディタは markdownEditor の childHostOf が追うので、ここには来ない（外のエディタだけ。M26）。
   */
  isSourceMode(state?: EditorState): boolean {
    return state ? this.readSourceMode(state) : false
  }

  /** 差し込みの中の編集欄を、Obsidian の埋め込みエディタで出す（M94）。作れないときは null（markdownEditor 自前の中のエディタになる） */
  createEmbeddedEditor(container: HTMLElement, req: EmbeddedEditorRequest): EmbeddedEditorHandle | null {
    return createEmbeddedEditor(this.plugin.app, container, req)
  }

  /**
   * 候補の一覧などが収まる画面の下端（px）。Obsidian のステータスバー（.status-bar）の上端。ステータスバーが無いときは窓の高さ。
   * 下端がステータスバーに重なると、一覧の最後の項目が押せない（TASK-160。markdownEditor の EditorHost.viewportBottom?）
   */
  viewportBottom(): number {
    return document.querySelector('.status-bar')?.getBoundingClientRect().top ?? window.innerHeight
  }

  getClock(): Clock {
    return clockFromDate(new Date())
  }

  /** MyworkSettings から EditorSettings を作る。dateHintEnabled・dateHintPatterns は使われないので、部品の既定を使う */
  getSettings(): EditorSettings {
    const s = this.plugin.settings
    return {
      parser: s.parser,
      quickDays: s.quickDays,
      // 自動の日時の候補は M20（markdownEditor）でやめた。型に残る項目は部品の既定を渡す（使われない。TASK-75）
      dateHintEnabled: DEFAULT_EDITOR_SETTINGS.dateHintEnabled,
      dateHintPatterns: DEFAULT_EDITOR_SETTINGS.dateHintPatterns,
      // 日時ヘルパーの刻みは設定から渡す（TASK-84）。保存が壊れていても、部品の選べる値に正規化する（外れたら 15 分）
      timeStepMinutes: normalizeTimeStep(s.timeStepMinutes),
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
