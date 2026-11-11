import { describe, it, expect } from 'vitest'
import { VaultIndex, applyChanges } from 'mywork-md-parser'
import { planIncludeRename } from '../../src/features/include-rename'
import { mergeSettings } from '../../src/settings/settings'

const settings = mergeSettings(undefined).settings

const MEMO = [
  '# 11/12 会議 ##会議',
  '```include',
  '[[社内システム#新基幹システム導入#タスク]]',
  '```',
  '',
  '```include',
  '[[案件/社内システム.md#新基幹システム導入|別名]]',
  '```',
  '',
  '```include',
  '[[案件/社内システム]]',
  '```',
  '',
  'ふつうの行のリンク [[社内システム#新基幹システム導入]]',
  '',
  '```memo',
  '[[社内システム]]',
  '```',
  '',
].join('\n')

function indexWith(files: Record<string, string>): VaultIndex {
  const index = new VaultIndex(settings.parser)
  for (const [p, t] of Object.entries(files)) index.setFile(p, t)
  return index
}

describe('planIncludeRename', () => {
  const index = indexWith({ '案件/社内システム.md': '# 新基幹システム導入\n', '会議/メモ.md': MEMO, '会議/関係なし.md': '```include\n[[別の棚#x]]\n```\n' })
  const plan = planIncludeRename(index, '案件/社内システム.md', '案件/基幹システム.md')

  it('include の囲みの中の [[社内システム…]] を [[基幹システム…]] にする（ファイルごと。変えるものがあるファイルだけ）', () => {
    expect(plan.map((p) => p.path)).toEqual(['会議/メモ.md'])
  })

  it('名前だけ・パス・.md つきのどれも、同じ書き方の形で新しい名前にする。別名と見出しは残す', () => {
    const after = applyChanges(MEMO, plan[0].changes)
    expect(after).toContain('[[基幹システム#新基幹システム導入#タスク]]')
    expect(after).toContain('[[案件/基幹システム.md#新基幹システム導入|別名]]')
    expect(after).toContain('```include\n[[案件/基幹システム]]\n```')
  })

  it('include の外のリンク・ほかの囲み（memo）の中は変えない', () => {
    const after = applyChanges(MEMO, plan[0].changes)
    expect(after).toContain('ふつうの行のリンク [[社内システム#新基幹システム導入]]')
    expect(after).toContain('```memo\n[[社内システム]]\n```')
  })

  it('名前の変更が .md でない・同じ名前なら、何も返さない', () => {
    expect(planIncludeRename(index, '案件/社内システム.md', '案件/画像.png')).toEqual([])
    expect(planIncludeRename(index, '案件/社内システム.md', '案件/社内システム.md')).toEqual([])
  })

  it('別のフォルダの同じ名前のファイルを指す名前だけのリンクは直さない', () => {
    const idx = indexWith({
      '案件/社内システム.md': '# A\n',
      '別/社内システム.md': '# B\n',
      '別/メモ.md': '```include\n[[社内システム#B]]\n```\n',
    })
    expect(planIncludeRename(idx, '案件/社内システム.md', '案件/基幹システム.md')).toEqual([])
  })

  it('名前が変わったファイル自身の中の囲みは、新しいパスで返す', () => {
    const idx = indexWith({
      '案件/社内システム.md': '```include\n[[案件/社内システム#自分]]\n```\n',
    })
    const p = planIncludeRename(idx, '案件/社内システム.md', '案件/基幹システム.md')
    expect(p.map((x) => x.path)).toEqual(['案件/基幹システム.md'])
  })

  it('フォルダを移す名前の変更：パスの形は新しいパス、名前だけの形は新しいファイルの名前になる', () => {
    const idx = indexWith({
      '案件/社内システム.md': '# A\n',
      '会議/メモ.md': '```include\n[[案件/社内システム#A]]\n```\n\n```include\n[[社内システム#A]]\n```\n',
    })
    const p = planIncludeRename(idx, '案件/社内システム.md', '案件/完了/社内システム.md')
    const after = applyChanges(idx.doc('会議/メモ.md')!.text, p[0].changes)
    expect(after).toBe('```include\n[[案件/完了/社内システム#A]]\n```\n\n```include\n[[社内システム#A]]\n```\n')
  })
})
