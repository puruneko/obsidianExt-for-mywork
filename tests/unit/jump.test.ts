import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { VaultIndex, applyChanges, boardRow, sortBoardRows, type Clock, type ProjectNode } from 'mywork-md-parser'
import { chipTexts, headingChoices, includeBlock, planIncludeInsert, searchProjects } from '../../src/features/jump'
import { mergeSettings } from '../../src/settings/settings'

const settings = mergeSettings(undefined).settings
const clock: Clock = { today: '2026-11-10', now: '2026-11-10T15:10' }
const vault = resolve(__dirname, '../obs-e2e/vault')
const SHELF = '案件/社内システム.md'

function rowsOf(files: Record<string, string>) {
  const index = new VaultIndex(settings.parser)
  for (const [p, t] of Object.entries(files)) index.setFile(p, t)
  const rows = index.projects().filter((p) => !p.closed).map((p) => boardRow(index, p, clock))
  return { index, rows: sortBoardRows(rows, 'standard') }
}
const fixture = rowsOf({ [SHELF]: readFileSync(resolve(vault, SHELF), 'utf8') })
const names = (rows: { project: ProjectNode }[]) => rows.map((r) => r.project.name)

describe('searchProjects', () => {
  it('「新基」（名前の一部）と「受注」（ゴールの文字）が、どちらも 新基幹システム導入 を返す', () => {
    expect(names(searchProjects(fixture.rows, '新基'))).toEqual(['新基幹システム導入'])
    expect(names(searchProjects(fixture.rows, '受注'))).toEqual(['新基幹システム導入'])
  })

  it('打った文字が空なら、全部の案件（閉じた案件を除く）をボードの並びで', () => {
    // 置き換え（TASK-155。parser M97）：前は ['新基幹システム導入', '勤怠システムの更新']。ファイル名の案件「社内システム」（H1 より前）が先頭に加わる
    expect(names(searchProjects(fixture.rows, ''))).toEqual(['社内システム', '新基幹システム導入', '勤怠システムの更新'])
    expect(names(searchProjects(fixture.rows, '   '))).toEqual(['社内システム', '新基幹システム導入', '勤怠システムの更新'])
  })

  it('名前に含むものを先に、ゴールだけに含むものを後に。どちらの組の中もボードの並び', () => {
    const { rows } = rowsOf({
      '案件/a.md': '# あ案件\n- @ゴール: いの字\n\n# いの案件\n- @ゴール: x\n\n# う案件\n- @ゴール: いも\n',
    })
    expect(names(rows)).toEqual(['あ案件', 'いの案件', 'う案件'])
    expect(names(searchProjects(rows, 'い'))).toEqual(['いの案件', 'あ案件', 'う案件'])
  })

  it('大文字・小文字、全角と半角を区別しない', () => {
    const { rows } = rowsOf({ '案件/b.md': '# Project１\n- @ゴール: Alpha\n' })
    expect(names(searchProjects(rows, 'PROJECT1'))).toEqual(['Project１'])
    expect(names(searchProjects(rows, 'ａｌｐｈａ'))).toEqual(['Project１'])
  })

  it('一致がなければ空', () => {
    expect(searchProjects(fixture.rows, 'ぜんぜん違う')).toEqual([])
  })
})

describe('chipTexts', () => {
  it('超過・今週まで・待ち を「ラベル 件数」にする。0 件は出さない', () => {
    expect(chipTexts([{ type: 'overdue', count: 2 }, { type: 'thisWeek', count: 0 }, { type: 'waiting', count: 1 }])).toEqual(['超過 2', '待ち 1'])
    expect(chipTexts([])).toEqual([])
  })

  it('fixture の新基幹システム導入には、気にすることのチップがある', () => {
    // 置き換え（TASK-155）：前は fixture.rows[0]（新基幹だった）→ 今は名前で引く（ファイル名の案件が先頭に加わった）
    expect(chipTexts(fixture.rows.find((r) => r.project.name === '新基幹システム導入')!.chips).length).toBeGreaterThan(0)
  })
})

