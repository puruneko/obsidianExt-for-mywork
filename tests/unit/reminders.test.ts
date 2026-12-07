import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { VaultIndex, type Clock } from 'mywork-md-parser'
import { dueReminders, markNotified, noticeText, pruneNotified } from '../../src/features/reminders'
import { mergeSettings } from '../../src/settings/settings'

const settings = mergeSettings(undefined).settings
const at = (now: string): Clock => ({ today: now.slice(0, 10), now })

// markdownParser の fixture 4 つ（テスト用の Vault と同じパス・同じ文字）。古い書き方.md は入れない
const vault = resolve(__dirname, '../obs-e2e/vault')
const FILES = ['案件/社内システム.md', '_その他.md', '会議/2026-11-12 仕様すり合わせ.md', '無題.md']
function fixtureIndex(): VaultIndex {
  const index = new VaultIndex(settings.parser)
  for (const f of FILES) index.setFile(f, readFileSync(resolve(vault, f), 'utf8'))
  return index
}
function indexOf(md: string): VaultIndex {
  const index = new VaultIndex(settings.parser)
  index.setFile('a.md', md)
  return index
}

describe('dueReminders：fixture', () => {
  const index = fixtureIndex()

  it('15:00 ちょうど：部長に予算を確認 を返す（id は <path>#<行>）', () => {
    expect(dueReminders(index, at('2026-11-10T15:00'), {})).toEqual([
      { id: '_その他.md#5', title: '部長に予算を確認', at: '2026-11-10T15:00', kind: 'remind', path: '_その他.md', line: 5 },
    ])
  })

  it('14:59 では空', () => {
    expect(dueReminders(index, at('2026-11-10T14:59'), {})).toEqual([])
  })

  it('知らせたもの（notified が同じ at）は返さない', () => {
    expect(dueReminders(index, at('2026-11-10T15:00'), { '_その他.md#5': '2026-11-10T15:00' })).toEqual([])
  })

  it('実施日時を 16:00 に変えると、notified が古い at のままなので、16:00 でまた返す', () => {
    const changed = new VaultIndex(settings.parser)
    changed.setFile('_その他.md', readFileSync(resolve(vault, '_その他.md'), 'utf8').replace('2026-11-10T15:00', '2026-11-10T16:00'))
    const notified = { '_その他.md#5': '2026-11-10T15:00' }
    expect(dueReminders(changed, at('2026-11-10T15:30'), notified)).toEqual([])
    expect(dueReminders(changed, at('2026-11-10T16:00'), notified)).toEqual([{ id: '_その他.md#5', title: '部長に予算を確認', at: '2026-11-10T16:00', kind: 'remind', path: '_その他.md', line: 5 }])
  })
})

describe('dueReminders：返さない場合', () => {
  const now = at('2026-11-10T15:00')

  it('完了・中止のリマインド', () => {
    const idx = indexOf('- [x] 終わった ##リマインド\n  - @実施日時: 2026-11-10T09:00\n- [-] 中止 ##リマインド\n  - @実施日時: 2026-11-10T09:00\n')
    expect(dueReminders(idx, now, {})).toEqual([])
  })

  it('実施日時が日付だけのリマインド', () => {
    expect(dueReminders(indexOf('- [ ] 日付だけ ##リマインド\n  - @実施日時: 2026-11-10\n'), now, {})).toEqual([])
  })

  it('実施日時が昨日以前のリマインド（今日のものだけを知らせる）', () => {
    expect(dueReminders(indexOf('- [ ] 昨日 ##リマインド\n  - @実施日時: 2026-11-09T09:00\n'), now, {})).toEqual([])
  })

  it('種類がリマインドでない一瞬の予定', () => {
    expect(dueReminders(indexOf('- [ ] 依頼 ##依頼\n  - @実施日時: 2026-11-10T09:00\n- [ ] 作業\n  - @実施日時: 2026-11-10T09:00\n'), now, {})).toEqual([])
  })

  it('時刻の範囲のリマインドは返さない（一瞬だけ）', () => {
    expect(dueReminders(indexOf('- [ ] 範囲 ##リマインド\n  - @実施日時: 2026-11-10T09:00/10:00\n'), now, {})).toEqual([])
  })
})

