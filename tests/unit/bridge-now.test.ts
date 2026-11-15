import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { VaultIndex, todayEntries, type Clock } from 'mywork-md-parser'
import { taskKey, toNowVM } from '../../src/bridge/dashboard'
import { mergeSettings } from '../../src/settings/settings'

const settings = mergeSettings(undefined).settings
// fixture：今日 11/10・いま 15:10（markdownParser の fixture と同じ）
const clock: Clock = { today: '2026-11-10', now: '2026-11-10T15:10' }

const vault = resolve(__dirname, '../obs-e2e/vault')
const FILES = ['案件/社内システム.md', '_その他.md', '会議/2026-11-12 仕様すり合わせ.md', '無題.md']

function fixtureIndex(extra: Record<string, string> = {}): VaultIndex {
  const index = new VaultIndex(settings.parser)
  for (const f of FILES) index.setFile(f, readFileSync(resolve(vault, f), 'utf8'))
  for (const [p, t] of Object.entries(extra)) index.setFile(p, t)
  return index
}
const titles = (vms: { title: string }[]) => vms.map((v) => v.title)

describe('toNowVM：fixture（今日 11/10・いま 15:10）', () => {
  const now = toNowVM(fixtureIndex(), clock, settings)

  it('reminders [部長に予算を確認]・today [Aさんにお礼を言う]・doing [画面一覧の作成]・doneToday []（今日の @DONE なし）', () => {
    expect(titles(now.reminders)).toEqual(['部長に予算を確認'])
    expect(titles(now.today)).toEqual(['Aさんにお礼を言う'])
    expect(titles(now.doing)).toEqual(['画面一覧の作成'])
    expect(now.doneToday).toEqual([])
  })

  it('リマインド：id は <パス>#<行>、種類の形・所属の行がタスクの VM と同じ', () => {
    const r = now.reminders[0]
    expect(r.id).toBe('_その他.md#5')
    expect(r.state).toBe('todo')
    expect(r.sourcePath).toBe('_その他.md')
  })

  it('持ち越しのない今日やるには carriedDays がない', () => {
    expect(now.today[0].carriedDays).toBeUndefined()
  })
})

describe('toNowVM：今日やるはカレンダーの今日やると同じ並び（todayEntries）', () => {
  it('2 つの関数の結果の id の並びが同じ（持ち越し・期限が近い順・書いた順）', () => {
    const index = fixtureIndex({
      '追加.md': [
        '- [ ] 持ち越し 3 日',
        '  - @実施日時: 2026-11-07',
        '- [ ] 期限が近い',
        '  - @実施日時: 2026-11-10',
        '  - @期限: 2026-11-11',
        '- [ ] 期限が遠い',
        '  - @実施日時: 2026-11-10',
        '  - @期限: 2026-12-01',
        '- [ ] 期限なし',
        '  - @実施日時: 2026-11-10',
        '',
      ].join('\n'),
    })
    const expected = todayEntries(index, clock.today, clock).map((e) => taskKey(e.ref.path, e.ref.item.line))
    const now = toNowVM(index, clock, settings)
    expect(now.today.map((t) => t.id)).toEqual(expected)
    // 並びが空でない・持ち越しが先頭にある（比べる意味がある）
    expect(expected.length).toBeGreaterThanOrEqual(4)
    const first = todayEntries(index, clock.today, clock)[0]
    expect(first.carriedDays).toBeGreaterThan(0)
    expect(now.today[0]).toMatchObject({ title: '持ち越し 3 日', carriedDays: first.carriedDays })
  })
})

describe('toNowVM：リマインド・今日の完了・作業中', () => {
  const md = (lines: string[]) => lines.join('\n') + '\n'

  it('リマインド：時刻を過ぎて終わっていない今日のものだけ（いまより後・昨日・完了・日付だけは出ない）。時刻の早い順', () => {
    const index = fixtureIndex({
      'リ.md': md([
        '- [ ] 14 時 ##リマインド',
        '  - @実施日時: 2026-11-10T14:00',
        '- [ ] 9 時 ##リマインド',
        '  - @実施日時: 2026-11-10T09:00',
        '- [ ] 16 時 ##リマインド',
        '  - @実施日時: 2026-11-10T16:00',
        '- [x] 終わった ##リマインド',
        '  - @実施日時: 2026-11-10T08:00',
        '- [ ] 昨日 ##リマインド',
        '  - @実施日時: 2026-11-09T10:00',
        '- [ ] 日付だけ ##リマインド',
        '  - @実施日時: 2026-11-10',
      ]),
    })
    expect(titles(toNowVM(index, clock, settings).reminders)).toEqual(['9 時', '14 時', '部長に予算を確認'])
  })

  it('繰り返しのリマインドは、今日の回が出る（タスクの id は <パス>#<行>）', () => {
    const index = fixtureIndex({
      '繰.md': md(['- [ ] 毎朝 ##リマインド', '  - @実施日時: 2026-11-01T09:00', '  - @繰り返し: FREQ=DAILY']),
    })
    const r = toNowVM(index, clock, settings).reminders.find((t) => t.title === '毎朝')
    expect(r?.id).toBe('繰.md#0')
  })

  it('今日の完了：今日 @DONE が付いたタスクだけ（昨日のものは出ない）', () => {
    const index = fixtureIndex({
      '完.md': md([
        '- [x] 今日終えた',
        '  - @DONE: 2026-11-10',
        '- [x] 昨日終えた',
        '  - @DONE: 2026-11-09',
        '- [ ] まだ',
      ]),
    })
    const now = toNowVM(index, clock, settings)
    expect(titles(now.doneToday)).toEqual(['今日終えた'])
    // 今日終えたものは、今日やる・作業中には出ない（完了しているため）
    expect(titles(now.today)).not.toContain('今日終えた')
  })

  it('作業中：状態が作業中のタスク（完了・中止は入らない）。並びはパスの順 → 上からの順', () => {
    const index = fixtureIndex({ '作.md': md(['- [>] 作業 A', '- [x] 終わり', '- [-] 中止']) })
    expect(titles(toNowVM(index, clock, settings).doing)).toEqual(['作業 A', '画面一覧の作成'])
  })

  it('0 件のまとまりは空の配列', () => {
    const index = new VaultIndex(settings.parser)
    expect(toNowVM(index, clock, settings)).toEqual({ reminders: [], today: [], doing: [], doneToday: [] })
  })
})
