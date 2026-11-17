// 案件のテンプレートとプリセット、新しい案件の名前・案件ファイルの決まり（Obsidian に触れない。単体テストする）。
// 言葉と形は doc-20 の 1.8（元の spec の A3・5.1.1）。

/** 案件の名前を入れる場所 */
export const PROJECT_NAME_PLACEHOLDER = '{{案件名}}'

/** 案件のプリセット（元の spec の A3 の 1・2。ゴールと期限だけ、見出しは「タスク」「メモ」、最初の区切りを 1 つ） */
const PROJECT_PRESET = `# ${PROJECT_NAME_PLACEHOLDER}
- @ゴール:
- @期限:

## タスク
- 最初の区切り
  - @期限:
  - [ ]

## メモ
`

export type PresetName = '案件' | '区切り' | '依頼' | 'リマインド' | '会議の見出し'

/** 最初から入れておくプリセット 5 つ（元の spec の A3 の 9）。それぞれにコマンド「テンプレート：<名前>を入れる」がある */
export const PRESETS: readonly { name: PresetName; text: string }[] = [
  { name: '案件', text: PROJECT_PRESET },
  { name: '区切り', text: `- 名前\n  - @期限:\n  - [ ]\n` },
  { name: '依頼', text: `- [ ] ##依頼\n  - @関係者:\n  - @実施日時:\n` },
  { name: 'リマインド', text: `- [ ] ##リマインド\n  - @実施日時:\n` },
  { name: '会議の見出し', text: `## 準備\n\n## メモ\n\n## 決まったこと\n\n## 宿題\n` },
]

/** テンプレートの 1 つ（preset：最初から入っているもの、file：テンプレートのフォルダの md） */
export interface TemplateEntry {
  name: string
  text: string
  source: 'preset' | 'file'
}

/**
 * 新しい案件の文字。templateText（設定のファイルの中身）がなければ元の spec の A3 の形。
 * {{案件名}} を、すべて名前にする。
 */
export function projectTemplate(name: string, templateText?: string): string {
  const base = templateText && templateText.trim() !== '' ? templateText : PROJECT_PRESET
  const text = base.split(PROJECT_NAME_PLACEHOLDER).join(name)
  return text.endsWith('\n') ? text : `${text}\n`
}

/**
 * プリセットに、テンプレートのフォルダの md（名前と中身）を重ねる。
 * 名前がプリセットと同じなら、そのプリセットを上書きする。違う名前は、プリセットのあとに名前の順で足す。
 * フォルダが空・ないなら、プリセットの 5 つだけ。
 */
export function templateEntries(files: readonly { name: string; text: string }[]): TemplateEntry[] {
  const byName = new Map(files.map((f) => [f.name, f.text]))
  const out: TemplateEntry[] = PRESETS.map((p) =>
    byName.has(p.name) ? { name: p.name, text: byName.get(p.name) as string, source: 'file' as const } : { ...p, source: 'preset' as const },
  )
  const presetNames = new Set<string>(PRESETS.map((p) => p.name))
  const extra = files.filter((f) => !presetNames.has(f.name)).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
  for (const f of extra) out.push({ name: f.name, text: f.text, source: 'file' })
  return out
}

