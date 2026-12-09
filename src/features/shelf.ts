// 案件ファイルの操作（しまう・自分のファイルにする・分ける）の計画を作る（Obsidian に触れない。単体テストする）。
// 書き換えの位置（TextChange）は、渡された索引の文字のもの。呼ぶ側は、書く直前の「いまの文字」に索引を合わせてから呼ぶ。
import { applyChanges, extractSection, rewriteLinks, type ProjectNode, type TextChange, type VaultIndex } from 'mywork-md-parser'
import { appendBlock } from './templates'

/** パスの最後の名前（`案件/社内システム.md` → `社内システム.md`） */
const baseName = (path: string): string => path.slice(path.lastIndexOf('/') + 1)

/** パスの上のフォルダ（`案件/社内システム.md` → `案件`。なければ空） */
const dirName = (path: string): string => (path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '')

const stem = (path: string): string => path.replace(/\.md$/, '')

/** 案件を別の案件ファイルへ移す計画 */
export interface MovePlan {
  /** 元の案件ファイル：案件の範囲を消す変更と、そのファイルの中のほかの場所にあるリンクの書き直し */
  removeFrom: { path: string; changes: TextChange[] }
  /** 移す先の案件ファイルの末尾に足す文字（案件の範囲。複数なら、空行 1 つで区切る。範囲の中にあったリンクは書き直し済み） */
  moved: string
  /** 元の案件ファイル以外のファイルのリンクの書き直し（ファイルごと。変えるものがあるファイルだけ） */
  links: { path: string; changes: TextChange[] }[]
}

export const FILE_PROJECT_MOVE_MESSAGE = 'ファイル名の案件は、移す・分けることができません'

/** 案件の見出しの番号。ファイル名の案件（H1 のないファイル。見出しがなく、範囲がファイル全体）は、移す・分けることができない（TASK-156。仮定-X4） */
function headingOfProject(p: ProjectNode): number {
  if (p.heading === null) throw new Error(FILE_PROJECT_MOVE_MESSAGE)
  return p.heading
}

/**
 * 同じ案件ファイルの案件（1 つ以上）を、destPath の案件ファイルへ移す計画。
 * リンクの書き直し：Vault の全部の md の `[[<元のファイル>#<案件名>…]]`（ファイルの名前だけの書き方も、そのファイルから元のファイルに届くものだけ）を
 * `[[<移す先>#<案件名>…]]`（パスの形。.md なし）にする。案件の名前以外の見出しや、見出しのないリンクは変えない。
 * projects の範囲の中にあるリンクは、元のファイルの変更ではなく、移す文字（moved）の中で書き直す。
 */
export function planMove(index: VaultIndex, projects: ProjectNode[], destPath: string): MovePlan {
  if (projects.length === 0) throw new Error('案件がありません')
  const path = projects[0].path
  if (projects.some((p) => p.path !== path)) throw new Error('同じファイルの案件だけを移せます')
  const doc = index.doc(path)
  if (!doc) throw new Error(`ファイルがありません: ${path}`)
  const sorted = [...projects].sort((a, b) => a.line - b.line)
  const ranges = sorted.map((p) => extractSection(doc, headingOfProject(p)))

  const fromStem = stem(path)
  const toStem = stem(destPath)
  const links: { path: string; changes: TextChange[] }[] = []
  let sourceLinks: TextChange[] = []
  for (const docPath of index.paths()) {
    const d = index.doc(docPath)
    if (!d) continue
    // このファイルから、元のファイルを指せる書き方（パス・ファイルの名前だけ）
    const spellings = [fromStem]
    const short = stem(baseName(path))
    if (short !== fromStem && index.findFile(short, docPath) === path) spellings.push(short)
    const changes: TextChange[] = []
    for (const p of sorted) for (const s of spellings) changes.push(...rewriteLinks(d, s, toStem, p.name))
    if (changes.length === 0) continue
    if (docPath === path) sourceLinks = changes
    else links.push({ path: docPath, changes })
  }

  const inside = (c: TextChange) => ranges.some((r) => c.from >= r.from && c.to <= r.to)
  const removal: TextChange[] = ranges.map((r) => ({ from: r.from, to: r.to, insert: '' }))
  const outside = sourceLinks.filter((c) => !inside(c))

  // 移す文字：範囲の中のリンクを書き直してから、空行 1 つで区切ってつなぐ
  let moved = ''
  for (const r of ranges) {
    const mine = sourceLinks.filter((c) => c.from >= r.from && c.to <= r.to).map((c) => ({ from: c.from - r.from, to: c.to - r.from, insert: c.insert }))
    const text = applyChanges(r.text, mine)
    moved += appendBlock(moved, text).insert
  }
  return { removeFrom: { path, changes: [...removal, ...outside] }, moved, links }
}

