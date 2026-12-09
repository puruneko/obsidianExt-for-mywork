import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { VaultIndex, applyChanges, type ProjectNode } from 'mywork-md-parser'
import { archivePathOf, includeBlockOf, ownFilePathOf, planArchive, planMove, planSplitOut, shelfNoticeText } from '../../src/features/shelf'
import { mergeSettings } from '../../src/settings/settings'

const settings = mergeSettings(undefined).settings.parser
const vault = resolve(__dirname, '../obs-e2e/vault')
const SHELF = '案件/社内システム.md'
const shelfText = readFileSync(resolve(vault, SHELF), 'utf8')

/** 古い案件の範囲の文字（fixture の最後の案件） */
const OLD_SECTION = '# 古い案件 ##終了\n- @優先度: 2\n## タスク\n- [x] 終わった作業\n'

const LINKS_MD = [
  '- 名前だけ [[社内システム#古い案件]]',
  '- パス [[案件/社内システム#古い案件|別名]]',
  '- .md つき [[案件/社内システム.md#古い案件]]',
  '- ほかの案件 [[社内システム#新基幹システム導入]]',
  '- 見出しなし [[社内システム]]',
  '```include',
  '[[社内システム#古い案件#タスク]]',
  '```',
  '',
].join('\n')

function indexWith(files: Record<string, string>): VaultIndex {
  const index = new VaultIndex(settings)
  for (const [p, t] of Object.entries(files)) index.setFile(p, t)
  return index
}
const project = (index: VaultIndex, name: string): ProjectNode => {
  const p = index.projectsByName(name)[0]
  if (!p) throw new Error(`案件がない: ${name}`)
  return p
}

describe('planArchive：閉じた案件をしまう', () => {
  const index = indexWith({ [SHELF]: shelfText, 'リンク元.md': LINKS_MD })
  const plan = planArchive(index, project(index, '古い案件'))

  it('AC6: しまう先は <同じフォルダ>完了/<ファイルの名前>', () => {
    expect(archivePathOf(SHELF)).toBe('案件/完了/社内システム.md')
    expect(archivePathOf('総務/行事.md')).toBe('総務/完了/行事.md')
    expect(archivePathOf('行事.md')).toBe('完了/行事.md')
    expect(plan.appendTo.path).toBe('案件/完了/社内システム.md')
  })

  it('足す文字は、案件の範囲（見出しから最後の改行まで）', () => {
    expect(plan.appendTo.text).toBe(OLD_SECTION)
  })

  it('元の棚からは、案件の範囲だけを消す（ほかの案件はそのまま）', () => {
    expect(plan.removeFrom.path).toBe(SHELF)
    const after = applyChanges(shelfText, plan.removeFrom.changes)
    expect(after).toBe(shelfText.replace(OLD_SECTION, ''))
    expect(after).not.toContain('古い案件')
    expect(after).toContain('# 勤怠システムの更新')
  })

  it('ほかのファイルのリンクは、古い案件へのものだけを [[案件/完了/社内システム#古い案件]] にする（別名・見出しの続きは残す）', () => {
    expect(plan.links.map((l) => l.path)).toEqual(['リンク元.md'])
    const after = applyChanges(LINKS_MD, plan.links[0].changes)
    expect(after).toBe(
      [
        '- 名前だけ [[案件/完了/社内システム#古い案件]]',
        '- パス [[案件/完了/社内システム#古い案件|別名]]',
        '- .md つき [[案件/完了/社内システム.md#古い案件]]',
        '- ほかの案件 [[社内システム#新基幹システム導入]]',
        '- 見出しなし [[社内システム]]',
        '```include',
        '[[案件/完了/社内システム#古い案件#タスク]]',
        '```',
        '',
      ].join('\n'),
    )
  })

  it('リンクがなければ、links は空', () => {
    const idx = indexWith({ [SHELF]: shelfText })
    expect(planArchive(idx, project(idx, '古い案件')).links).toEqual([])
  })

  it('別のフォルダの同じ名前のファイルを指す [[社内システム#古い案件]] は書き直さない', () => {
    const idx = indexWith({
      [SHELF]: shelfText,
      '別/社内システム.md': '# 古い案件\n',
      '別/メモ.md': '- [[社内システム#古い案件]]\n',
    })
    const p = idx.projectsByName('古い案件').find((x) => x.path === SHELF) as ProjectNode
    expect(planArchive(idx, p).links).toEqual([])
  })
})

