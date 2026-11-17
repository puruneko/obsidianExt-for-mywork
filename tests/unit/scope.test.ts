import { describe, it, expect } from 'vitest'
import type { QueryConditions } from 'mywork-md-parser'
import { defaultScope, folderName, parseSavedScope, resolveScope, scopeKey, scopeMenuOptions, type ScopeContext } from '../../src/features/scope'

const conditions = { states: ['todo'] } as unknown as QueryConditions

const ctx: ScopeContext = {
  activeFile: '総務/行事.md',
  project: { path: '総務/行事.md', name: '社員旅行' },
  views: [{ name: '今週の期限', conditions }],
}

describe('defaultScope・parseSavedScope', () => {
  it('AC8: defaultScope は、ガントが project、ほかは vault', () => {
    expect(defaultScope('gantt')).toEqual({ type: 'project' })
    for (const v of ['calendar', 'dashboard', 'kanban'] as const) expect(defaultScope(v)).toEqual({ type: 'vault' })
  })

  it('AC8: そのビューで使えない値（ガント以外の project）は、そのビューの初めの範囲', () => {
    expect(parseSavedScope({ type: 'project' }, 'calendar')).toEqual({ type: 'vault' })
    expect(parseSavedScope({ type: 'project' }, 'gantt')).toEqual({ type: 'project' })
  })

  it('AC8: 壊れた値は、そのビューの初めの範囲', () => {
    for (const bad of [undefined, null, 3, 'x', {}, { type: 'folder' }, { type: 'folder', path: 3 }, { type: 'query', name: '' }, { type: 'へん' }]) {
      expect(parseSavedScope(bad, 'kanban')).toEqual({ type: 'vault' })
      expect(parseSavedScope(bad, 'gantt')).toEqual({ type: 'project' })
    }
  })

  it('正しい値はそのまま読む', () => {
    expect(parseSavedScope({ type: 'folder', path: '総務/' }, 'dashboard')).toEqual({ type: 'folder', path: '総務/' })
    expect(parseSavedScope({ type: 'query', name: '今週の期限' }, 'dashboard')).toEqual({ type: 'query', name: '今週の期限' })
    expect(parseSavedScope({ type: 'file' }, 'calendar')).toEqual({ type: 'file' })
  })

  it('覚える鍵は <ビュー>.scope', () => {
    expect(scopeKey('gantt')).toBe('gantt.scope')
    expect(scopeKey('kanban')).toBe('kanban.scope')
  })
})

describe('resolveScope', () => {
  it('AC8: vault・folder はそのまま', () => {
    expect(resolveScope({ type: 'vault' }, ctx)).toEqual({ type: 'vault' })
    expect(resolveScope({ type: 'folder', path: '総務/' }, ctx)).toEqual({ type: 'folder', path: '総務/' })
  })

  it('AC8: query は名前で保存したビューの条件を引く。その名前がなければ null', () => {
    expect(resolveScope({ type: 'query', name: '今週の期限' }, ctx)).toEqual({ type: 'query', name: '今週の期限', conditions })
    expect(resolveScope({ type: 'query', name: 'ない名前' }, ctx)).toBeNull()
  })

  it('AC8: file は開いているファイルがあれば file、なければ null', () => {
    expect(resolveScope({ type: 'file' }, ctx)).toEqual({ type: 'file', path: '総務/行事.md' })
    expect(resolveScope({ type: 'file' }, { ...ctx, activeFile: null })).toBeNull()
  })

  it('AC8: project は案件があれば project、なければ null', () => {
    expect(resolveScope({ type: 'project' }, ctx)).toEqual({ type: 'project', path: '総務/行事.md', name: '社員旅行' })
    expect(resolveScope({ type: 'project' }, { ...ctx, project: null })).toBeNull()
  })
})

describe('scopeMenuOptions：「対象」のメニューの選択肢と順', () => {
  const state = { projectCount: 23, lastFolder: null, lastQuery: null, activeFile: null }

  it('AC2: ガントは 5 つ（Vault 全体・フォルダ…・条件…・いま開いているファイル・いまの案件）', () => {
    const o = scopeMenuOptions('gantt', state)
    expect(o.map((x) => x.id)).toEqual(['vault', 'folder', 'query', 'file', 'project'])
    expect(o.map((x) => x.label)).toEqual(['Vault 全体', 'フォルダ…', '条件…', 'いま開いているファイル', 'いまの案件'])
    expect(o[0].sub).toBe('案件 23')
    expect(o[1].changeLabel).toBe('変える…')
    expect(o[3].sub).toBe('なし')
    expect(o[4].sub).toBe('ガントだけ')
  })

  it('AC2: ほかのビューは 4 つ（いまの案件は出さない）', () => {
    for (const v of ['calendar', 'dashboard', 'kanban'] as const) expect(scopeMenuOptions(v, state).map((x) => x.id)).toEqual(['vault', 'folder', 'query', 'file'])
  })

  it('最後に選んだフォルダ・条件・開いているファイルの名前が入る', () => {
    const o = scopeMenuOptions('dashboard', { projectCount: 3, lastFolder: '総務/部/', lastQuery: '今週の期限', activeFile: '総務/行事.md' })
    expect(o.map((x) => x.label)).toEqual(['Vault 全体', 'フォルダ：部', '条件：今週の期限', 'いま開いているファイル'])
    expect(o[3].sub).toBe('行事.md')
  })

  it('folderName：末尾の / を除いた最後の名前', () => {
    expect(folderName('総務/')).toBe('総務')
    expect(folderName('総務/部/')).toBe('部')
    expect(folderName('')).toBe('')
  })
})