describe('headingChoices：ファイル名の案件（TASK-156）', () => {
  it('AC2：案件そのもの＝ファイル全体と、中の見出し（案件名を挟まない）。H1 の案件は変わらない', () => {
    const idx = new VaultIndex(settings.parser)
    idx.setFile('案件/新基幹.md', '- [ ] a\n## 設計\n- [ ] b\n')
    idx.setFile('案件/別.md', '# 案件\n## 設計\n- [ ] c\n')
    const file = idx.projectsByName('新基幹')[0]
    expect(file.file).toBe(true)
    expect(headingChoices(idx.doc('案件/新基幹.md')!, file)).toEqual([
      { label: '新基幹', link: '[[新基幹]]' },
      { label: '設計', link: '[[新基幹#設計]]' },
    ])
    const h1 = idx.projectsByName('案件')[0]
    expect(headingChoices(idx.doc('案件/別.md')!, h1)).toEqual([
      { label: '案件', link: '[[別#案件]]' },
      { label: '設計', link: '[[別#案件#設計]]' },
    ])
  })
})

describe('headingChoices：差し込む見出しの一覧', () => {
  const doc = fixture.index.doc(SHELF)!
  const p = fixture.index.projectsByName('新基幹システム導入')[0]

  it('案件そのもの・タスク・メモ の順で、リンクは [[棚#案件名]]・[[棚#案件名#見出し]]', () => {
    expect(headingChoices(doc, p)).toEqual([
      { label: '新基幹システム導入', link: '[[社内システム#新基幹システム導入]]' },
      { label: 'タスク', link: '[[社内システム#新基幹システム導入#タスク]]' },
      { label: 'メモ', link: '[[社内システム#新基幹システム導入#メモ]]' },
    ])
  })

  it('ほかの案件の見出しは入らない。入れ子の見出しは上の見出しから順につなぐ', () => {
    const idx = new VaultIndex(settings.parser)
    idx.setFile('案件/x.md', '# 前の案件\n## 別\n# 案件X\n## 親\n### 子\n## 兄弟\n# 後ろ\n')
    const px = idx.projectsByName('案件X')[0]
    expect(headingChoices(idx.doc('案件/x.md')!, px).map((c) => c.link)).toEqual([
      '[[x#案件X]]',
      '[[x#案件X#親]]',
      '[[x#案件X#親#子]]',
      '[[x#案件X#兄弟]]',
    ])
  })
})

describe('includeBlock・planIncludeInsert', () => {
  const block = includeBlock('[[社内システム#新基幹システム導入#タスク]]')

  it('差し込みの囲みは ```include・リンク・閉じ', () => {
    expect(block).toBe('```include\n[[社内システム#新基幹システム導入#タスク]]\n```')
  })

  it('カーソルの行が空なら、その行に入れる（前後に空行は足さない）', () => {
    const text = '前の行\n\n次の行\n'
    expect(applyChanges(text, [planIncludeInsert(text, 1, block)])).toBe(`前の行\n${block}\n次の行\n`)
  })

  it('空白だけの行も空として、その行に入れる', () => {
    const text = 'a\n   \nb'
    expect(applyChanges(text, [planIncludeInsert(text, 1, block)])).toBe(`a\n${block}\nb`)
  })

  it('カーソルの行が空でなければ、次の行に入れる', () => {
    const text = '前の行\n中身がある行\n次の行\n'
    expect(applyChanges(text, [planIncludeInsert(text, 1, block)])).toBe(`前の行\n中身がある行\n${block}\n次の行\n`)
  })

  it('最後の行（改行なし）が空でなければ、その後ろの行に入れる', () => {
    expect(applyChanges('終わり', [planIncludeInsert('終わり', 0, block)])).toBe(`終わり\n${block}`)
  })

  it('空のファイルでは、先頭に入れる', () => {
    expect(applyChanges('', [planIncludeInsert('', 0, block)])).toBe(block)
  })
})
