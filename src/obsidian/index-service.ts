import { TFile, type App, type EventRef } from 'obsidian'
import { VaultIndex } from 'mywork-md-parser'
import type { MyworkSettings } from '../settings/settings'
import { isEmbeddedEditor } from './embedded-editor'

/** 待ちの表の中身: 保存（update）・消す（remove）・エディタの文字（保存を待たずに入れる。TASK-97） */
type Pending = 'update' | 'remove' | { text: string }

const isMarkdown = (f: unknown): f is TFile => f instanceof TFile && f.extension === 'md'

/**
 * Vault 全体の索引（VaultIndex）を、Vault の変化に合わせて保つ（doc-21 の 3.3）。
 * 設定の parser の部分（置き場所・時間など）が変わったら、索引を作り直す。
 */
export class IndexService {
  private current: VaultIndex
  private parserKey: string
  private readonly listeners = new Set<(paths: string[]) => void>()
  /** まとめて処理する待ちのパス（update＝読み直す、remove＝消す、{text}＝エディタの文字） */
  private readonly pending = new Map<string, Pending>()
  /** パスごとに、エディタから入れた最後の文字。保存（modify）の文字が同じなら、索引にも知らせにも入れない（二重にしない） */
  private readonly fromEditor = new Map<string, string>()
  private timer: ReturnType<typeof setTimeout> | null = null
  private refs: EventRef[] = []
  private wsRefs: EventRef[] = []

  constructor(
    private readonly app: App,
    private readonly getSettings: () => MyworkSettings,
  ) {
    this.parserKey = JSON.stringify(getSettings().parser)
    this.current = new VaultIndex(getSettings().parser)
  }

  /** 今の索引（設定が変わって作り直すと別のものになるので、持ち続けずにここから読む） */
  get index(): VaultIndex {
    return this.current
  }

  /** 全部の md を cachedRead して索引に入れる。設定の parser が変わっていたら作り直す */
  async loadAll(): Promise<void> {
    this.parserKey = JSON.stringify(this.getSettings().parser)
    // 作り直した索引は Vault の文字で入るので、エディタから入れた文字の控えも空にする
    this.fromEditor.clear()
    const next = new VaultIndex(this.getSettings().parser)
    const files = this.app.vault.getMarkdownFiles()
    const texts = await Promise.all(files.map((f) => this.app.vault.cachedRead(f)))
    files.forEach((f, i) => next.setFile(f.path, texts[i]))
    this.current = next
    this.notify(files.map((f) => f.path))
  }

  /** 設定が変わったあとに呼ぶ。parser の部分が変わっていれば作り直す（変わっていなければ何もしない） */
  async applySettingsChange(): Promise<void> {
    if (JSON.stringify(this.getSettings().parser) !== this.parserKey) await this.loadAll()
  }

  /** 変化したパスの一覧を、設定 refreshDelayMs（既定 150ms）の待ちのあとにまとめて知らせる。戻り値で見張りをやめる */
  onChange(cb: (paths: string[]) => void): () => void {
    this.listeners.add(cb)
    return () => this.listeners.delete(cb)
  }

  /** Vault の create・modify・delete・rename を見張る。unwatch で外す（プラグインの onunload） */
  watch(): void {
    const vault = this.app.vault
    this.refs.push(
      vault.on('create', (f) => isMarkdown(f) && this.queue(f.path, 'update')),
      vault.on('modify', (f) => isMarkdown(f) && this.queue(f.path, 'update')),
      vault.on('delete', (f) => isMarkdown(f) && this.queue(f.path, 'remove')),
      vault.on('rename', (f, oldPath) => {
        if (!isMarkdown(f)) return
        this.queue(oldPath, 'remove')
        this.queue(f.path, 'update')
      }),
    )
    // エディタの変更（打った文字・カレンダーやガントからの cm.dispatch）は、保存（modify）を待たずに索引へ入れる（TASK-97）
    this.wsRefs.push(
      this.app.workspace.on('editor-change', (editor, info) => {
        const file = info.file
        if (!isMarkdown(file)) return
        // 差し込みの中の埋め込みエディタは、元のファイルの範囲の文字だけを持つ。ファイルの全文として入れない（保存の modify を待つ）
        if (isEmbeddedEditor(editor, info)) return
        this.queue(file.path, { text: editor.getValue() })
      }),
    )
  }

  unwatch(): void {
    for (const ref of this.refs) this.app.vault.offref(ref)
    this.refs = []
    for (const ref of this.wsRefs) this.app.workspace.offref(ref)
    this.wsRefs = []
    if (this.timer) clearTimeout(this.timer)
    this.timer = null
  }

  private queue(path: string, kind: Pending): void {
    const waiting = this.pending.get(path)
    // 待ちの表にエディタの文字があり、新しいのが保存（update）なら、エディタの文字の方が新しいので残す
    if (typeof waiting === 'object' && kind === 'update') return
    this.pending.set(path, kind)
    if (this.timer) return
    // 待ちは設定から毎回読む（設定を変えたら次の待ちから効く）
    this.timer = setTimeout(() => void this.flush(), this.getSettings().refreshDelayMs)
  }

  /** 待ちのパスを索引に反映して、索引が本当に変わったパスだけを知らせる */
  private async flush(): Promise<void> {
    this.timer = null
    const batch = [...this.pending]
    this.pending.clear()
    const changed: string[] = []
    for (const [path, kind] of batch) {
      if (typeof kind === 'object') {
        // エディタの文字。前に入れた文字と同じなら何もしない
        if (this.fromEditor.get(path) === kind.text) continue
        this.current.setFile(path, kind.text)
        this.fromEditor.set(path, kind.text)
        changed.push(path)
        continue
      }
      const file = this.app.vault.getAbstractFileByPath(path)
      if (kind === 'update' && isMarkdown(file)) {
        const text = await this.app.vault.cachedRead(file)
        // 保存（modify）の文字が、エディタから入れた文字と同じなら、もう索引にある（二重に描き直さない）
        if (this.fromEditor.get(path) === text) continue
        this.current.setFile(path, text)
        this.fromEditor.delete(path)
        changed.push(path)
      } else {
        // 消された・名前が変わった（旧い名前）。ファイルがもう無いときの update も消す
        this.current.removeFile(path)
        this.fromEditor.delete(path)
        changed.push(path)
      }
    }
    if (changed.length > 0) this.notify(changed)
  }

  private notify(paths: string[]): void {
    for (const cb of this.listeners) cb(paths)
  }
}
