import { describe, it, expect } from 'vitest'
import { clipText, pasteAdjust } from '../../src/bridge/clip'

const slot = { date: '2026-11-11', start: '16:00', end: '16:30' }

describe('clipText（11/11 16:00〜16:30）', () => {
  it('作業の行', () => {
    expect(clipText('work', slot)).toBe('- [ ] \n  - @実施日時: 2026-11-11T16:00/16:30')
  })
  it('会議の行', () => {
    expect(clipText('meeting', slot)).toBe('- [ ]  ##会議\n  - @実施日時: 2026-11-11T16:00/16:30\n  - @関係者: ')
  })
  it('枠の行', () => {
    expect(clipText('block', slot)).toBe('-  ##枠\n  - @実施日時: 2026-11-11T16:00/16:30')
  })
  it('リマインドの行（16:00 の一瞬）', () => {
    expect(clipText('remind', slot)).toBe('- [ ]  ##リマインド\n  - @実施日時: 2026-11-11T16:00')
  })
  it('小タスク枠の行', () => {
    expect(clipText('quickSlot', slot)).toBe('- 小タスクの実施 ##小タスク枠\n  - @実施日時: 2026-11-11T16:00/16:30')
  })
})

describe('pasteAdjust（貼ったときの表）', () => {
  const work = clipText('work', slot)
  const meeting = clipText('meeting', slot)

  it('1 同じ文字・字下げ空白 2 つ：2 行目の頭にも空白 2 つ、カーソルは `- [ ] ` の後（6）', () => {
    expect(pasteAdjust(work, work, '  ')).toEqual({
      text: '- [ ] \n' + '  ' + '  - @実施日時: 2026-11-11T16:00/16:30',
      cursorOffset: 6,
    })
  })

  it('2 会議の行の 3 行・字下げなし：文字は元のまま、カーソルは `##会議` の前の空白の位置（6）', () => {
    expect(pasteAdjust(meeting, meeting, '')).toEqual({ text: meeting, cursorOffset: 6 })
  })

  it('3 最後に写した文字と違う：null（ふつうに貼る）', () => {
    expect(pasteAdjust('ほかの文字', work, '  ')).toBeNull()
    expect(pasteAdjust(work, null, '  ')).toBeNull()
  })

  it('4 行の途中（空白でない文字が前にある）：null', () => {
    expect(pasteAdjust(work, work, '- メモ ')).toBeNull()
  })

  it('3 行ぶんの字下げ：2 行目以降のすべてに足す', () => {
    const r = pasteAdjust(meeting, meeting, '    ')!
    expect(r.text.split('\n')).toEqual(['- [ ]  ##会議', '      - @実施日時: 2026-11-11T16:00/16:30', '      - @関係者: '])
  })

  it('枠・リマインド・小タスク枠のカーソル位置', () => {
    expect(pasteAdjust(clipText('block', slot), clipText('block', slot), '')!.cursorOffset).toBe(2)
    expect(pasteAdjust(clipText('remind', slot), clipText('remind', slot), '')!.cursorOffset).toBe(6)
    const q = clipText('quickSlot', slot)
    expect(pasteAdjust(q, q, '')!.cursorOffset).toBe('- 小タスクの実施'.length)
  })
})
