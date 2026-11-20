// 4 つのビューで共通の「対象」の動き（TASK-52）。範囲の覚え方・メニューの選択・小窓・ボタンの文字をまとめる。
// 絞るのは「見せるもの」だけ。書き込みは、いつも全体の索引（plugin.index.index）から行う。
import { FuzzySuggestModal, TFile, type App } from 'obsidian'
import { scopeLabel, scopeProjects, type Scope } from 'mywork-md-parser'
import {
  LAST_FOLDER_KEY,
  LAST_QUERY_KEY,
  defaultScope,
  parseSavedScope,
  resolveScope,
  scopeKey,
  scopeKeys,
  scopeMenuOptions,
  type SavedScope,
  type ViewName,
} from '../features/scope'
import { viewsOf } from '../features/myview'
import { pickFolder } from './modals/folder-field'
import type { ScopeBar } from './scope-bar'
import type MyworkPlugin from '../main'

/** 保存したビューの名前の候補の小窓。選ばずに閉じたら null */
class ViewNameModal extends FuzzySuggestModal<string> {
  private chosen = false
  constructor(
    app: App,
    private readonly names: string[],
    private readonly onDone: (name: string | null) => void,
  ) {
    super(app)
    this.setPlaceholder('条件（保存したビュー）を選ぶ')
  }
  getItems(): string[] {
    return this.names
  }
  getItemText(name: string): string {
    return name
  }
  onChooseItem(name: string): void {
    this.chosen = true
    this.onDone(name)
  }
  onClose(): void {
    super.onClose()
    window.setTimeout(() => {
      if (!this.chosen) this.onDone(null)
    }, 0)
  }
}

function pickViewName(app: App, names: string[]): Promise<string | null> {
  return new Promise((resolve) => {
    let settled = false
    new ViewNameModal(app, names, (n) => {
      if (settled) return
      settled = true
      resolve(n)
    }).open()
  })
}

/** 「対象」の行を持つ 1 つのビューの、範囲の状態 */
export class ScopeController {
  constructor(
    private readonly plugin: MyworkPlugin,
    private readonly view: ViewName,
    private readonly bar: ScopeBar,
    /** 範囲が変わったとき（ビューが中身を作り直す） */
    private readonly onChanged: () => void,
    /** いまの案件（ガントだけ。カーソルのある案件 → 最後に出した案件） */
    private readonly currentProject: () => { path: string; name: string } | null = () => null,
  ) {}

  /** 覚えている範囲（壊れた値は、そのビューの初めの範囲） */
  saved(): SavedScope {
    return parseSavedScope(this.plugin.memory.get(scopeKey(this.view)), this.view)
  }

  private remember(next: SavedScope): void {
    this.plugin.memory.set(scopeKey(this.view), next)
  }

  /** 最後に触った Markdown のファイル（plugin.cursor → アクティブな md）。なければ null */
  activeFile(): string | null {
    const c = this.plugin.cursor?.path
    if (c) return c
    const f = this.plugin.app.workspace.getActiveFile()
    return f instanceof TFile && f.extension === 'md' ? f.path : null
  }

  /** いま出している「いま開いているファイル」（render で覚える。変わったら描き直す） */
  private shownFile: string | null = null

  /**
   * 範囲が「いま開いているファイル」のとき、最後に触った md が変わったら refresh を呼ぶ（カーソルの知らせを受ける）。
   * 戻り値で受けるのをやめる。ガントは「いまの案件」の追いかけもあるので、自分で onCursor を受ける。
   */
  watchFile(refresh: () => void): () => void {
    return this.plugin.onCursor(() => {
      if (this.saved().type === 'file' && this.activeFile() !== this.shownFile) refresh()
    })
  }

  /** 保存したビュー（最初からあるものも含む） */
  private views(): { name: string; conditions: import('mywork-md-parser').QueryConditions }[] {
    return viewsOf(this.plugin.settings.dashboard.views).map((v) => ({ name: v.name, conditions: v.conditions }))
  }

  /** 今の範囲（parser の Scope）。作れないとき（ファイルがない・その名前の条件がない・案件がない）は null */
  resolved(): Scope | null {
    return resolveScope(this.saved(), {
      activeFile: this.activeFile(),
      project: this.currentProject(),
      views: this.views(),
    })
  }

  /**
   * 範囲を当てる前の確かめ（カレンダー・かんばん）。vault なら絞らない（all）。
   * 範囲が作れない・当たるものが 0 件なら、空の文（empty）。それ以外は、絞る範囲（scope）。
   * alwaysPaths（カレンダーの `_calendar.md`・`_その他.md`）の予定は、範囲に関係なく当たるものに数える。
   */
  narrowPlan(alwaysPaths: string[]): { type: 'all' } | { type: 'empty'; text: string } | { type: 'scope'; scope: Scope } {
    if (this.saved().type === 'vault') return { type: 'all' }
    const scope = this.resolved()
    if (!scope) return { type: 'empty', text: this.emptyText(null) }
    const keys = scopeKeys(this.plugin.index.index, scope, this.plugin.host.getClock(), alwaysPaths)
    if (keys.tasks.size === 0 && keys.projects.size === 0) return { type: 'empty', text: this.emptyText(scope) }
    return { type: 'scope', scope }
  }

