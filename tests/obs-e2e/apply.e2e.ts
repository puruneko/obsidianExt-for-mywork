import { browser, expect } from '@wdio/globals'
import { parseDocument, setState, type TextChange } from 'mywork-md-parser'
import { openFile, readVaultFile } from './helpers/obsidian-helpers'

const clock = { today: '2026-11-11', now: '2026-11-11T10:00' }

/** md の文字から、その題のタスクを setState で完了にする TextChange[] を作る（パーサーの関数を、テストの側で動かす） */
function doneChanges(path: string, text: string, title: string): TextChange[] {
  const doc = parseDocument(text, path)
  const item = doc.items.find((i) => i.title === title)
  if (!item) throw new Error(`${path} に「${title}」のタスクがない`)
  return setState(doc, item.id, 'done', clock)
}

async function apply(path: string, changes: TextChange[]): Promise<boolean> {
  return browser.execute(
    async (p: string, c: TextChange[]) => {
      const plugin = (window as any).app.plugins.plugins['mywork']
      return (await plugin.applyToFile(p, c)) as boolean
    },
    path,
    changes,
  )
}

/** アクティブなエディタの文字 */
async function editorText(): Promise<string> {
  return browser.execute(() => {
    return (window as any).app.workspace.activeEditor.editor.getValue() as string
  })
}

describe('applyToFile', () => {
  it('開いていないファイル（_その他.md）に当てると、[ ] が [x] になる', async () => {
    const path = '_その他.md'
    const before = (await readVaultFile(path)) as string
    expect(before).toContain('- [ ] 健康診断の予約')
    expect(await apply(path, doneChanges(path, before, '健康診断の予約'))).toBe(true)
    const after = (await readVaultFile(path)) as string
    expect(after).toContain('- [x] 健康診断の予約')
  })

  it('開いているファイル（案件/社内システム.md）に当てると、エディタの文字が変わり、1 回の取り消しで戻る', async () => {
    const path = '案件/社内システム.md'
    await openFile(path)
    const before = await editorText()
    expect(before).toContain('- [ ] 帳票レイアウト確認')

    expect(await apply(path, doneChanges(path, before, '帳票レイアウト確認'))).toBe(true)
    const after = await editorText()
    expect(after).not.toBe(before)
    expect(after).toContain('- [x] 帳票レイアウト確認')

    // Ctrl+Z 1 回（エディタの取り消し）で元に戻る
    await browser.execute(() => {
      ;(window as any).app.workspace.activeEditor.editor.undo()
      return null
    })
    expect(await editorText()).toBe(before)
  })

  it('無いファイルには false を返す', async () => {
    expect(await apply('無い.md', [{ from: 0, to: 0, insert: 'x' }])).toBe(false)
  })
})
