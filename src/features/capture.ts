import type { TextChange } from 'mywork-md-parser'

// すばやく書き留める・メモ帳を入れる（純粋な関数。Obsidian には触れない）

/**
 * `_その他.md` の最後に足す 1 行。文は前後の空白を除き、空なら null（何もしない）。
 * ファイルの文字が空でなくて最後が改行でなければ、改行を足してから `- [ ] <文>` を足す（見出しの下には入れない。いつもファイルの最後）。
 * ファイルがなければ（existing が null）、`- [ ] <文>` だけのファイルの文字にする。
 */
export function captureText(existing: string | null, sentence: string): string | null {
  const s = sentence.trim().replace(/\s*\r?\n\s*/g, ' ')
  if (s === '') return null
  const line = `- [ ] ${s}`
  if (existing === null || existing === '') return line
  return `${existing.endsWith('\n') ? '' : '\n'}${line}`
}

/** 既にあるファイルの最後に足す変更（位置は existing の長さ） */
export function captureChange(existing: string, sentence: string): TextChange | null {
  const add = captureText(existing, sentence)
  return add === null ? null : { from: existing.length, to: existing.length, insert: add }
}

/** メモ帳の囲み（真ん中の空行にカーソルを置く） */
const MEMO_OPEN = '```memo\n'
const MEMO_CLOSE = '\n```'

/**
 * メモ帳を入れる位置。カーソルの行（lineFrom から lineText）が空（空白だけも）ならその行に、空でなければ次の行に、
 * ```memo・空行・``` の 3 行を入れる。cursor は、入れたあとの真ん中の空行の位置（文書の先頭からの文字数）。
 */
export function planMemo(lineFrom: number, lineText: string): { change: TextChange; cursor: number } {
  if (lineText.trim() === '') {
    const to = lineFrom + lineText.length
    return { change: { from: lineFrom, to, insert: `${MEMO_OPEN}${MEMO_CLOSE}` }, cursor: lineFrom + MEMO_OPEN.length }
  }
  const at = lineFrom + lineText.length
  return { change: { from: at, to: at, insert: `\n${MEMO_OPEN}${MEMO_CLOSE}` }, cursor: at + 1 + MEMO_OPEN.length }
}
