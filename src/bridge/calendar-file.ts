// `_calendar.md`（案件に属さない予定の置き場所）への、月ごとの見出しの下への書き足し（TASK-54。Obsidian に触れない。単体テストする）。

/** 月の見出し（レベル 2・ちょうど `YYYY-MM`）。`## 2026-9`（月が 1 けた）は、ふつうの見出し */
const MONTH_HEADING = /^## (\d{4}-\d{2})$/
/** 見出し（レベル 1〜6）の行 */
const ANY_HEADING = /^#{1,6}\s/

/**
 * `_calendar.md` の今の文字（ファイルがなければ null）に、その月の見出しの下へ lines を足した、新しい全文を返す。
 * - ファイルがない：`## <month>` と lines（最後に改行 1 つ）
 * - その月の見出しがある：その見出しの範囲（次の見出しの手前まで）の、最後の空行でない行の次に lines を足す
 * - その月の見出しがない：月の順（古い月が上）に入る場所に作る。入る場所は、自分より新しい月の見出しのうち、いちばん上のものの前。なければ、ファイルの最後。
 *   作る見出しの前には空行を 1 つ入れる（ファイルの頭に作るときは入れない）
 * - 月の見出しでない行（ファイルの頭のメモ・ほかの見出し）は、動かさない
 * - 行の終わり（\r\n か \n）は、今のファイルに合わせる（lines の終わりも）
 */
export function addToCalendarFile(text: string | null, month: string, lines: string[]): string {
  const eol = text !== null && text.includes('\r\n') ? '\r\n' : '\n'
  const heading = `## ${month}`
  if (text === null || text === '') return [heading, ...lines].join(eol) + eol

  const rows = text.split(/\r?\n/)
  // 最後が改行で終わるときの空の 1 つは、行ではない
  if (rows[rows.length - 1] === '') rows.pop()

  const at = rows.findIndex((r) => r === heading)
  if (at >= 0) {
    // その月の範囲（次の見出しの手前まで）の、最後の空行でない行の次に足す
    let end = rows.length
    for (let i = at + 1; i < rows.length; i += 1) {
      if (ANY_HEADING.test(rows[i])) {
        end = i
        break
      }
    }
    let last = at
    for (let i = at + 1; i < end; i += 1) if (rows[i].trim() !== '') last = i
    rows.splice(last + 1, 0, ...lines)
    return rows.join(eol) + eol
  }

  // 自分より新しい月の見出しのうち、いちばん上のものの前。なければ最後
  const newer = rows.findIndex((r) => {
    const m = MONTH_HEADING.exec(r)
    return m !== null && m[1] > month
  })
  const block = [heading, ...lines]
  if (newer >= 0) {
    // 新しい月の見出しとの間に、空行を 1 つ入れる
    const insert = newer > 0 && rows[newer - 1].trim() !== '' ? ['', ...block, ''] : [...block, '']
    rows.splice(newer, 0, ...insert)
  } else {
    if (rows.length > 0 && rows[rows.length - 1].trim() !== '') rows.push('')
    rows.push(...block)
  }
  return rows.join(eol) + eol
}

/** 押した日（'YYYY-MM-DD' か 'YYYY-MM-DDTHH:MM'）の月（'YYYY-MM'） */
export function monthOf(date: string): string {
  return date.slice(0, 7)
}
