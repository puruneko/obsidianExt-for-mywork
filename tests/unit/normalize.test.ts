import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { resolve, relative } from 'node:path'
import { VaultIndex } from 'mywork-md-parser'
import { planNormalizeAll } from '../../src/features/normalize'

// テスト用の Vault の md を全部、索引に入れる（古い書き方.md と、markdownParser の fixture 4 つ）
const vaultDir = resolve(__dirname, '../obs-e2e/vault')
function mdFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = resolve(dir, name)
    if (name === '.obsidian') return []
    return statSync(p).isDirectory() ? mdFiles(p) : name.endsWith('.md') ? [p] : []
  })
}
const index = new VaultIndex()
for (const f of mdFiles(vaultDir)) index.setFile(relative(vaultDir, f).split('\\').join('/'), readFileSync(f, 'utf8'))

describe('planNormalizeAll', () => {
  const plans = planNormalizeAll(index)

  it('候補のあるファイルだけを返す（古い書き方.md だけ。fixture 4 つは候補なし）', () => {
    expect(plans.map((p) => p.path)).toEqual(['古い書き方.md'])
  })

  it('説明の例の 3 行が候補になる（前と後）', () => {
    const pairs = plans[0].edits.map((e) => [e.before, e.after])
    expect(pairs).toEqual([
      ['# 旧案件 #close', '# 旧案件 ##終了'],
      ['  - @due: 2026/11/6', '  - @期限: 2026-11-06'],
      ['  - @schedule: 2026.11.10', '  - @実施日時: 2026-11-10'],
    ])
  })

  it('題の中の日付（11/6まで!!）は候補にならない', () => {
    expect(plans[0].edits.some((e) => e.before.includes('11/6まで'))).toBe(false)
  })

  it('候補は行の番号の順で、すべて理由（reason）と変更（change）を持つ', () => {
    const lines = plans[0].edits.map((e) => e.line)
    expect(lines).toEqual([...lines].sort((a, b) => a - b))
    for (const e of plans[0].edits) {
      expect(e.reason).not.toBe('')
      expect(e.change.insert).not.toBe('')
    }
  })

  it('パスの順に並ぶ（複数のファイルに候補があるとき）', () => {
    const idx = new VaultIndex()
    idx.setFile('b.md', '# B #close\n')
    idx.setFile('a.md', '# A #close\n')
    expect(planNormalizeAll(idx).map((p) => p.path)).toEqual(['a.md', 'b.md'])
  })

  it('候補がなければ空の配列', () => {
    const idx = new VaultIndex()
    idx.setFile('a.md', '# A\n- [ ] x\n')
    expect(planNormalizeAll(idx)).toEqual([])
  })
})
