import { browser, expect } from '@wdio/globals'
import { openFile } from './helpers/obsidian-helpers'

/** アクティブな画面の .cm-line のうち、文字に text を含む行の innerHTML のなかの、条件に合う要素の数や文字を調べる */
async function lineInfo(text: string): Promise<{
  found: boolean
  stateBoxes: { state: string | null }[]
  kinds: (string | null)[]
  chips: { chip: string | null; text: string }[]
  obsidianCheckboxes: number
}> {
  return browser.execute((t: string) => {
    const root = document.querySelector('.workspace-leaf.mod-active') as HTMLElement
    const line = Array.from(root.querySelectorAll('.cm-line')).find((l) => (l.textContent ?? '').includes(t))
    if (!line) return { found: false, stateBoxes: [], kinds: [], chips: [], obsidianCheckboxes: 0 }
    return {
      found: true,
      stateBoxes: Array.from(line.querySelectorAll('[data-testid="mw-state"]')).map((e) => ({ state: e.getAttribute('data-state') })),
      kinds: Array.from(line.querySelectorAll('[data-testid="mw-kind"]')).map((e) => e.getAttribute('data-kind')),
      chips: Array.from(line.querySelectorAll('[data-testid="mw-chip"]')).map((e) => ({
        chip: e.getAttribute('data-chip'),
        text: (e.textContent ?? '').trim(),
      })),
      obsidianCheckboxes: line.querySelectorAll('input.task-list-item-checkbox').length,
    }
  }, text)
}

describe('エディタの部品の組み込み（ライブプレビュー）', () => {
  before(async () => {
    // markdownEditor の M12 以降、メタ情報は既定 ON で行のまま出て、チップは出ない。チップの確かめは、メタ情報を OFF にして行う
    await browser.execute(() => (window as any).app.plugins.plugins['mywork'].memory.set('lens.showMeta', false))
    await openFile('案件/社内システム.md')
    // 部品の飾りが出るまで待つ
    await browser.waitUntil(async () => (await lineInfo('帳票レイアウト確認')).chips.length > 0, { timeout: 5000, interval: 200 })
  })

  it('② [!] Bさんに見積を依頼 ##依頼 の行に、種類のラベル（data-kind=request）が出る', async () => {
    const info = await lineInfo('Bさんに見積を依頼')
    expect(info.found).toBe(true)
    expect(info.kinds).toContain('request')
  })

  it('③ [ ] 帳票レイアウト確認 の行末に、期限のチップ（「期限 11/6」で始まる）が出る', async () => {
    const info = await lineInfo('帳票レイアウト確認')
    const due = info.chips.find((c) => c.chip === 'due')
    expect(due).toBeDefined()
    expect(due!.text.startsWith('期限 11/6')).toBe(true)
  })

  it('① [>] 画面一覧の作成 の行に、状態の箱（data-state=doing）が出る', async () => {
    const info = await lineInfo('画面一覧の作成')
    expect(info.stateBoxes).toEqual([{ state: 'doing' }])
  })

  it('Obsidian の既定のチェックボックスが、タスクの行に重なって出ていない（状態の箱だけが見える）', async () => {
    const info = await lineInfo('画面一覧の作成')
    expect(info.stateBoxes.length).toBe(1)
    const visible = await browser.execute(() => {
      const root = document.querySelector('.workspace-leaf.mod-active') as HTMLElement
      return Array.from(root.querySelectorAll('.mw-task input.task-list-item-checkbox')).filter(
        (e) => (e as HTMLElement).getBoundingClientRect().width > 0,
      ).length
    })
    expect(visible).toBe(0)
  })

  it('ダークのテーマでは、状態の箱の枠の色が designTokens のダークの --mw-line-ui（#6B7380）になる', async () => {
    await browser.execute(() => {
      // 'obsidian' がダーク、'moonstone' がライトの基本のテーマ
      ;(window as any).app.changeTheme('obsidian')
      return null
    })
    await browser.waitUntil(async () => browser.execute(() => document.body.classList.contains('theme-dark')), { timeout: 3000 })
    const color = await browser.execute(() => {
      const box = document.querySelector('.workspace-leaf.mod-active [data-testid="mw-state"]') as HTMLElement
      return getComputedStyle(box).borderTopColor
    })
    expect(color).toBe('rgb(107, 115, 128)')
  })
})

describe('2 つのファイルを横に並べたとき', () => {
  it('それぞれのエディタの host.getPath(state) が、それぞれのファイルのパスを返す', async () => {
    await browser.execute(async () => {
      const app = (window as any).app
      const a = app.vault.getAbstractFileByPath('案件/社内システム.md')
      const b = app.vault.getAbstractFileByPath('_その他.md')
      await app.workspace.getLeaf(false).openFile(a)
      await app.workspace.getLeaf('split', 'vertical').openFile(b)
      return null
    })
    await browser.waitUntil(async () => (await paths()).length === 2, { timeout: 5000, interval: 200 })
    expect((await paths()).sort()).toEqual(['_その他.md', '案件/社内システム.md'])
  })
})

/** window.__mywork.paths()：開いているエディタごとの host.getPath(state) */
async function paths(): Promise<string[]> {
  return browser.execute(() => (window as any).__mywork.paths() as string[])
}
