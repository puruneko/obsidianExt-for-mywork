import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { VaultIndex, todayEntries, weeklyMaterials, type Clock } from 'mywork-md-parser'
import { toWeeklyVM } from '../../src/bridge/dashboard'
import { weekMonday, weeklyReportPath } from '../../src/features/weekly'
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

describe('toWeeklyVM：fixture（今日 11/10）', () => {
  const index = fixtureIndex()
  const vm = toWeeklyVM(index, clock, settings)

  it('needMilestone [勤怠システムの更新]・unknowns [新基幹システム導入 › 送料の扱い]・longCarry []・unowned 4 ファイル', () => {
    expect(vm.needMilestone.map((p) => p.name)).toEqual(['勤怠システムの更新'])
    expect(vm.unknowns.map((u) => [u.project, u.text])).toEqual([['新基幹システム導入', '送料の扱い']])
    expect(vm.longCarry).toEqual([])
    expect(vm.unowned).toHaveLength(4)
  })

  it('区切りを置く案件は、案件の見出し 1 の行の id（<パス>#<行>）と飛び先を持つ', () => {
    const p = vm.needMilestone[0]
    // 「# 勤怠システムの更新」は md の 36 行目（0 始まりで 35）
    expect(p.id).toBe('案件/社内システム.md#35')
    expect(p.target).toEqual({ path: '案件/社内システム.md', line: 35 })
  })

  it('わからない の飛び先は、その行', () => {
    const u = vm.unknowns[0]
    expect(u.target.path).toBe('案件/社内システム.md')
    expect(readFileSync(resolve(vault, u.target.path), 'utf8').split('\n')[u.target.line]).toContain('わからない')
  })

  it('案件に属さないタスクは、パーサーの材料（weeklyMaterials）と同じファイルの並び・数', () => {
    const m = weeklyMaterials(index, clock)
    expect(vm.unowned.map((g) => [g.path, g.total])).toEqual(m.unowned.map((g) => [g.path, g.total]))
    expect(vm.unowned.every((g) => g.target.line === 0)).toBe(true)
  })
})

describe('週報のファイルのパス（weeklyReportPath・weekMonday）', () => {
  it('<フォルダ>/<月曜> 週報.md。フォルダの / の有無・先頭の / は気にしない。空なら Vault の直下', () => {
    expect(weeklyReportPath('週報/', '2026-11-09')).toBe('週報/2026-11-09 週報.md')
    expect(weeklyReportPath('週報', '2026-11-09')).toBe('週報/2026-11-09 週報.md')
    expect(weeklyReportPath('/記録/週報//', '2026-11-09')).toBe('記録/週報/2026-11-09 週報.md')
    expect(weeklyReportPath('', '2026-11-09')).toBe('2026-11-09 週報.md')
  })

  it('今週の月曜：水曜の 11/11 → 11/09、日曜の 11/15 → 11/09、月曜の 11/09 → 11/09', () => {
    expect(weekMonday('2026-11-11')).toBe('2026-11-09')
    expect(weekMonday('2026-11-15')).toBe('2026-11-09')
    expect(weekMonday('2026-11-09')).toBe('2026-11-09')
  })
})

describe('toWeeklyVM：持ち越し 3 日以上', () => {
  it('carriedDays 3 以上のタスクだけが longCarry に入り、carriedDays と所属の行を持つ', () => {
    const index = fixtureIndex({
      '追加.md': ['- [ ] 持ち越し 4 日', '  - @実施日時: 2026-11-04', '- [ ] 持ち越し 1 日', '  - @実施日時: 2026-11-09', ''].join('\n'),
    })
    const vm = toWeeklyVM(index, clock, settings)
    // 持ち越しの日数は、カレンダーの今日やると同じ数え方（todayEntries の carriedDays。営業日で数える）
    const carried = todayEntries(index, clock.today, clock).find((e) => e.ref.item.title === '持ち越し 4 日')!.carriedDays
    expect(carried).toBeGreaterThanOrEqual(3)
    expect(vm.longCarry.map((t) => [t.title, t.carriedDays])).toEqual([['持ち越し 4 日', carried]])
    expect(vm.longCarry[0].id).toBe('追加.md#0')
  })
})