describe('ファイル名の案件は、移す・分けることができない（TASK-156。仮定-X4）', () => {
  const index = indexWith({ '案件/新基幹.md': '- [ ] a\n## 設計\n- [ ] b\n', '案件/別.md': '# 案件\n- [ ] c\n' })
  const fileProject = index.projectsByName('新基幹')[0]

  it('AC1：planMove・planSplitOut が「ファイル名の案件は、移す・分けることができません」と throw する', () => {
    expect(fileProject.file).toBe(true)
    expect(() => planMove(index, [fileProject], '案件/別の棚.md')).toThrow('ファイル名の案件')
    expect(() => planSplitOut(index, fileProject)).toThrow('ファイル名の案件は、移す・分けることができません')
  })

  it('AC1：H1 の案件は今までどおり移せる・分けられる', () => {
    const h1 = index.projectsByName('案件')[0]
    expect(() => planMove(index, [h1], '案件/完了/別.md')).not.toThrow()
    expect(() => planSplitOut(index, h1)).not.toThrow()
  })
})

describe('planMove：元の棚の中のリンク・複数の案件', () => {
  const text = ['# A ##終了', '- 自分へ [[棚#A]]', '', '# B', '- Aへ [[棚#A]]', '', '# C', '- 何もない', ''].join('\n')
  const index = indexWith({ '案件/棚.md': text })

  it('移す案件の中のリンクは、移す文字の中で書き直し、元の棚の残る場所のリンクは変更に入れる', () => {
    const plan = planMove(index, [project(index, 'A')], '案件/完了/棚.md')
    expect(plan.moved).toBe('# A ##終了\n- 自分へ [[案件/完了/棚#A]]\n\n')
    const after = applyChanges(text, plan.removeFrom.changes)
    expect(after).toBe(['# B', '- Aへ [[案件/完了/棚#A]]', '', '# C', '- 何もない', ''].join('\n'))
    expect(plan.links).toEqual([])
  })

  it('2 つを移すと、範囲を 2 つ消し、移す文字は空行 1 つで区切ってつなぐ', () => {
    const plan = planMove(index, [project(index, 'C'), project(index, 'A')], '案件/新しい.md')
    expect(plan.removeFrom.changes.filter((c) => c.insert === '').length).toBe(2)
    expect(plan.moved).toBe('# A ##終了\n- 自分へ [[案件/新しい#A]]\n\n# C\n- 何もない\n')
    expect(applyChanges(text, plan.removeFrom.changes)).toBe('# B\n- Aへ [[案件/新しい#A]]\n\n')
  })

  it('AC2: 違うファイルの案件を混ぜると「同じファイルの案件だけを移せます」のエラー', () => {
    const idx = indexWith({ '案件/棚.md': '# A\n', '案件/他.md': '# B\n' })
    expect(() => planMove(idx, [project(idx, 'A'), project(idx, 'B')], '案件/x.md')).toThrow('同じファイルの案件だけを移せます')
  })
})

describe('planSplitOut：自分のファイルにする', () => {
  const index = indexWith({ [SHELF]: shelfText })
  const plan = planSplitOut(index, project(index, '勤怠システムの更新'))

  it('移す先は 案件/<案件名>.md、中身は案件の範囲', () => {
    expect(ownFilePathOf(project(index, '勤怠システムの更新'))).toBe('案件/勤怠システムの更新.md')
    expect(plan.newFile.path).toBe('案件/勤怠システムの更新.md')
    expect(plan.newFile.text).toBe('# 勤怠システムの更新\n- @ゴール: 4 月から新しい打刻端末で運用している\n## タスク\n- [ ] 端末の見積を取る\n  - @期限: 2026-11-12\n\n')
  })

  it('元の場所には、差し込みの囲み（```include と [[案件名#案件名]]）を 1 つ残す', () => {
    expect(includeBlockOf('勤怠システムの更新')).toBe('```include\n[[勤怠システムの更新#勤怠システムの更新]]\n```\n')
    const after = applyChanges(shelfText, plan.removeFrom.changes)
    expect(after).toContain('  - @期限: 2026-11-20' ) // ほかの案件は残る
    expect(after).toContain('```include\n[[勤怠システムの更新#勤怠システムの更新]]\n```\n\n# 古い案件 ##終了')
    expect(after).not.toContain('端末の見積を取る')
  })

  it('範囲の後ろに空行がなければ、囲みの後ろにも足さない（最後の案件）', () => {
    const last = planSplitOut(index, project(index, '古い案件'))
    expect(applyChanges(shelfText, last.removeFrom.changes).endsWith('```include\n[[古い案件#古い案件]]\n```\n')).toBe(true)
  })
})

describe('shelfNoticeText：棚の目安の知らせ', () => {
  const open = (n: number, closed = 0) => [...Array(n).fill({ closed: false }), ...Array(closed).fill({ closed: true })]

  it('10 件では出さず、11 件で「開いている案件 11 件 ・ 分ける」', () => {
    expect(shelfNoticeText(open(10), 10)).toBeNull()
    expect(shelfNoticeText(open(11), 10)).toBe('開いている案件 11 件 ・ 分ける')
  })

  it('閉じた案件は数えない', () => {
    expect(shelfNoticeText(open(10, 5), 10)).toBeNull()
    expect(shelfNoticeText(open(12, 3), 10)).toBe('開いている案件 12 件 ・ 分ける')
  })
})