describe('dueReminders：繰り返し・並び・同じ分', () => {
  it('毎日 9:00 のリマインド（2026-11-01 から）は、いま 11/10 9:05 で今日の回を返す（id は <path>#<行>#<日付>）', () => {
    const idx = indexOf('- [ ] 毎朝 ##リマインド\n  - @実施日時: 2026-11-01T09:00\n  - @繰り返し: FREQ=DAILY\n')
    expect(dueReminders(idx, at('2026-11-10T09:05'), {})).toEqual([{ id: 'a.md#0#2026-11-10', title: '毎朝', at: '2026-11-10T09:00', kind: 'remind', path: 'a.md', line: 0 }])
  })

  it('繰り返しの今日の回を知らせたら、同じ日はもう返さない', () => {
    const idx = indexOf('- [ ] 毎朝 ##リマインド\n  - @実施日時: 2026-11-01T09:00\n  - @繰り返し: FREQ=DAILY\n')
    const first = dueReminders(idx, at('2026-11-10T09:05'), {})
    const notified = markNotified({}, first)
    expect(dueReminders(idx, at('2026-11-10T09:06'), notified)).toEqual([])
    // 次の日の回は、また返す
    expect(dueReminders(idx, at('2026-11-11T09:00'), notified).map((r) => r.id)).toEqual(['a.md#0#2026-11-11'])
  })

  it('同じ分に 2 つあれば、2 つとも返す。並びは at の早い順 → id の順', () => {
    const idx = indexOf(
      '- [ ] B ##リマインド\n  - @実施日時: 2026-11-10T10:00\n- [ ] A ##リマインド\n  - @実施日時: 2026-11-10T10:00\n- [ ] 早い ##リマインド\n  - @実施日時: 2026-11-10T08:00\n',
    )
    expect(dueReminders(idx, at('2026-11-10T10:00'), {}).map((r) => [r.title, r.at])).toEqual([
      ['早い', '2026-11-10T08:00'],
      ['B', '2026-11-10T10:00'], // id の順：a.md#0 が a.md#3 より前
      ['A', '2026-11-10T10:00'],
    ])
  })
})

describe('dueReminders：@通知（TASK-57。いま 2026-11-17 10:00）', () => {
  const now = at('2026-11-17T10:00')

  it('作業のタスクの @通知（今日 09:00）は 1 件。kind は notify、id は <パス>#<タスクの行>@<通知の行>', () => {
    const index = indexOf('- [ ] 作業A\n  - @通知: 2026-11-17T09:00\n')
    expect(dueReminders(index, now, {})).toEqual([{ id: 'a.md|作業A|2026-11-17T09:00', title: '作業A', at: '2026-11-17T09:00', kind: 'notify', path: 'a.md', line: 0 }])
  })

  it('同じタスクに 09:00 と 15:00 の @通知：10:00 の時点では 09:00 の 1 件だけ。15:00 は行が別の id で、その時刻に 1 回', () => {
    const index = indexOf('- [ ] 作業A\n  - @通知: 2026-11-17T09:00\n  - @通知: 2026-11-17T15:00\n')
    expect(dueReminders(index, now, {}).map((r) => r.id)).toEqual(['a.md|作業A|2026-11-17T09:00'])
    expect(dueReminders(index, at('2026-11-17T15:00'), {}).map((r) => r.id)).toEqual(['a.md|作業A|2026-11-17T09:00', 'a.md|作業A|2026-11-17T15:00'])
  })

  it('notified に、その id と同じ at があれば 0 件（2 回知らせない）', () => {
    const index = indexOf('- [ ] 作業A\n  - @通知: 2026-11-17T09:00\n')
    expect(dueReminders(index, now, { 'a.md|作業A|2026-11-17T09:00': '2026-11-17T09:00' })).toEqual([])
  })

  it('知らせたあとで日時を今日の別の時刻に書き換えたら、新しい時刻でまた返す', () => {
    const index = indexOf('- [ ] 作業A\n  - @通知: 2026-11-17T09:30\n')
    // id は時刻を含むので、書き換えた時刻は別の id になる（古い 09:00 の記録とは一致せず、09:30 は返る）
    expect(dueReminders(index, now, { 'a.md|作業A|2026-11-17T09:00': '2026-11-17T09:00' }).map((r) => r.at)).toEqual(['2026-11-17T09:30'])
  })

  it('きのうの @通知 は、ここでは返さない（過ぎた分は pastReminders が数える）', () => {
    const index = indexOf('- [ ] 作業A\n  - @通知: 2026-11-16T09:00\n')
    expect(dueReminders(index, now, {})).toEqual([])
  })

  it('完了・中止のタスクの @通知 は、知らせない', () => {
    const index = indexOf('- [x] 終わった\n  - @通知: 2026-11-17T09:00\n- [-] やめた\n  - @通知: 2026-11-17T09:00\n')
    expect(dueReminders(index, now, {})).toEqual([])
  })

  it('日付だけの @通知 は、知らせない（点検の波線が出る）', () => {
    const index = indexOf('- [ ] 作業A\n  - @通知: 2026-11-17\n')
    expect(dueReminders(index, now, {})).toEqual([])
  })

  it('上に行を足しても、同じ通知を 2 回知らせない（id は行番号に頼らない。TASK-57 のレビュー-001）', () => {
    const before = indexOf('- [ ] 作業A\n  - @通知: 2026-11-17T09:00\n')
    const first = dueReminders(before, now, {})
    expect(first.map((r) => r.id)).toEqual(['a.md|作業A|2026-11-17T09:00'])
    const notified = markNotified({}, first)

    // 同じファイルの上に、別のタスクを 2 行足す（作業A の行は 0 から 2 に移る）
    const after = indexOf('- [ ] 上に足したタスク\n  - [ ] 子\n- [ ] 作業A\n  - @通知: 2026-11-17T09:00\n')
    expect(dueReminders(after, now, notified)).toEqual([])
  })

  it('同じ題・同じ時刻の通知が同じファイルに 2 つあると、2 つ目は #2 の id で、別々に 1 回ずつ知らせる', () => {
    const index = indexOf('- [ ] 作業A\n  - @通知: 2026-11-17T09:00\n- [ ] 作業A\n  - @通知: 2026-11-17T09:00\n')
    expect(dueReminders(index, now, {}).map((r) => r.id)).toEqual(['a.md|作業A|2026-11-17T09:00', 'a.md|作業A|2026-11-17T09:00#2'])
    const notified = markNotified({}, dueReminders(index, now, {}))
    expect(dueReminders(index, now, notified)).toEqual([])
  })

  it('同じ分にリマインドと通知があれば、どちらも返す。並びは at の早い順 → id の順', () => {
    const index = indexOf('- [ ] 作業A\n  - @通知: 2026-11-17T09:00\n- [ ] 準備 ##リマインド\n  - @実施日時: 2026-11-17T09:00\n')
    // 同じ at は id の文字コード順（'#' は '|' より前）
    expect(dueReminders(index, now, {}).map((r) => [r.kind, r.id])).toEqual([
      ['remind', 'a.md#2'],
      ['notify', 'a.md|作業A|2026-11-17T09:00'],
    ])
  })
})

