import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { VaultIndex, type Clock } from 'mywork-md-parser'
import { toGanttRows } from '../../src/bridge/gantt'
import { mergeSettings } from '../../src/settings/settings'

const settings = mergeSettings(undefined).settings
const clock: Clock = { today: '2026-11-10', now: '2026-11-10T15:10' }

// ガントの行のロック（TASK-33）：元の md の項目が @EVENT_LOCK なら locked: true
const vault = resolve(__dirname, '../obs-e2e/vault')
const FILES = ['案件/社内システム.md', '_その他.md', '会議/2026-11-12 仕様すり合わせ.md', '無題.md']
const SHELF = '案件/社内システム.md'

describe('toGanttRows：ロックの行（TASK-33）', () => {
  it('AC3: @EVENT_LOCK の項目の行は locked: true、ほかの行には locked がない', () => {
    const index = new VaultIndex(settings.parser)
    for (const f of FILES) {
      const text = readFileSync(resolve(vault, f), 'utf8')
      if (f !== SHELF) {
        index.setFile(f, text)
        continue
      }
      // 「画面一覧の作成」の行の下に、ロックの行を 1 つ足す
      const lines = text.split('\n')
      const at = lines.findIndex((l) => l.includes('画面一覧の作成'))
      lines.splice(at + 1, 0, '    - @EVENT_LOCK:') // タスクの属性は、タスクより 2 段下げる
      index.setFile(f, lines.join('\n'))
    }
    const project = index.projectsByName('新基幹システム導入')[0]
    const rows = toGanttRows(index, { type: 'project', project }, clock)
    expect(rows.filter((r) => r.locked === true).map((r) => r.title)).toEqual(['画面一覧の作成'])
  })
})
