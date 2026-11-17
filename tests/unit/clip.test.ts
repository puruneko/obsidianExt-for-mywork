import { describe, it, expect } from 'vitest'
import { clipText, pasteAdjust, quickSlotLines } from '../../src/bridge/clip'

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
  it('AC2: 時間（範囲の文字だけの 1 行。行の記号も @実施日時: も付けない）', () => {
    expect(clipText('time', slot)).toBe('2026-11-11T16:00/16:30')
    expect(clipText('time', { date: '2026-11-16', start: '10:00', end: '10:30' })).toBe('2026-11-16T10:00/10:30')
  })
  it('AC3: 小タスクの行（##小タスク のタスク 1 行。題の場所は `- [ ] ` の後ろ）', () => {
    expect(clipText('quick', slot)).toBe('- [ ]  ##小タスク\n  - @実施日時: 2026-11-11T16:00/16:30')
  })
})

describe('quickSlotLines（小タスク枠。M14 の TASK-54 が使う）', () => {
  it('AC4: 1 行目が「- 小タスク枠 ##小タスク枠」（「小タスクの実施」ではない）', () => {
    expect(quickSlotLines({ date: '2026-11-16', start: '10:00', end: '10:30' })).toEqual([
      '- 小タスク枠 ##小タスク枠',
      '  - @実施日時: 2026-11-16T10:00/10:30',
    ])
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

  it('枠・リマインド・小タスクのカーソル位置', () => {
    expect(pasteAdjust(clipText('block', slot), clipText('block', slot), '')!.cursorOffset).toBe(2)
    expect(pasteAdjust(clipText('remind', slot), clipText('remind', slot), '')!.cursorOffset).toBe(6)
    const q = clipText('quick', slot)
    expect(pasteAdjust(q, q, '')!.cursorOffset).toBe('- [ ] '.length)
  })

  it('AC3: 小タスクを字下げ 2 つの所に貼ると、2 行目に空白 2 つが付き、カーソルは題の位置（6）', () => {
    const q = clipText('quick', slot)
    expect(pasteAdjust(q, q, '  ')).toEqual({
      text: '- [ ]  ##小タスク\n    - @実施日時: 2026-11-11T16:00/16:30',
      cursorOffset: 6,
    })
  })

  it('AC2: 時間は覚えない（lastClip に入れない）ので、ふつうに貼る（null）', () => {
    const t = clipText('time', slot)
    expect(pasteAdjust(t, null, '  ')).toBeNull()
  })
})
