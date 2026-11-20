// 4 つのビューの「対象」（範囲）の覚え方と、parser の Scope への引き直し（Obsidian に触れない。単体テストする）。
// 「対象」は、拡張が各ビューへ渡すデータを絞る仕組み（G2）。覚えるのは名前だけで、条件の中身は持たない。
import { scopeEntries, scopeProjects, scopeTasks, type Clock, type QueryConditions, type Scope, type VaultIndex } from 'mywork-md-parser'
import { projectKey, taskKey } from '../bridge/dashboard'

export type ViewName = 'gantt' | 'calendar' | 'dashboard' | 'kanban'

/** 覚える形（条件の中身は持たず、名前だけ） */
export type SavedScope =
  | { type: 'vault' }
  | { type: 'folder'; path: string }
  | { type: 'query'; name: string }
  | { type: 'file' }
  | { type: 'project' }

/** そのビューの、覚える鍵（plugin.memory） */
export const scopeKey = (view: ViewName): string => `${view}.scope`

/** 最後に選んだフォルダ（末尾 `/`）・最後に選んだ条件（保存したビューの名前）。4 つのビューで共通 */
export const LAST_FOLDER_KEY = 'scope.lastFolder'
export const LAST_QUERY_KEY = 'scope.lastQuery'

/** 初めの範囲：ガントは「いまの案件」、ほかは Vault 全体 */
export function defaultScope(view: ViewName): SavedScope {
  return view === 'gantt' ? { type: 'project' } : { type: 'vault' }
}

/** 覚えた値を読む。壊れた値・そのビューで使えない値（ガント以外の project）は、そのビューの初めの範囲 */
export function parseSavedScope(v: unknown, view: ViewName): SavedScope {
  if (typeof v !== 'object' || v === null) return defaultScope(view)
  const o = v as Record<string, unknown>
  switch (o.type) {
    case 'vault':
      return { type: 'vault' }
    case 'file':
      return { type: 'file' }
    case 'project':
      return view === 'gantt' ? { type: 'project' } : defaultScope(view)
    case 'folder':
      return typeof o.path === 'string' ? { type: 'folder', path: o.path } : defaultScope(view)
    case 'query':
      return typeof o.name === 'string' && o.name !== '' ? { type: 'query', name: o.name } : defaultScope(view)
    default:
      return defaultScope(view)
  }
}

/** 引き直しに要る、今の状態 */
export interface ScopeContext {
  /** いま開いている（最後に触った）Markdown のファイルのパス。なければ null */
  activeFile: string | null
  /** いまの案件（ガントだけ）。なければ null */
  project: { path: string; name: string } | null
  /** 保存したビュー（最初からあるビューも含む）の名前と条件 */
  views: { name: string; conditions: QueryConditions }[]
}

/**
 * 覚えた形から、parser の Scope を作る。作れないとき（ファイルがない・その名前の条件がない・案件がない）は null。
 */
export function resolveScope(saved: SavedScope, ctx: ScopeContext): Scope | null {
  switch (saved.type) {
    case 'vault':
      return { type: 'vault' }
    case 'folder':
      return { type: 'folder', path: saved.path }
    case 'query': {
      const view = ctx.views.find((v) => v.name === saved.name)
      return view ? { type: 'query', name: saved.name, conditions: view.conditions } : null
    }
    case 'file':
      return ctx.activeFile ? { type: 'file', path: ctx.activeFile } : null
    case 'project':
      return ctx.project ? { type: 'project', path: ctx.project.path, name: ctx.project.name } : null
  }
}

/** フォルダの名前（末尾 `/` を除いた最後の部分。`総務/部/` → `部`）。メニューの `フォルダ：総務` に使う */
export function folderName(path: string): string {
  const parts = path.split('/').filter((s) => s !== '')
  return parts[parts.length - 1] ?? ''
}

/** ファイルの名前（フォルダなし） */
export function fileName(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1)
}

/** 「対象」のメニューの 1 行（ScopeButton の options と同じ形） */
export interface ScopeMenuOption {
  id: SavedScope['type']
  label: string
  sub?: string
  changeLabel?: string
}

/**
 * 「対象」のメニューの選択肢（上から。モック 1）。
 * - vault：`Vault 全体` ＋ 右に `案件 <全部の案件の数>`
 * - folder：`フォルダ：<最後に選んだフォルダ>`（なければ `フォルダ…`）＋ `変える…`
 * - query：`条件：<最後に選んだ条件>`（なければ `条件…`）＋ `変える…`
 * - file：`いま開いているファイル` ＋ 右にファイルの名前（なければ `なし`）
 * - project：`いまの案件` ＋ 右に `ガントだけ`（ガントだけ）
 */
export function scopeMenuOptions(
  view: ViewName,
  s: { projectCount: number; lastFolder: string | null; lastQuery: string | null; activeFile: string | null },
): ScopeMenuOption[] {
  const out: ScopeMenuOption[] = [
    { id: 'vault', label: 'Vault 全体', sub: `案件 ${s.projectCount}` },
    { id: 'folder', label: s.lastFolder ? `フォルダ：${folderName(s.lastFolder)}` : 'フォルダ…', changeLabel: '変える…' },
    { id: 'query', label: s.lastQuery ? `条件：${s.lastQuery}` : '条件…', changeLabel: '変える…' },
    { id: 'file', label: 'いま開いているファイル', sub: s.activeFile ? fileName(s.activeFile) : 'なし' },
  ]
  if (view === 'gantt') out.push({ id: 'project', label: 'いまの案件', sub: 'ガントだけ' })
  return out
}

/** 範囲に当たるものの鍵の集まり（TASK-53）。「全体から作ってから、範囲に当たるものだけを残す」ための材料 */
export interface ScopeKeys {
  /** 範囲に当たるタスク・予定の鍵（taskKey） */
  tasks: Set<string>
  /** 範囲に当たる案件の鍵（projectKey） */
  projects: Set<string>
  /** 範囲が folder・file のとき、範囲に入るパス（＋ alwaysPaths）。vault・query は null */
  paths: Set<string> | null
}

/**
 * 範囲に当たるタスク・予定・案件の鍵と、パスの集まりを作る。alwaysPaths は、範囲に関係なくいつも含めるファイル
 * （カレンダーが `_calendar.md`・`_その他.md` を渡す）。scope が null（範囲が作れない）なら、何も当たらない。
 */
export function scopeKeys(index: VaultIndex, scope: Scope | null, clock: Clock, alwaysPaths: string[]): ScopeKeys {
  // 範囲が作れない（開いているファイルがない・その名前の条件がない）ときは、どのパスにも当たらない範囲として扱う（alwaysPaths だけ残る）
  const s: Scope = scope ?? { type: 'folder', path: '\u0000' }
  const tasks = new Set<string>()
  for (const r of scopeTasks(index, s, clock, { includeClosed: true, alwaysPaths })) tasks.add(taskKey(r.path, r.item.line))
  for (const r of scopeEntries(index, s, clock, { alwaysPaths })) tasks.add(taskKey(r.path, r.item.line))
  const projects = new Set(scopeProjects(index, s, clock).map(projectKey))
  let paths: Set<string> | null = null
  if (s.type === 'folder' || s.type === 'file') {
    const inScope = (p: string): boolean => (s.type === 'folder' ? p.startsWith(s.path) : p === s.path)
    paths = new Set([...index.paths().filter(inScope), ...alwaysPaths])
  }
  return { tasks, projects, paths }
}