describe('dueReminders：path と line（TASK-117。タスクの題の行。0 始まり）', () => {
  it('2 つ目のタスクに @通知：line は 1（タスクの題の行。@通知の行の 2 ではない）・path は a.md', () => {
    const index = indexOf('- [ ] 先\n- [ ] 作業A\n  - @通知: 2026-11-17T09:00\n')
    expect(dueReminders(index, at('2026-11-17T10:00'), {})).toEqual([
      { id: 'a.md|作業A|2026-11-17T09:00', title: '作業A', at: '2026-11-17T09:00', kind: 'notify', path: 'a.md', line: 1 },
    ])
  })

  it('2 つ目のタスクのリマインド：line は 1・path は a.md', () => {
    const index = indexOf('- [ ] 先\n- [ ] 後 ##リマインド\n  - @実施日時: 2026-11-10T09:00\n')
    expect(dueReminders(index, at('2026-11-10T09:05'), {})).toEqual([
      { id: 'a.md#1', title: '後', at: '2026-11-10T09:00', kind: 'remind', path: 'a.md', line: 1 },
    ])
  })
})

describe('noticeText：Notice と OS 通知の文字（TASK-120。文字は移す前と同じ）', () => {
  it('リマインドは「リマインド：朝会（9:00）」', () => {
    expect(noticeText({ id: 'a.md#0', title: '朝会', at: '2026-11-10T09:00', kind: 'remind', path: 'a.md', line: 0 })).toBe('リマインド：朝会（9:00）')
  })

  it('通知は「通知：B に催促（15:05）」（時刻は 0 を付けない）', () => {
    expect(noticeText({ id: 'a.md|B に催促|2026-11-10T15:05', title: 'B に催促', at: '2026-11-10T15:05', kind: 'notify', path: 'a.md', line: 0 })).toBe(
      '通知：B に催促（15:05）',
    )
  })
})

describe('markNotified・pruneNotified', () => {
  it('markNotified は新しいオブジェクトを返し、元は変えない', () => {
    const before = { x: '2026-11-10T09:00' }
    const after = markNotified(before, [{ id: 'y', title: 't', at: '2026-11-10T10:00', kind: 'remind', path: 'a.md', line: 0 }])
    expect(after).toEqual({ x: '2026-11-10T09:00', y: '2026-11-10T10:00' })
    expect(before).toEqual({ x: '2026-11-10T09:00' })
  })

  it('pruneNotified は、日付が今日より前のものを消す', () => {
    expect(pruneNotified({ a: '2026-11-09T23:59', b: '2026-11-10T00:00', c: '2026-11-11T09:00' }, '2026-11-10')).toEqual({
      b: '2026-11-10T00:00',
      c: '2026-11-11T09:00',
    })
  })
})
