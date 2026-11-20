import { describe, it, expect } from 'vitest'
import { addToCalendarFile, monthOf } from '../../src/bridge/calendar-file'

const LINES = ['- 小タスク枠 ##小タスク枠', '  - @実施日時: 2026-11-16T10:00/10:30']

describe('addToCalendarFile：_calendar.md への書き足し', () => {
  it('AC3: ファイルがない（null）→ ## <月> と 2 行、最後に改行 1 つ', () => {
    expect(addToCalendarFile(null, '2026-11', LINES)).toBe('## 2026-11\n- 小タスク枠 ##小タスク枠\n  - @実施日時: 2026-11-16T10:00/10:30\n')
  })

  it('AC3: その月の見出しがある → 今の 3 行の後ろに 2 行', () => {
    const now = '## 2026-11\n- 枠 ##枠\n  - @実施日時: 2026-11-10T13:00/14:00\n'
    expect(addToCalendarFile(now, '2026-11', LINES)).toBe(now + LINES.join('\n') + '\n')
  })

  it('AC3: その月の見出しがなく、新しい月がある → 新しい月の前に、月の順で作る（空行で区切る）', () => {
    const now = '## 2026-10\n- A\n\n## 2026-12\n- B\n'
    expect(addToCalendarFile(now, '2026-11', LINES)).toBe(
      ['## 2026-10', '- A', '', '## 2026-11', ...LINES, '', '## 2026-12', '- B', ''].join('\n'),
    )
  })

  it('AC3: ファイルの頭のメモ → 動かさず、最後に空行 1 つと ## <月> と 2 行', () => {
    const now = 'メモ\n\n## 2026-10\n- A\n'
    expect(addToCalendarFile(now, '2026-11', LINES)).toBe(now + '\n## 2026-11\n' + LINES.join('\n') + '\n')
  })

  it('AC3: \\r\\n のファイル → 足す行の終わりも \\r\\n', () => {
    const now = '## 2026-10\r\n- A\r\n'
    expect(addToCalendarFile(now, '2026-11', LINES)).toBe('## 2026-10\r\n- A\r\n\r\n## 2026-11\r\n' + LINES.join('\r\n') + '\r\n')
  })

  it('月の見出しの範囲の最後の空行でない行の次に入る（後ろの空行・次の見出しは動かない）', () => {
    const now = '## 2026-11\n- 枠\n\n## 2026-12\n- B\n'
    expect(addToCalendarFile(now, '2026-11', LINES)).toBe(['## 2026-11', '- 枠', ...LINES, '', '## 2026-12', '- B', ''].join('\n'))
  })

  it('見出しの下に何もないときは、見出しの次に入る', () => {
    expect(addToCalendarFile('## 2026-11\n', '2026-11', LINES)).toBe('## 2026-11\n' + LINES.join('\n') + '\n')
  })

  it('ファイルの頭に作るとき（いちばん古い月）は、前に空行を入れない', () => {
    const now = '## 2026-12\n- B\n'
    expect(addToCalendarFile(now, '2026-11', LINES)).toBe(['## 2026-11', ...LINES, '', '## 2026-12', '- B', ''].join('\n'))
  })

  it('手で書いた行（見出しの外）・ほかの見出しは、そのまま残る', () => {
    const now = '手書き\n# 別の見出し\n- X\n## 2026-11\n- 枠\n'
    expect(addToCalendarFile(now, '2026-11', LINES)).toBe('手書き\n# 別の見出し\n- X\n## 2026-11\n- 枠\n' + LINES.join('\n') + '\n')
  })

  it('## 2026-9（月が 1 けた）は月の見出しではない。## 2026-11 を新しく作る', () => {
    const now = '## 2026-9\n- 旧\n'
    expect(addToCalendarFile(now, '2026-11', LINES)).toBe('## 2026-9\n- 旧\n\n## 2026-11\n' + LINES.join('\n') + '\n')
  })

  it('同じ時間帯に 2 回足すと、2 つ入る', () => {
    const once = addToCalendarFile(null, '2026-11', LINES)
    const twice = addToCalendarFile(once, '2026-11', LINES)
    expect(twice).toBe('## 2026-11\n' + LINES.join('\n') + '\n' + LINES.join('\n') + '\n')
  })

  it('monthOf：押した日の月', () => {
    expect(monthOf('2026-12-01T10:00')).toBe('2026-12')
    expect(monthOf('2026-11-16')).toBe('2026-11')
  })
})
