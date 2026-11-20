import { describe, it, expect } from 'vitest'
import { VaultIndex } from 'mywork-md-parser'
import {
  PRESETS,
  appendBlock,
  demoteHeadings,
  newShelfPath,
  projectTemplate,
  pushRecentShelf,
  shelfChoices,
  templateEntries,
  validateProjectName,
} from '../../src/features/templates'
import { mergeSettings } from '../../src/settings/settings'

const A3_PROJECT = `# 展示会の準備
- @ゴール:
- @期限:

## タスク
- 最初の区切り
  - @期限:
  - [ ]

## メモ
`

describe('projectTemplate', () => {
  it('設定のファイルがないとき、元の spec の A3 の形の {{案件名}} を名前にした文字を返す', () => {
    expect(projectTemplate('展示会の準備')).toBe(A3_PROJECT)
  })

  it('設定のファイルの文字があれば、その中の {{案件名}} を全部名前にする（最後の改行がなければ足す）', () => {
    expect(projectTemplate('X', '# {{案件名}}\n- {{案件名}}の目的')).toBe('# X\n- Xの目的\n')
  })

  it('設定のファイルが空白だけなら、既定の形', () => {
    expect(projectTemplate('X', '  \n')).toBe(projectTemplate('X'))
  })

  it('作った案件の文字は、パーサーで 1 つの案件になり、ゴール・期限・最初の区切りを持つ', () => {
    const index = new VaultIndex(mergeSettings(undefined).settings.parser)
    index.setFile('案件/イベント.md', projectTemplate('展示会の準備'))
    const projects = index.projectsByName('展示会の準備')
    expect(projects).toHaveLength(1)
    expect(projects[0].goal ?? '').toBe('')
  })
})

describe('PRESETS：5 つ', () => {
  it('名前と並びが、案件・区切り・依頼・リマインド・会議の見出し', () => {
    expect(PRESETS.map((p) => p.name)).toEqual(['案件', '区切り', '依頼', 'リマインド', '会議の見出し'])
  })

  it('区切り：名前・@期限・- [ ]', () => {
    expect(PRESETS[1].text).toBe('- 名前\n  - @期限:\n  - [ ]\n')
  })

  it('依頼：- [ ] ##依頼 ＋ @関係者 ＋ @実施日時', () => {
    expect(PRESETS[2].text).toBe('- [ ] ##依頼\n  - @関係者:\n  - @実施日時:\n')
  })

  it('リマインド：- [ ] ##リマインド ＋ @実施日時', () => {
    expect(PRESETS[3].text).toBe('- [ ] ##リマインド\n  - @実施日時:\n')
  })

  it('会議の見出し：準備・メモ・決まったこと・宿題', () => {
    const headings = PRESETS[4].text.split('\n').filter((l) => l.startsWith('## '))
    expect(headings).toEqual(['## 準備', '## メモ', '## 決まったこと', '## 宿題'])
  })

  it('案件：projectTemplate の既定と同じ形（{{案件名}} が残る）', () => {
    expect(PRESETS[0].text).toBe(projectTemplate('{{案件名}}'))
  })
})

describe('templateEntries：テンプレートのフォルダの md を重ねる', () => {
  it('フォルダが空なら、プリセットの 5 つだけ（すべて preset）', () => {
    const list = templateEntries([])
    expect(list.map((t) => t.name)).toEqual(['案件', '区切り', '依頼', 'リマインド', '会議の見出し'])
    expect(list.every((t) => t.source === 'preset')).toBe(true)
  })

  it('名前がプリセットと同じなら、プリセットを上書きする（並びは変わらない）', () => {
    const list = templateEntries([{ name: '依頼', text: '- [ ] 自前の依頼 ##依頼\n' }])
    expect(list.map((t) => t.name)).toEqual(['案件', '区切り', '依頼', 'リマインド', '会議の見出し'])
    expect(list[2]).toEqual({ name: '依頼', text: '- [ ] 自前の依頼 ##依頼\n', source: 'file' })
  })

  it('違う名前は、プリセットのあとに名前の順で足す', () => {
    const list = templateEntries([
      { name: '日報', text: '## 日報\n' },
      { name: '週報', text: '## 週報\n' },
    ])
    expect(list.map((t) => t.name).slice(5)).toEqual(['日報', '週報'])
    expect(list[5]).toEqual({ name: '日報', text: '## 日報\n', source: 'file' })
  })
})

describe('demoteHeadings：見出しの段を 1 つ下げる', () => {
  it('# → ##、## → ###。見出しでない行・コードの囲みの中は変えない', () => {
    expect(demoteHeadings('# 案件\n- @ゴール:\n## タスク\n```\n# コメント\n```\n#タグ\n')).toBe(
      '## 案件\n- @ゴール:\n### タスク\n```\n# コメント\n```\n#タグ\n',
    )
  })
})