/** 閉じた案件をしまう先：`<その案件ファイルと同じフォルダ>完了/<案件ファイルの名前>`（例 `総務/行事.md` → `総務/完了/行事.md`。直下の `行事.md` → `完了/行事.md`） */
export function archivePathOf(shelfPath: string): string {
  const dir = dirName(shelfPath)
  return `${dir === '' ? '' : `${dir}/`}完了/${baseName(shelfPath)}`
}

/**
 * 閉じた案件（##終了）をしまう計画：案件の範囲を元の案件ファイルから消し、完了の案件ファイルの末尾に足し、ほかのファイルのリンクを書き直す。
 * appendTo.text は足す文字だけ。完了の案件ファイルがすでにあるときの空行の入れ方は、呼ぶ側が appendBlock で決める。
 */
export function planArchive(
  index: VaultIndex,
  p: ProjectNode,
): { removeFrom: MovePlan['removeFrom']; appendTo: { path: string; text: string }; links: MovePlan['links'] } {
  const dest = archivePathOf(p.path)
  const plan = planMove(index, [p], dest)
  return { removeFrom: plan.removeFrom, appendTo: { path: dest, text: plan.moved }, links: plan.links }
}

/** 自分のファイルにするときの、元の場所に残す差し込みの囲み */
export function includeBlockOf(name: string): string {
  return `\`\`\`include\n[[${name}#${name}]]\n\`\`\`\n`
}

/** 自分のファイルにする先：案件ファイルのフォルダの中の `<案件名>.md`（例 `案件/新基幹システム導入.md`） */
export function ownFilePathOf(p: ProjectNode): string {
  const dir = dirName(p.path)
  return `${dir === '' ? '' : `${dir}/`}${p.name}.md`
}

/**
 * 案件を自分のファイルにする計画：案件の範囲を `案件/<案件名>.md` の新しい案件ファイルにし、元の場所に差し込みの囲み
 * （```include と `[[<案件名>#<案件名>]]`）を 1 つ残す。範囲の後ろに空行があれば、囲みの後ろにも 1 つ残す。
 */
export function planSplitOut(
  index: VaultIndex,
  p: ProjectNode,
): { removeFrom: { path: string; changes: TextChange[] }; newFile: { path: string; text: string } } {
  const doc = index.doc(p.path)
  if (!doc) throw new Error(`ファイルがありません: ${p.path}`)
  const range = extractSection(doc, headingOfProject(p))
  const keepBlank = range.text.endsWith('\n\n')
  const text = range.text.endsWith('\n') ? range.text : `${range.text}\n`
  return {
    removeFrom: { path: p.path, changes: [{ from: range.from, to: range.to, insert: includeBlockOf(p.name) + (keepBlank ? '\n' : '') }] },
    newFile: { path: ownFilePathOf(p), text },
  }
}

/** 開いている（閉じていない）案件の数が目安を超えたときの知らせの文字。超えないなら null（10 件では出さず、11 件で出す） */
export function shelfNoticeText(projects: readonly { closed: boolean }[], limit: number): string | null {
  const open = projects.filter((p) => !p.closed).length
  return open > limit ? `開いている案件 ${open} 件 ・ 分ける` : null
}
