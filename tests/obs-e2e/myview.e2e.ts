import { $, browser, expect } from '@wdio/globals'
import { openFile, readVaultFile, writeVaultFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

// マイビュー（ダッシュボード）は Shadow DOM の中に描く（TASK-33）。探すのは window.mwq・mwqa
before(async () => {
  await installShadowQuery()
})

const PROJECT = '案件/マイビュー試験.md'
const MEMO = 'マイビューのメモ.md'
const QUERY_MEMO = 'マイビューの囲み.md'

const PROJECT_TEXT = '# マイビュー試験案件\n## タスク\n- [>] マイビュー作業中\n- [ ] マイビュー待機\n'
const MEMO_TEXT = '# メモ\n\n'
const QUERY_TEXT = '# 囲み\n\n```task-query\n状態: 作業中\nほげ\n```\n\n終わり\n'

async function waitIndex(): Promise<void> {
  await browser.waitUntil(
    async () => browser.execute(() => (window as any).app.plugins.plugins['mywork'].index.index.paths().length >= 4),
    { timeout: 5000, interval: 100 },
  )
}

async function waitDoc(path: string, includes: string): Promise<void> {
  await browser.waitUntil(
    async () => browser.execute((p: string, t: string) => ((window as any).app.plugins.plugins['mywork'].index.index.doc(p)?.text ?? '').includes(t), path, includes),
    { timeout: 5000, interval: 100 },
  )
}

async function openMyView(): Promise<void> {
  await browser.execute(() => {
    void (window as any).app.plugins.plugins['mywork'].openDashboard('myview')
    return null
  })
  await browser.waitUntil(async () => browser.execute(() => !!(window as unknown as MwWin).mwq('.db-myview')), { timeout: 5000, interval: 100, timeoutMsg: 'マイビューのタブが出ない' })
}

async function viewNames(): Promise<string[]> {
  return browser.execute(() => ((window as unknown as MwWin).mwqa('[data-testid="db-view"]')).map((e) => (e as HTMLElement).dataset.name as string))
}

async function resultTitles(): Promise<string[]> {
  return browser.execute(() => ((window as unknown as MwWin).mwqa('.db-myview-results .db-task-title')).map((e) => (e.textContent ?? '').trim()))
}

async function click(selector: string): Promise<void> {
  await browser.execute((s: string) => {
    ;((window as unknown as MwWin).mwq(s) as HTMLElement).click()
    return null
  }, selector)
}

async function clipboardText(): Promise<string> {
  return browser.execute(() => (window as any).require('electron').clipboard.readText() as string)
}

async function noticeTexts(): Promise<string[]> {
  return browser.execute(() => ((window as unknown as MwWin).mwqa('.notice')).map((n) => n.textContent ?? ''))
}

describe('ダッシュボードのマイビュー', () => {
  before(async () => {
    await waitIndex()
    await writeVaultFile(PROJECT, PROJECT_TEXT)
    await writeVaultFile(MEMO, MEMO_TEXT)
    await writeVaultFile(QUERY_MEMO, QUERY_TEXT)
    await waitDoc(PROJECT, 'マイビュー作業中')
  })

  it('最初からある 4 つのビューが並び、押すと条件のチップが変わる', async () => {
    await openMyView()
    expect(await viewNames()).toEqual(['期限が近い', '相手待ち', 'わからない', '小タスク'])
    await click('[data-testid="db-view"][data-name="相手待ち"]')
    // 相手待ち は 状態：待ち と 種類：依頼 の 2 つのチップ
    await browser.waitUntil(async () => browser.execute(() => (window as unknown as MwWin).mwqa('[data-testid="db-cond"]').length === 2), { timeout: 3000, interval: 100 })
    const chips = await browser.execute(() => ((window as unknown as MwWin).mwqa('[data-testid="db-cond"] .db-cond-text')).map((e) => (e.textContent ?? '').trim()))
    expect(chips.some((c) => c.startsWith('状態：'))).toBe(true)
    expect(chips.some((c) => c.startsWith('種類：'))).toBe(true)
  })

  it('条件を足して保存すると、プラグインのデータの dashboard.views に残り、開き直しても出る', async () => {
    await click('[data-testid="db-view"][data-name="わからない"]')
    // わからない のチップを外し、状態：作業中 を足す
    await browser.waitUntil(async () => browser.execute(() => (window as unknown as MwWin).mwqa('[data-testid="db-cond"]').length === 1), { timeout: 3000, interval: 100 })
    await click('.db-cond-remove')
    await browser.waitUntil(async () => browser.execute(() => (window as unknown as MwWin).mwqa('[data-testid="db-cond"]').length === 0), { timeout: 3000, interval: 100 })
    await click('[data-testid="db-cond-add"]')
    await click('[data-testid="db-cond-key"][data-key="state"]')
    await click('[data-testid="db-cond-value"][data-value="doing"]')
    await browser.waitUntil(async () => (await resultTitles()).includes('マイビュー作業中'), { timeout: 3000, interval: 100, timeoutMsg: '結果に作業中のタスクが出ない' })
    expect(await resultTitles()).not.toContain('マイビュー待機')

    await click('[data-testid="db-save"]')
    const input = await $('>>>[data-testid="db-save-name"]')
    await input.setValue('作業中だけ')
    await browser.keys(['Enter'])
    await browser.waitUntil(async () => (await viewNames()).includes('作業中だけ'), { timeout: 3000, interval: 100, timeoutMsg: '保存したビューのボタンが出ない' })
    expect(await viewNames()).toEqual(['期限が近い', '相手待ち', 'わからない', '小タスク', '作業中だけ'])

    const saved = await browser.execute(() => (window as any).app.plugins.plugins['mywork'].settings.dashboard.views as { name: string; builtin: boolean; conditions: unknown }[])
    expect(saved.find((v) => v.name === '作業中だけ')).toEqual({ name: '作業中だけ', builtin: false, conditions: { states: ['doing'] } })
    expect(saved.filter((v) => v.builtin).map((v) => v.name)).toEqual(['期限が近い', '相手待ち', 'わからない', '小タスク'])
    // プラグインのデータのファイルにも書かれている
    await browser.waitUntil(
      async () => browser.execute(async () => ((await (window as any).app.vault.adapter.read('.obsidian/plugins/mywork/data.json')) as string).includes('作業中だけ')),
      { timeout: 4000, interval: 200, timeoutMsg: 'data.json に残らない' },
    )
    // 別のビューを選んでから、保存したビューを選び直すと、同じ結果が出る
    await click('[data-testid="db-view"][data-name="小タスク"]')
    await click('[data-testid="db-view"][data-name="作業中だけ"]')
    await browser.waitUntil(async () => (await resultTitles()).includes('マイビュー作業中'), { timeout: 3000, interval: 100 })
  })

  it('最初からあるビューの名前では保存できない。同じ名前は上書きするか聞く', async () => {
    await click('[data-testid="db-save"]')
    await (await $('>>>[data-testid="db-save-name"]')).setValue('相手待ち')
    await browser.keys(['Enter'])
    await browser.waitUntil(async () => (await noticeTexts()).some((t) => t.includes('最初からあるビューの名前です')), { timeout: 3000, interval: 100 })
    expect(await viewNames()).toEqual(['期限が近い', '相手待ち', 'わからない', '小タスク', '作業中だけ'])

    await click('[data-testid="db-save"]')
    await (await $('>>>[data-testid="db-save-name"]')).setValue('作業中だけ')
    await browser.keys(['Enter'])
    await browser.waitUntil(async () => browser.execute(() => !!(window as unknown as MwWin).mwq('[data-testid="mw-confirm-message"]')), { timeout: 3000, interval: 100, timeoutMsg: '上書きの確かめが出ない' })
    // Enter で開いた確かめが、そのまま「上書きする」にならない（まだ上書きされていない）
    await browser.pause(300)
    expect(await browser.execute(() => !!(window as unknown as MwWin).mwq('[data-testid="mw-confirm-message"]'))).toBe(true)
    expect(await browser.execute(() => (window as unknown as MwWin).mwq('[data-testid="mw-confirm-message"]')?.textContent)).toContain('同じ名前のビューがあります（上書きしますか）')
    await click('[data-testid="mw-confirm-ok"]')
    await browser.waitUntil(async () => browser.execute(() => !(window as unknown as MwWin).mwq('[data-testid="mw-confirm-message"]')), { timeout: 3000, interval: 100 })
    expect((await viewNames()).filter((n) => n === '作業中だけ')).toHaveLength(1)
  })

  it('ビューのボタンを並べ替えると、最初からあるビューも含めて並びが残る', async () => {
    // ボタンの Alt+← で 1 つずつ左へ（ドラッグと同じ onReorderViews。押すたびに描き直されるので、そのつど探す）
    for (let i = 0; i < 4; i++) {
      await browser.execute(() => {
        const b = (window as unknown as MwWin).mwq('[data-testid="db-view"][data-name="作業中だけ"]') as HTMLElement
        b.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', altKey: true, bubbles: true, cancelable: true }))
        return null
      })
      await browser.waitUntil(async () => (await viewNames()).indexOf('作業中だけ') === 3 - i, { timeout: 3000, interval: 100 })
    }
    expect(await viewNames()).toEqual(['作業中だけ', '期限が近い', '相手待ち', 'わからない', '小タスク'])
    const saved = await browser.execute(() => (window as any).app.plugins.plugins['mywork'].settings.dashboard.views.map((v: { name: string }) => v.name) as string[])
    expect(saved).toEqual(['作業中だけ', '期限が近い', '相手待ち', 'わからない', '小タスク'])
  })

  it('AC1・AC2: 「クエリをコピー」を押しても開いている md は変わらず、クリップボードに task-query の囲みが入る', async () => {
    await openFile(MEMO)
    await browser.waitUntil(
      async () => browser.execute((p: string) => (window as any).app.workspace.getLeavesOfType('markdown').some((l: any) => l.view.file?.path === p && !!l.view.editor?.getValue), MEMO),
      { timeout: 5000, interval: 100 },
    )
    await browser.execute(() => {
      ;(window as any).app.workspace.activeEditor.editor.setCursor({ line: 1, ch: 0 })
      return null
    })
    await openMyView()
    await click('[data-testid="db-view"][data-name="作業中だけ"]')
    await browser.waitUntil(async () => (await resultTitles()).includes('マイビュー作業中'), { timeout: 3000, interval: 100 })
    const before = await browser.execute(() => (window as any).app.workspace.getLeavesOfType('markdown')[0].view.editor.getValue() as string)
    await click('[data-testid="db-copy-query"]')
    await browser.waitUntil(async () => (await clipboardText()).startsWith('```task-query'), { timeout: 5000, interval: 100, timeoutMsg: `クリップボードが囲みにならない: ${await clipboardText()}` })
    expect(await clipboardText()).toBe('```task-query\n状態: 作業中\n```')
    // エディタの文字もファイルも、押す前のまま
    const after = await browser.execute(() => (window as any).app.workspace.getLeavesOfType('markdown')[0].view.editor.getValue() as string)
    expect(after).toBe(before)
    expect(await readVaultFile(MEMO)).toBe(MEMO_TEXT)
  })

  it('task-query の囲みが、閲覧の表示で結果の一覧になり、読めない行が灰色で出る。タスクの行を押すとそのファイルへ移る', async () => {
    await openFile(QUERY_MEMO)
    await browser.waitUntil(
      async () => browser.execute((p: string) => (window as any).app.workspace.getLeavesOfType('markdown').some((l: any) => l.view.file?.path === p && !!l.view.editor?.getValue), QUERY_MEMO),
      { timeout: 5000, interval: 100 },
    )
    // 閲覧の表示にする
    await browser.execute(async () => {
      const leaf = (window as any).app.workspace.getLeavesOfType('markdown').find((l: any) => l.view.file?.path === 'マイビューの囲み.md')
      const state = leaf.getViewState()
      await leaf.setViewState({ ...state, state: { ...state.state, mode: 'preview' } })
      return null
    })
    await browser.waitUntil(async () => browser.execute(() => !!(window as unknown as MwWin).mwq('.workspace-leaf.mod-active .mw-task-query')), { timeout: 8000, interval: 200, timeoutMsg: '一覧が出ない（閲覧の表示）' })
    const shown = await browser.execute(() => {
      const root = (window as unknown as MwWin).mwq('.workspace-leaf.mod-active .mw-task-query') as HTMLElement
      // （error という名前のキーは、WebDriver に失敗の返事と見られるので使わない）
      return {
        unreadable: root.querySelector('.mw-task-query-error')?.textContent,
        titles: Array.from(root.querySelectorAll('[data-type="task"]')).map((e) => (e.textContent ?? '').trim()),
        projects: Array.from(root.querySelectorAll('[data-type="project"]')).map((e) => (e.textContent ?? '').trim()),
        depths: Array.from(root.querySelectorAll('.mw-task-query-line')).map((e) => Number((e as HTMLElement).dataset.depth)),
      }
    })
    expect(shown.unreadable).toBe('読めない行：ほげ')
    expect(shown.titles.some((t) => t.startsWith('マイビュー作業中'))).toBe(true)
    expect(shown.titles.some((t) => t.startsWith('マイビュー待機'))).toBe(false)
    expect(shown.projects).toContain('マイビュー試験案件')
    // 案件の行が深さ 0、所属の行・タスクはそれより深い
    expect(Math.min(...shown.depths)).toBe(0)
    expect(Math.max(...shown.depths)).toBeGreaterThan(1)

    await browser.execute(() => {
      const link = ((window as unknown as MwWin).mwqa('.workspace-leaf.mod-active .mw-task-query [data-type="task"] a')).find((a) => (a.textContent ?? '').includes('マイビュー作業中')) as HTMLElement
      link.click()
      return null
    })
    await browser.waitUntil(async () => browser.execute(() => (window as any).app.workspace.getActiveFile()?.path === '案件/マイビュー試験.md'), { timeout: 5000, interval: 100, timeoutMsg: 'そのファイルへ移らない' })
  })

  it('ライブプレビューでも、カーソルが囲みの外にあれば一覧になる', async () => {
    await browser.execute(async () => {
      const leaf = (window as any).app.workspace.getLeavesOfType('markdown').find((l: any) => l.view.file?.path === 'マイビューの囲み.md')
      const state = leaf.getViewState()
      await leaf.setViewState({ ...state, state: { ...state.state, mode: 'source', source: false } })
      ;(window as any).app.workspace.setActiveLeaf(leaf, { focus: true })
      leaf.view.editor.setCursor({ line: 0, ch: 0 })
      return null
    })
    await browser.waitUntil(async () => browser.execute(() => !!(window as unknown as MwWin).mwq('.workspace-leaf.mod-active .markdown-source-view .mw-task-query')), { timeout: 8000, interval: 200, timeoutMsg: '一覧が出ない（ライブプレビュー）' })
    expect(await browser.execute(() => (window as unknown as MwWin).mwq('.workspace-leaf.mod-active .markdown-source-view .mw-task-query .mw-task-query-error')?.textContent)).toBe('読めない行：ほげ')
  })

  it('AC3: エディタが 1 つもなくても、同じようにクリップボードに入る（Obsidian の通知は出ない。知らせは部品がボタンの下に出す）', async () => {
    await browser.execute(() => {
      ;(window as any).app.workspace.detachLeavesOfType('markdown')
      ;(window as any).require('electron').clipboard.writeText('')
      return null
    })
    await openMyView()
    await click('[data-testid="db-view"][data-name="作業中だけ"]')
    await browser.waitUntil(async () => (await resultTitles()).includes('マイビュー作業中'), { timeout: 3000, interval: 100 })
    await click('[data-testid="db-copy-query"]')
    await browser.waitUntil(async () => (await clipboardText()).startsWith('```task-query'), { timeout: 3000, interval: 100, timeoutMsg: 'クリップボードに入らない' })
    expect(await browser.execute(() => (window as unknown as MwWin).mwq('[data-testid="db-toast"]')?.textContent ?? '')).toBe('コピーしました。md の入れたい場所に貼り付けてください')
    expect((await noticeTexts()).some((t) => t.includes('エディタがないのでコピーしました'))).toBe(false)
  })
})