describe('validateProjectName', () => {
  it('前後の空白を除く', () => {
    expect(validateProjectName('  展示会の準備 ')).toEqual({ ok: true, name: '展示会の準備' })
  })

  it('空・空白だけ：「名前を入れてください」', () => {
    expect(validateProjectName('   ')).toEqual({ ok: false, message: '名前を入れてください' })
  })

  it.each(['A#B', 'A[B', 'A]B', 'A|B', 'A^B'])('「%s」は使えない', (n) => {
    expect(validateProjectName(n)).toEqual({ ok: false, message: '# [ ] | ^ は案件の名前に使えません（リンクが壊れるため）' })
  })
})

describe('shelfChoices：案件ファイルの候補の並び', () => {
  it('今の案件ファイル → 最近使った案件ファイル（今のファイルと重ならない・5 つまで）→ 新しい案件ファイル…', () => {
    const list = shelfChoices('案件/a.md', ['案件/a.md', '案件/b.md', '案件/c.md', '案件/d.md', '案件/e.md', '案件/f.md', '案件/g.md'])
    expect(list.map((c) => c.path)).toEqual(['案件/a.md', '案件/b.md', '案件/c.md', '案件/d.md', '案件/e.md', '案件/f.md', null])
    expect(list[list.length - 1].label).toBe('新しい案件ファイル…')
  })

  it('今開いているのが案件ファイルでない（null）：最近使った案件ファイルだけ（5 つ）→ 新しい案件ファイル…', () => {
    const list = shelfChoices(null, ['案件/a.md', '案件/b.md', '案件/c.md', '案件/d.md', '案件/e.md', '案件/f.md'])
    expect(list.map((c) => c.path)).toEqual(['案件/a.md', '案件/b.md', '案件/c.md', '案件/d.md', '案件/e.md', null])
  })

  it('Vault の中の案件ファイル（all）は、最近使ったものの後ろにパスの順で入り、重ならない', () => {
    const list = shelfChoices(null, ['総務/b.md'], ['経理/年末.md', '総務/b.md', '総務/a.md'])
    expect(list.map((c) => c.path)).toEqual(['総務/b.md', '経理/年末.md', '総務/a.md', null])
  })

  it('案件ファイルがひとつもなければ「新しい案件ファイル…」だけ', () => {
    expect(shelfChoices(null, [])).toEqual([{ path: null, label: '新しい案件ファイル…' }])
  })

  it('pushRecentShelf：先頭に入れ、重なりは除き、5 つまで', () => {
    expect(pushRecentShelf(['b', 'a', 'c'], 'a')).toEqual(['a', 'b', 'c'])
    expect(pushRecentShelf(['1', '2', '3', '4', '5'], '6')).toEqual(['6', '1', '2', '3', '4'])
  })
})

describe('newShelfPath：新しい案件ファイルの名前', () => {
  it('AC2: エラーの文は「ファイルの名前…」（「棚」を使わない）', () => {
    expect(newShelfPath('', '案件/')).toEqual({ ok: false, message: 'ファイルの名前を入れてください' })
    expect(newShelfPath('a//b', '案件/')).toEqual({ ok: false, message: 'ファイルの名前に使えない書き方です（/ の前後を空にしない・.. を使わない）' })
    expect(newShelfPath('a:b', '案件/')).toEqual({ ok: false, message: 'ファイルの名前に使えない文字があります' })
  })

  it('イベント → 案件/イベント.md', () => {
    expect(newShelfPath('イベント', '案件/')).toEqual({ ok: true, path: '案件/イベント.md' })
    expect(newShelfPath('イベント', '総務/')).toEqual({ ok: true, path: '総務/イベント.md' })
    expect(newShelfPath('イベント', '')).toEqual({ ok: true, path: 'イベント.md' })
  })

  it('/ を含む名前はフォルダになる。最後の .md は重ねない', () => {
    expect(newShelfPath('部署/イベント.md', '案件/')).toEqual({ ok: true, path: '案件/部署/イベント.md' })
  })

  it('空・.. ・/ の前後が空・使えない文字はエラー', () => {
    for (const n of ['', '  ', '../x', 'a//b', '/a', 'a:b']) expect(newShelfPath(n, '案件/').ok).toBe(false)
  })
})

describe('appendBlock：棚の最後に足す', () => {
  it('最後が改行で終わっていない：改行 2 つ（改行 1 つ＋空行 1 つ）を足してから入れる', () => {
    expect(appendBlock('# A\n- x', '# B\n')).toEqual({ insert: '\n\n# B\n', blockLine: 3 })
  })

  it('最後が改行 1 つ：空行を 1 つ足す', () => {
    expect(appendBlock('# A\n', '# B\n')).toEqual({ insert: '\n# B\n', blockLine: 2 })
  })

  it('すでに空行で終わっている：何も足さずに入れる', () => {
    expect(appendBlock('# A\n\n', '# B\n')).toEqual({ insert: '# B\n', blockLine: 2 })
  })

  it('棚が空：block だけ', () => {
    expect(appendBlock('', '# B\n')).toEqual({ insert: '# B\n', blockLine: 0 })
  })
})
