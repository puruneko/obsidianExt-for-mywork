import { describe, it, expect } from 'vitest'
import { VaultIndex, classifyFile } from 'mywork-md-parser'
import { defaultMeetingSchedule, meetingFileName, meetingNoteText, monthDay, newEventId, projectLinkOf, shelfLinkName } from '../../src/features/meeting'
import { toCalendarItems } from '../../src/bridge/calendar'
import { mergeSettings } from '../../src/settings/settings'

const settings = mergeSettings(undefined).settings

describe('meetingNoteText', () => {
  const text = meetingNoteText({
    title: '仕様すり合わせ',
    schedule: '2026-11-12T10:00/11:30',
    people: ['部長', 'Bさん', 'Cさん'],
    event: 'abc',
    projectLink: '[[社内システム#新基幹システム導入|新基幹システム導入]]',
  })

  it('doc-20 の 1.10 のテンプレートの形の文字（1 行目は `# 11/12 仕様すり合わせ ##会議`）', () => {
    expect(text).toBe(
      [
        '# 11/12 仕様すり合わせ ##会議',
        '- @実施日時: 2026-11-12T10:00/11:30',
        '- @関係者: 部長、Bさん、Cさん',
        '- @EVENT: abc',
        '- 案件：[[社内システム#新基幹システム導入|新基幹システム導入]]',
        '',
        '## 準備',
        '- 話す：',
        '- 聞く：',
        '',
        '## メモ #MTGメモ',
        '',
        '## 決まったこと',
        '',
        '## 宿題',
        '',
      ].join('\n'),
    )
  })

  it('event が null なら @EVENT の行がない。関係者が空なら `- @関係者:` だけ。案件がなければ `- 案件：` だけ', () => {
    const t = meetingNoteText({ title: '定例', schedule: '2026-11-10T10:30/11:30', people: [], event: null, projectLink: null })
    expect(t.split('\n').slice(0, 4)).toEqual(['# 11/10 定例 ##会議', '- @実施日時: 2026-11-10T10:30/11:30', '- @関係者:', '- 案件：'])
    expect(t).not.toContain('@EVENT')
  })

  it('パーサーで、会議メモの見出し（kind meeting）・実施日時・EVENT として読める。会議フォルダのファイルは meeting', () => {
    const index = new VaultIndex(settings.parser)
    index.setFile('会議/2026-11-12 仕様すり合わせ.md', text)
    const doc = index.doc('会議/2026-11-12 仕様すり合わせ.md')!
    const h = doc.headings[0]
    expect(h.kind).toBe('meeting')
    expect(h.props.event?.value).toBe('abc')
    expect(h.props.schedule?.valid).toBe(true)
    expect(h.props.people?.value).toEqual(['部長', 'Bさん', 'Cさん'])
    expect(classifyFile('会議/2026-11-12 仕様すり合わせ.md', settings.parser, doc)).toBe('meeting')
  })
})

describe('newEventId', () => {
  it('md-202611121000- で始まる 4 けたの英数字', () => {
    const id = newEventId('2026-11-12T10:00', () => 0.5)
    expect(id).toMatch(/^md-202611121000-[a-z0-9]{4}$/)
  })

  it('乱数は引数：0 なら aaaa、1 に近ければ 9999', () => {
    expect(newEventId('2026-11-12T10:00', () => 0)).toBe('md-202611121000-aaaa')
    expect(newEventId('2026-11-12T10:00', () => 0.9999)).toBe('md-202611121000-9999')
  })

  it('秒がついた時刻でも、分までを使う', () => {
    expect(newEventId('2026-01-02T03:04:05', () => 0)).toBe('md-202601020304-aaaa')
  })
})

describe('meetingFileName', () => {
  const none = () => false

  it('<会議フォルダ><日付> <件名>.md', () => {
    expect(meetingFileName('2026-11-10', '定例', none, '会議/')).toBe('会議/2026-11-10 定例.md')
  })

  it('件名の / \\ : * ? " < > | は - にする。前後の空白は除く。空なら「会議」', () => {
    expect(meetingFileName('2026-11-10', ' A/B\\C:D*E?F"G<H>I|J ', none, '会議/')).toBe('会議/2026-11-10 A-B-C-D-E-F-G-H-I-J.md')
    expect(meetingFileName('2026-11-10', '   ', none, '会議/')).toBe('会議/2026-11-10 会議.md')
  })

  it('同じ名前があれば ` (2)`・` (3)` を付ける', () => {
    const taken = new Set(['会議/2026-11-10 定例.md', '会議/2026-11-10 定例 (2).md'])
    expect(meetingFileName('2026-11-10', '定例', (p) => taken.has(p), '会議/')).toBe('会議/2026-11-10 定例 (3).md')
  })

  it('フォルダの最後の / がなくても、つなぐ', () => {
    expect(meetingFileName('2026-11-10', '定例', none, '会議')).toBe('会議/2026-11-10 定例.md')
  })
})