/** 案件の見出しの段を 1 つ下げる（# → ##）。見出しの行だけを変える。コードの囲みの中は変えない（A3 の 11） */
export function demoteHeadings(text: string): string {
  let fenced = false
  return text
    .split('\n')
    .map((line) => {
      if (/^\s*(```|~~~)/.test(line)) fenced = !fenced
      return !fenced && /^#{1,5}\s/.test(line) ? `#${line}` : line
    })
    .join('\n')
}

const BAD_NAME_CHARS = /[#[\]|^]/

/** 案件の名前を確かめる。前後の空白を除く。空・使えない文字ならエラーの文（画面は閉じない） */
export function validateProjectName(raw: string): { ok: true; name: string } | { ok: false; message: string } {
  const name = raw.trim()
  if (name === '') return { ok: false, message: '名前を入れてください' }
  if (BAD_NAME_CHARS.test(name)) return { ok: false, message: '# [ ] | ^ は案件の名前に使えません（リンクが壊れるため）' }
  return { ok: true, name }
}

/** 案件ファイルの候補の 1 つ。path が null なら「新しい案件ファイル…」 */
export interface ShelfChoice {
  path: string | null
  label: string
}

export const NEW_SHELF_LABEL = '新しい案件ファイル…'

/** 案件ファイルの候補の数（最近使った案件ファイル） */
export const RECENT_SHELF_LIMIT = 5

/**
 * 案件ファイルの候補の並び：① 今開いている案件ファイル（案件ファイルのときだけ）② 最近使った案件ファイル（新しい順・5 つまで・今のファイルと重ならない）③ 残りの案件ファイル（パスの順）④ 新しい案件ファイル…
 * 案件ファイルがひとつもなければ「新しい案件ファイル…」だけ。
 */
export function shelfChoices(currentShelf: string | null, recent: readonly string[], all: readonly string[] = []): ShelfChoice[] {
  const out: ShelfChoice[] = []
  if (currentShelf) out.push({ path: currentShelf, label: currentShelf })
  const seen = new Set<string>(currentShelf ? [currentShelf] : [])
  let recentCount = 0
  for (const p of recent) {
    if (recentCount >= RECENT_SHELF_LIMIT) break
    if (seen.has(p)) continue
    seen.add(p)
    recentCount++
    out.push({ path: p, label: p })
  }
  // 残りの案件ファイル（Vault の中の、案件が 1 つ以上ある md）はパスの順
  for (const p of [...all].sort()) {
    if (seen.has(p)) continue
    seen.add(p)
    out.push({ path: p, label: p })
  }
  out.push({ path: null, label: NEW_SHELF_LABEL })
  return out
}

/** 最近使った案件ファイルの記録を更新する：path を先頭に入れる（重なりは除く）。5 つまで */
export function pushRecentShelf(recent: readonly string[], path: string): string[] {
  return [path, ...recent.filter((p) => p !== path)].slice(0, RECENT_SHELF_LIMIT)
}

/**
 * 新しい案件ファイルの名前（`イベント`・`部署/イベント`）から、ファイルのパス（`案件/イベント.md`）を作る。
 * 前後の空白と最後の `.md` を除く。空・上の階層（..）・パスの始まりの `/` ・使えない文字は、エラーの文。
 */
export function newShelfPath(rawName: string, folder: string): { ok: true; path: string } | { ok: false; message: string } {
  const name = rawName.trim().replace(/\.md$/i, '')
  if (name === '') return { ok: false, message: 'ファイルの名前を入れてください' }
  if (name.startsWith('/') || name.split('/').some((s) => s === '' || s === '.' || s === '..')) {
    return { ok: false, message: 'ファイルの名前に使えない書き方です（/ の前後を空にしない・.. を使わない）' }
  }
  if (/[\\:*?"<>|#^[\]]/.test(name)) return { ok: false, message: 'ファイルの名前に使えない文字があります' }
  const dir = folder.endsWith('/') || folder === '' ? folder : `${folder}/`
  return { ok: true, path: `${dir}${name}.md` }
}

/**
 * 案件ファイルの最後に足す文字を作る。ファイルの最後の文字の後に、改行と空行 1 つで区切って block を入れる。
 * 最後が改行で終わっていなければ改行を 1 つ、さらに空行を 1 つ（改行が合わせて 2 つ）。すでに 2 つ以上の改行で終わっていれば足さない。
 * ファイルが空なら、block だけ。返す blockLine は、足したあとの文字の中で block が始まる行（0 始まり）。
 */
export function appendBlock(shelfText: string, block: string): { insert: string; blockLine: number } {
  if (shelfText === '') return { insert: block, blockLine: 0 }
  const trailing = shelfText.length - shelfText.replace(/\n+$/, '').length
  const pad = '\n'.repeat(Math.max(0, 2 - trailing))
  const before = shelfText + pad
  return { insert: pad + block, blockLine: before.split('\n').length - 1 }
}
