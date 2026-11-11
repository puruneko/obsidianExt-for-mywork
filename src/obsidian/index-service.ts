import { TFile, type App, type EventRef } from 'obsidian'
import { VaultIndex } from 'mywork-md-parser'
import type { MyworkSettings } from '../settings/settings'

/** 変化をまとめて知らせるまでの時間（ミリ秒） */
const DEBOUNCE_MS = 200

const isMarkdown = (f: unknown): f is TFile => f instanceof TFile && f.extension === 'md'

/**
 * Vault 全体の索引（VaultIndex）を、Vault の変化に合わせて保つ（doc-21 の 3.3）。
 * 設定の parser の部分（置き場所・時間など）が変わったら、索引を作り直す。
 */
export class IndexService {
  private current: VaultIndex
  private parserKey: string
  private readonly listeners = new Set<(paths: string[]) => void>()
  /** まとめて処理する待ちのパス（update＝読み直す、remove＝消す） */
  private readonly pending = new Map<string, 'update' | 'remove'>()
  private timer: ReturnType<typeof setTimeout> | null = null
  private refs: EventRef[] = []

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

  /** 変化したパスの一覧を、200ms にまとめて知らせる。戻り値で見張りをやめる */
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
  }

  unwatch(): void {
    for (const ref of this.refs) this.app.vault.offref(ref)
    this.refs = []
    if (this.timer) clearTimeout(this.timer)
    this.timer = null
  }

  private queue(path: string, kind: 'update' | 'remove'): void {
    this.pending.set(path, kind)
    if (this.timer) return
    this.timer = setTimeout(() => void this.flush(), DEBOUNCE_MS)
  }

  /** 待ちのパスを索引に反映して、変化を知らせる */
  private async flush(): Promise<void> {
    this.timer = null
    const batch = [...this.pending]
    this.pending.clear()
    for (const [path, kind] of batch) {
      const file = this.app.vault.getAbstractFileByPath(path)
      if (kind === 'update' && isMarkdown(file)) {
        this.current.setFile(path, await this.app.vault.cachedRead(file))
      } else {
        // 消された・名前が変わった（旧い名前）。ファイルがもう無いときの update も消す
        this.current.removeFile(path)
      }
    }
    this.notify(batch.map(([p]) => p))
  }

  private notify(paths: string[]): void {
    for (const cb of this.listeners) cb(paths)
  }
}