describe('defaultMeetingSchedule：15 分刻みで切り下げて 1 時間', () => {
  it.each([
    ['2026-11-10T10:40', '2026-11-10T10:30/11:30'],
    ['2026-11-10T10:00', '2026-11-10T10:00/11:00'],
    ['2026-11-10T10:14', '2026-11-10T10:00/11:00'],
    ['2026-11-10T09:59', '2026-11-10T09:45/10:45'],
    ['2026-11-10T23:50', '2026-11-10T23:45/23:59'],
  ])('%s → %s', (now, expected) => {
    expect(defaultMeetingSchedule(now)).toBe(expected)
  })
})

describe('小さな関数', () => {
  it('monthDay・shelfLinkName・projectLinkOf', () => {
    expect(monthDay('2026-11-02')).toBe('11/2')
    expect(shelfLinkName('案件/社内システム.md')).toBe('社内システム')
    expect(projectLinkOf('案件/社内システム.md', '新基幹システム導入')).toBe('[[社内システム#新基幹システム導入|新基幹システム導入]]')
  })

  it('TASK-156 AC3：ファイル名の案件（file が true）のリンクは [[ファイル名]]。引数 2 つ・false は今のまま', () => {
    expect(projectLinkOf('案件/新基幹.md', '新基幹', true)).toBe('[[新基幹]]')
    expect(projectLinkOf('案件/社内.md', '新基幹システム導入', false)).toBe('[[社内#新基幹システム導入|新基幹システム導入]]')
  })
})

describe('toCalendarItems：同じ会議を @EVENT で 1 つにまとめる', () => {
  const range = { from: '2026-11-09', to: '2026-11-15' }
  const clock = { today: '2026-11-10', now: '2026-11-10T09:00' }
  const shelf = '# 案件A\n## タスク\n- [ ] 社外との打合せ ##会議\n  - @実施日時: 2026-11-12T10:00/11:00\n  - @EVENT: md-x\n- [ ] 別の会議 ##会議\n  - @実施日時: 2026-11-13T10:00/11:00\n'
  const note = meetingNoteText({ title: '社外との打合せ', schedule: '2026-11-12T10:00/11:00', people: [], event: 'md-x', projectLink: null })

  function items(files: Record<string, string>, ics: Parameters<typeof toCalendarItems>[3] = []) {
    const index = new VaultIndex(settings.parser)
    for (const [p, t] of Object.entries(files)) index.setFile(p, t)
    return toCalendarItems(index, range, clock, ics, settings)
  }

  it('会議メモがなければ、元の会議の行が出る', () => {
    const list = items({ '案件/A.md': shelf })
    expect(list.map((i) => i.title)).toEqual(expect.arrayContaining(['社外との打合せ', '別の会議']))
  })

  it('同じ @EVENT の会議メモがあれば、会議メモの予定だけが出て、元の会議の行は出ない（別の会議は出る）', () => {
    const list = items({ '案件/A.md': shelf, '会議/2026-11-12 社外との打合せ.md': note })
    const same = list.filter((i) => i.title.includes('社外との打合せ'))
    expect(same).toHaveLength(1)
    expect(same[0].id).toBe('会議/2026-11-12 社外との打合せ.md#0')
    expect(list.map((i) => i.title)).toContain('別の会議')
  })

  it('ICS の予定も、UID が同じ @EVENT の会議メモがあれば出ない。違う UID の予定は出る', () => {
    const ev = (uid: string) => ({ uid, title: 'ICS の会議', start: '2026-11-12T10:00', end: '2026-11-12T11:00', allDay: false, location: '', attendees: [], sourceFile: 'a.ics', sourceTime: 0 })
    const noteIcs = meetingNoteText({ title: 'ICS の会議', schedule: '2026-11-12T10:00/11:00', people: [], event: 'UID-1', projectLink: null })
    const list = items({ '会議/2026-11-12 ICS の会議.md': noteIcs }, [ev('UID-1'), ev('UID-2')])
    expect(list.filter((i) => i.source === 'ics').map((i) => i.id)).toEqual(['ics:UID-2#2026-11-12T10:00'])
    expect(list.filter((i) => i.title.includes('ICS の会議') && i.source !== 'ics')).toHaveLength(1)
  })
})
