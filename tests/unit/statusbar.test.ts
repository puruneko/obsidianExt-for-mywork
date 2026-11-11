import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { VaultIndex } from 'mywork-md-parser'
import { pastReminders, statusText } from '../../src/features/statusbar'
import { mergeSettings } from '../../src/settings/settings'

// markdownParser の fixture 4 つ（テスト用の Vault と同じパス・同じ文字）。古い書き方.md は入れない
const vault = resolve(__dirname, '../obs-e2e/vault')
const FILES = ['案件/社内システム.md', '_その他.md', '会議/2026-11-12 仕様すり合わせ.md', '無題.md']
const index = new VaultIndex(mergeSettings(undefined).settings.parser)
for (const f of FILES) index.setFile(f, readFileSync(resolve(vault, f), 'utf8'))

const at = (now: string) => ({ today: now.slice(0, 10), now })

describe('statusText', () => {
  it('今日 11/10（10:40）：超過 1 ・ 今日 1、過ぎたリマインドは 0', () => {
    expect(statusText(index, at('2026-11-10T10:40'))).toEqual({ main: '超過 1 ・ 今日 1', reminders: 0 })
  })

  it('いま 15:10：リマインドが 1 つ過ぎている（部長に予算を確認）', () => {
    const s = statusText(index, at('2026-11-10T15:10'))
    expect(s.reminders).toBe(1)
    expect(pastReminders(index, at('2026-11-10T15:10')).map((t) => t.item.title)).toEqual(['部長に予算を確認'])
  })

  it('リマインドの時刻ちょうどは「過ぎた」に入る（いま以前）', () => {
    expect(statusText(index, at('2026-11-10T15:00')).reminders).toBe(1)
    expect(statusText(index, at('2026-11-10T14:59')).reminders).toBe(0)
  })

  it('終わったリマインドは数えない', () => {
    const idx = new VaultIndex()
    idx.setFile('a.md', '- [x] 終わった ##リマインド\n  - @実施日時: 2026-11-10T09:00\n- [ ] まだ ##リマインド\n  - @実施日時: 2026-11-10T09:30\n')
    expect(pastReminders(idx, at('2026-11-10T10:00')).map((t) => t.item.title)).toEqual(['まだ'])
  })

  it('いちばん古いリマインドが先頭', () => {
    const idx = new VaultIndex()
    idx.setFile('a.md', '- [ ] 新しい ##リマインド\n  - @実施日時: 2026-11-10T09:30\n- [ ] 古い ##リマインド\n  - @実施日時: 2026-11-09T09:00\n')
    expect(pastReminders(idx, at('2026-11-10T10:00')).map((t) => t.item.title)).toEqual(['古い', '新しい'])
  })

  it('期限が過ぎていても、終わったタスクは超過に数えない', () => {
    const idx = new VaultIndex()
    idx.setFile('a.md', '- [x] 終わった\n  - @期限: 2026-11-01\n- [ ] 超過\n  - @期限: 2026-11-01\n- [ ] 先\n  - @期限: 2026-11-30\n')
    expect(statusText(idx, at('2026-11-10T10:00')).main).toMatch(/^超過 1 /)
  })
})
