// 案件ジャンプ（Alt+J）と差し込み（Alt+Enter）の決まり（Obsidian に触れない。単体テストする）。言葉と形は doc-20 の 1.9（元の spec の B2）。
import { formatIncludeBody, type BoardRow, type MdDocument, type ProjectNode, type TextChange } from 'mywork-md-parser'
import { shelfLinkName } from './meeting'

/** 比べるための文字：全角・半角をそろえ（NFKC）、大文字・小文字を区別しない */
const normalize = (s: string): string => s.normalize('NFKC').toLowerCase()

/**
 * 案件の探し方。rows はボードの並びのまま渡す。
 * 打った文字が空なら全部。空でなければ、名前に含むものを先に、ゴールに含む（名前には含まない）ものを後に。どちらの組の中もボードの並び。
 */
export function searchProjects(rows: BoardRow[], query: string): BoardRow[] {
  const q = normalize(query.trim())
  if (q === '') return rows
  const byName = rows.filter((r) => normalize(r.project.name).includes(q))
  const byGoal = rows.filter((r) => !byName.includes(r) && r.goal !== null && normalize(r.goal).includes(q))
  return [...byName, ...byGoal]
}

const CHIP_LABELS = { overdue: '超過', thisWeek: '今週まで', waiting: '待ち' } as const

/** 気にすることのチップの文字（`超過 2` `今週まで 1` `待ち 1`）。0 件のチップは出さない */
export function chipTexts(chips: BoardRow['chips']): string[] {
  return chips.filter((c) => c.count > 0).map((c) => `${CHIP_LABELS[c.type]} ${c.count}`)
}

/** 差し込む見出しの選択肢 */
export interface HeadingChoice {
  /** 一覧に出す名前（案件そのものは案件の名前） */
  label: string
  /** 差し込みの囲みの中の `[[…]]` */
  link: string
}

/**
 * 差し込む見出しの一覧：案件の見出し 1（案件そのもの）と、その範囲の中の見出し（上からの順）。
 * 案件そのものは `[[<案件ファイル>#<案件名>]]`、中の見出しは `[[<案件ファイル>#<案件名>#<見出し>]]`
 * （入れ子の見出しは、上の見出しから順に `#` でつなぐ）。`<案件ファイル>` は案件ファイルの名前（フォルダと .md を除く）。
 */
export function headingChoices(doc: MdDocument, p: ProjectNode): HeadingChoice[] {
  const file = shelfLinkName(p.path)
  const out: HeadingChoice[] = []
  // ファイル名の案件（H1 のないファイル）は、案件そのもの＝ファイル全体を先頭に足す（H1 の案件の「見出し 1 の行」に当たる。仮定-X6）
  if (p.file) out.push({ label: p.name, link: formatIncludeBody({ file, headings: [], alias: null }) })
  for (const h of doc.headings) {
    if (h.line < p.line || h.line >= p.endLine) continue
    const chain: string[] = []
    for (let i: number | null = h.index; i !== null; i = doc.headings[i].parent) chain.unshift(doc.headings[i].title)
    // 案件の見出し 1 より上の見出しは付けない
    const names = chain.slice(chain.indexOf(p.name) >= 0 ? chain.indexOf(p.name) : 0)
    out.push({ label: h.title, link: formatIncludeBody({ file, headings: names, alias: null }) })
  }
  return out
}

/** 差し込みの囲み（```include と `[[…]]` と閉じ。最後の改行なし） */
export function includeBlock(link: string): string {
  return `\`\`\`include\n${link}\n\`\`\``
}

/**
 * 差し込みの囲みを入れる変更：カーソルの行が空ならその行に、空でなければ次の行に入れる（前後に空行は足さない）。
 * line は 0 始まり。text はそのファイル（エディタ）の文字。
 */
export function planIncludeInsert(text: string, line: number, block: string): TextChange {
  const lines = text.split('\n')
  const at = Math.min(Math.max(line, 0), lines.length - 1)
  const from = lines.slice(0, at).reduce((n, l) => n + l.length + 1, 0)
  const current = lines[at]
  // 空の行：その行の中身（空白だけのこともある）を囲みに置き換える
  if (current.trim() === '') return { from, to: from + current.length, insert: block }
  // 空でない行：その行の終わりの後に、改行つきで入れる
  const end = from + current.length
  return { from: end, to: end, insert: `\n${block}` }
}
