// ファイルの名前が変わったとき、差し込みの囲み（```include）の中のリンクを新しい名前に直す計画（Obsidian に触れない）。
import { rewriteLinks, type TextChange, type VaultIndex } from 'mywork-md-parser'
import { shelfLinkName } from './meeting'

const stem = (path: string): string => path.replace(/\.md$/, '')

/**
 * from（古いパス）から to（新しいパス）への名前の変更に合わせて、Vault のすべての include の囲みの中の
 * `[[古い名前…]]` を `[[新しい名前…]]` にする変更を、ファイルごとに返す（変えるものがあるファイルだけ）。
 * 書き方は元のまま：`[[社内システム]]`（名前だけ）→ `[[基幹システム]]`、`[[案件/社内システム]]`（パス）→ `[[案件/基幹システム]]`、
 * `.md` つきなら `.md` つき。別名（`|…`）と見出し（`#…`）は残す。名前だけの書き方は、そのファイルから古いファイルを指せるときだけ直す。
 * include の外のリンクは変えない（Obsidian が自分で直すため）。
 * 戻りの path は、変更を当てるファイルの今のパス（名前が変わったファイル自身の中の囲みなら to）。
 * index は、名前の変更を取り込む前のもの（古いパスが残っているもの）を渡す。
 */
export function planIncludeRename(index: VaultIndex, from: string, to: string): { path: string; changes: TextChange[] }[] {
  if (!from.endsWith('.md') || !to.endsWith('.md') || from === to) return []
  const out: { path: string; changes: TextChange[] }[] = []
  for (const docPath of index.paths()) {
    // 新しいパスの文書が先に索引に入っていても（開いているエディタの文字）、古いパスの文書で 1 度だけ計画する
    if (docPath === to && index.doc(from)) continue
    const doc = index.doc(docPath)
    if (!doc) continue
    // 囲み（include）の本文の範囲だけを直す。rewriteLinks は、ふつうの行のリンクも返すので、範囲で絞る
    const bodies = doc.fences.filter((f) => f.kind === 'include').map((f) => [f.bodyFrom, f.bodyTo] as const)
    if (bodies.length === 0) continue
    const inside = (c: TextChange) => bodies.some(([a, b]) => c.from >= a && c.to <= b)

    const changes: TextChange[] = []
    // パスの形
    changes.push(...rewriteLinks(doc, stem(from), stem(to)))
    // 名前だけの形（そのファイルから古いファイルを指せるときだけ）
    const short = shelfLinkName(from)
    if (short !== stem(from) && index.findFile(short, docPath) === from) changes.push(...rewriteLinks(doc, short, shelfLinkName(to)))

    const own = changes.filter(inside)
    if (own.length > 0) out.push({ path: docPath === from ? to : docPath, changes: own })
  }
  return out
}
