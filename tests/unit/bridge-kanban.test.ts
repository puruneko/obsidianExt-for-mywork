import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { VaultIndex, type Clock } from 'mywork-md-parser'
import { toKanbanCards } from '../../src/bridge/kanban'
import { mergeSettings } from '../../src/settings/settings'

// markdownParser の M9 で、見出し「タスク」を隠す既定がなくなった。この fixture の「## タスク」は隠す設定で確かめる
const settings = mergeSettings({ parser: { hiddenHeadings: ['タスク'] } }).settings
const clock: Clock = { today: '2026-11-10', now: '2026-11-10T10:40' }

// markdownParser の fixture 4 つ（テスト用の Vault と同じパス・同じ文字）。古い書き方.md は入れない
const vault = resolve(__dirname, '../obs-e2e/vault')
const FILES = ['案件/社内システム.md', '_その他.md', '会議/2026-11-12 仕様すり合わせ.md', '無題.md']
function makeIndex(): VaultIndex {
  const index = new VaultIndex(settings.parser)
  for (const f of FILES) index.setFile(f, readFileSync(resolve(vault, f), 'utf8'))
  return index
}

describe('toKanbanCards（fixture・今日 11/10）', () => {
  const cards = toKanbanCards(makeIndex(), clock, settings)
  const card = (title: string) => {
    const c = cards.find((x) => x.title === title)
    if (!c) throw new Error(`${title} のカードがない`)
    return c
  }

  it('帳票レイアウト確認：期限のチップ（4 日超過・overdue）と所属の行', () => {
    const c = card('帳票レイアウト確認')
    expect(c.chip).toEqual({ text: '期限 11/6 ・ 4 日超過', overdue: true })
    expect(c.context).toBe('新基幹システム導入 › 設計フェーズ')
    expect(c.id).toBe('案件/社内システム.md#11')
  })

  it('Bさんに見積を依頼：実施日時のチップ・person Bさん', () => {
    const c = card('Bさんに見積を依頼')
    expect(c.chip).toEqual({ text: '11/12 10:00', overdue: false })
    expect(c.person).toBe('Bさん')
    expect(c.state).toBe('waiting')
  })

  it('端末の見積を取る：期限のチップ（あと 2 日）', () => {
    expect(card('端末の見積を取る').chip).toEqual({ text: '期限 11/12 ・ あと 2 日', overdue: false })
  })

  it('締め日を経理に確認：想定期間のチップ・person Cさん', () => {
    const c = card('締め日を経理に確認')
    expect(c.chip).toEqual({ text: '想定 11/11–11/13', overdue: false })
    expect(c.person).toBe('Cさん')
  })

  it('終わったタスク（要件の確認 11/04・終わった作業）は、今週の完了でないので出ない', () => {
    const titles = cards.map((c) => c.title)
    expect(titles).not.toContain('要件の確認')
    expect(titles).not.toContain('終わった作業')
  })

  it('今週に完了したタスクは、完了のチップつきで出る', () => {
    const idx = new VaultIndex()
    idx.setFile('a.md', '- [x] 今週終わった\n  - @DONE: 2026-11-09\n- [x] 先週終わった\n  - @DONE: 2026-11-06\n')
    const cs = toKanbanCards(idx, clock, settings)
    expect(cs.map((c) => c.title)).toEqual(['今週終わった'])
    expect(cs[0].chip?.overdue).toBe(false)
    expect(cs[0].chip?.text).toBeTruthy()
  })

  it('チップのない（日時のない）タスクは chip なし。案件の外のタスクの所属の行は、ファイルの名前から始まる', () => {
    const c = card('勤怠の端末 見積とる')
    expect(c.chip).toBeUndefined()
    expect(c.context ?? '').not.toContain('›')
  })
})