  /** ダッシュボード用：vault なら絞らない（'all'）。そのほかは今の範囲（作れないときは null。何も当たらない）。空の文は出さない */
  dashboardScope(): Scope | null | 'all' {
    return this.saved().type === 'vault' ? 'all' : this.resolved()
  }

  /** 空の文に出す、今の範囲の説明（`対象：…`）。作れなかった範囲の理由にも使う */
  emptyText(scope: Scope | null): string {
    const saved = this.saved()
    if (scope === null) {
      if (saved.type === 'file') return '対象：いま開いているファイル ― Markdown のファイルを開いてください'
      if (saved.type === 'query') return `対象：条件「${saved.name}」が見つかりません`
    }
    return `対象：${scope ? scopeLabel(scope) : '範囲'} に当たるものがありません`
  }

  /** 範囲を Vault 全体に戻す（空の文の `Vault 全体に戻す`） */
  resetToVault(): void {
    this.remember({ type: 'vault' })
    this.onChanged()
  }

  /** ボタンを今の範囲で描く。count は、その範囲の案件の数（絞っているときだけボタンに出す） */
  render(): void {
    const plugin = this.plugin
    this.shownFile = this.activeFile()
    const saved = this.saved()
    const scope = this.resolved()
    const index = plugin.index.index
    const memory = plugin.memory
    const lastFolder = memory.get<string>(LAST_FOLDER_KEY) ?? null
    const lastQuery = memory.get<string>(LAST_QUERY_KEY) ?? null
    const options = scopeMenuOptions(this.view, {
      projectCount: scopeProjects(index, { type: 'vault' }, plugin.host.getClock()).length,
      lastFolder: typeof lastFolder === 'string' && lastFolder !== '' ? lastFolder : null,
      lastQuery: typeof lastQuery === 'string' && lastQuery !== '' ? lastQuery : null,
      activeFile: this.activeFile(),
    })
    const narrowed = saved.type !== 'vault'
    // 範囲が作れないとき（ファイルがない・条件がない・案件がない）も、選んでいる範囲の名前を出す
    const buttonLabel = scope ? scopeLabel(scope) : this.fallbackLabel(saved)
    const count = narrowed ? `案件 ${scope ? scopeProjects(index, scope, plugin.host.getClock()).length : 0}` : undefined
    this.bar.update({
      options,
      value: saved.type,
      buttonLabel,
      count,
      narrowed,
      onselect: (id) => void this.onSelect(id as SavedScope['type']),
      onchange: (id) => void this.onChange(id as SavedScope['type']),
    })
  }

  private fallbackLabel(saved: SavedScope): string {
    switch (saved.type) {
      case 'file':
        return 'ファイル：なし'
      case 'query':
        return `条件：${saved.name}`
      case 'project':
        return '案件：なし'
      case 'folder':
        return `フォルダ：${saved.path}`
      default:
        return 'Vault 全体'
    }
  }

  /** メニューの行を選んだとき */
  private async onSelect(id: SavedScope['type']): Promise<void> {
    const memory = this.plugin.memory
    switch (id) {
      case 'vault':
      case 'file':
      case 'project':
        return this.apply({ type: id })
      case 'folder': {
        const last = memory.get<string>(LAST_FOLDER_KEY)
        if (typeof last === 'string' && last !== '') return this.apply({ type: 'folder', path: last })
        return this.chooseFolder()
      }
      case 'query': {
        const last = memory.get<string>(LAST_QUERY_KEY)
        if (typeof last === 'string' && this.views().some((v) => v.name === last)) return this.apply({ type: 'query', name: last })
        return this.chooseQuery()
      }
    }
  }

  /** 「変える…」を押したとき：フォルダ・条件は、いつも候補の小窓を出す */
  private async onChange(id: SavedScope['type']): Promise<void> {
    if (id === 'folder') return this.chooseFolder()
    if (id === 'query') return this.chooseQuery()
  }

  private async chooseFolder(): Promise<void> {
    const picked = await pickFolder(this.plugin.app)
    if (picked === null) return // 選ばずに閉じた：範囲は変えない
    this.plugin.memory.set(LAST_FOLDER_KEY, picked)
    this.apply({ type: 'folder', path: picked })
  }

  private async chooseQuery(): Promise<void> {
    const picked = await pickViewName(this.plugin.app, this.views().map((v) => v.name))
    if (picked === null) return
    this.plugin.memory.set(LAST_QUERY_KEY, picked)
    this.apply({ type: 'query', name: picked })
  }

  private apply(next: SavedScope): void {
    this.remember(next)
    this.onChanged()
  }

  /** 初めの範囲に戻す（開発・テスト用） */
  reset(): void {
    this.remember(defaultScope(this.view))
  }
}
