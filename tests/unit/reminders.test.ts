import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { VaultIndex, type Clock } from 'mywork-md-parser'
import { dueReminders, markNotified, pruneNotified } from '../../src/features/reminders'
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
      { id: '_その他.md#5', title: '部長に予算を確認', at: '2026-11-10T15:00' },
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
    expect(dueReminders(changed, at('2026-11-10T16:00'), notified)).toEqual([{ id: '_その他.md#5', title: '部長に予算を確認', at: '2026-11-10T16:00' }])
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
    expect(dueReminders(idx, at('2026-11-10T09:05'), {})).toEqual([{ id: 'a.md#0#2026-11-10', title: '毎朝', at: '2026-11-10T09:00' }])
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

describe('markNotified・pruneNotified', () => {
  it('markNotified は新しいオブジェクトを返し、元は変えない', () => {
    const before = { x: '2026-11-10T09:00' }
    const after = markNotified(before, [{ id: 'y', title: 't', at: '2026-11-10T10:00' }])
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
