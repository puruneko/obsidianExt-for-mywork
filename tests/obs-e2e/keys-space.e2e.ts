import { browser, expect } from '@wdio/globals'
import { deleteVaultFile, openFile, writeVaultFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

// Ctrl+Space（候補）・Ctrl+Shift+Space（補助）・Alt+Q（ライブプレビュー⇄ソースモード）。TASK-66 → TASK-73（要望 2026-11-25）で割り当てを変えた。
// Alt+K・Ctrl+Alt+Space は外した（何も起きない）。
// テスト用の md は、テストの中で作って消す。キーは既定のキー（WebDriver の keys）で押す。
const FILE = 'キーの確かめ.md'
const TEXT = ['# キーの確かめ', '- [ ] 資料を作る', '  - @期限: 2026-11-17', '', ''].join('\n')

/** アクティブなエディタのカーソルを、文字 text を含む行の末尾（end）か、期限の値の途中（value）へ置き、フォーカスする。text が空なら最後の空の行 */
async function cursorIn(text: string, where: 'end' | 'value'): Promise<void> {
  await browser.execute(
    (t: string, w: 'end' | 'value') => {
      const editor = (window as any).app.workspace.activeEditor.editor
      const lines = editor.getValue().split('\n') as string[]
      const line = t === '' ? lines.length - 1 : lines.findIndex((l) => l.includes(t))
      const ch = w === 'end' ? lines[line].length : lines[line].indexOf('2026-11-17') + 4
      editor.setCursor({ line, ch })
      editor.focus()
      return null
    },
    text,
    where,
  )
}

/** 開いている補助（日付ピッカー）と候補（##の候補の一覧）の数 */
async function helpersNow(): Promise<{ picker: number; suggest: number }> {
  return browser.execute(() => {
    const w = window as unknown as MwWin
    return {
      picker: w.mwqa('[data-testid="mw-picker"]').length,
      suggest: w.mwqa('[data-testid="mw-suggest"]').length,
    }
  })
}

/** 開いている候補の一覧の文字（候補がなければ空） */
async function suggestText(): Promise<string> {
  return browser.execute(() => {
    const w = window as unknown as MwWin
    return w.mwqa('[data-testid="mw-suggest"]').map((e) => e.textContent ?? '').join('\n')
  })
}

/** アクティブな md の葉の、状態（mode は 'source' が編集の画面・'preview' が読む画面。source が true はソースモード） */
async function viewState(): Promise<{ mode: string; source: boolean }> {
  return browser.execute(() => {
    const s = (window as any).app.workspace.activeLeaf.view.getState()
    return { mode: s.mode as string, source: s.source === true }
  })
}

/** 開いているものを閉じる（Escape）。閉じたことを待つ */
async function closeHelpers(): Promise<void> {
  if ((await helpersNow()).picker > 0 || (await helpersNow()).suggest > 0) {
    await browser.keys(['Escape'])
    await browser.waitUntil(
      async () => {
        const h = await helpersNow()
        return h.picker === 0 && h.suggest === 0
      },
      { timeout: 3000, interval: 100, timeoutMsg: '補助・候補が閉じない' },
    )
  }
}

const CTRL_SPACE = ['Control', ' ']
const CTRL_SHIFT_SPACE = ['Control', 'Shift', ' ']
const ALT_Q_SOURCE = ['Alt', 'q'] // ソースモードの切り替え（2026-12-09 に Alt+Q から）
const CTRL_Q_OLD = ['Control', 'q'] // 旧キー（なくした）

describe('キー（Ctrl+Space・Ctrl+Shift+Space・Alt+Q）', () => {
  before(async () => {
    await installShadowQuery()
    await writeVaultFile(FILE, TEXT)
    await openFile(FILE)
    // 出発点はライブプレビュー（ソースモードではない）
    expect((await viewState()).source).toBe(false)
  })

  after(async () => {
    await closeHelpers()
    await deleteVaultFile(FILE)
  })

  it('場面 1：ライブプレビューで、期限の値の中にカーソルを置いて Ctrl+Shift+Space → 日付ピッカーが出る', async () => {
    await cursorIn('@期限:', 'value')
    await browser.keys(CTRL_SHIFT_SPACE)
    await browser.waitUntil(async () => (await helpersNow()).picker > 0, { timeout: 3000, interval: 100, timeoutMsg: 'Ctrl+Shift+Space で日付ピッカーが出ない（ライブプレビュー）' })
    await closeHelpers()
  })

  it('場面 1b：タスクの行の Ctrl+Shift+Space で、プロパティパネルが開く', async () => {
    await cursorIn('資料を作る', 'end')
    await browser.keys(CTRL_SHIFT_SPACE)
    await browser.waitUntil(
      async () => (await browser.execute(() => (window as unknown as MwWin).mwqa('[data-testid="mw-panel"]').length)) > 0,
      { timeout: 3000, interval: 100, timeoutMsg: 'Ctrl+Shift+Space でプロパティパネルが出ない' },
    )
    await browser.keys(['Escape'])
  })

  it('場面 2：ライブプレビューで、タスクの題の終わりにカーソルを置いて Ctrl+Space → ## の候補が出る', async () => {
    await cursorIn('資料を作る', 'end')
    await browser.keys(CTRL_SPACE)
    await browser.waitUntil(async () => (await helpersNow()).suggest > 0, { timeout: 3000, interval: 100, timeoutMsg: 'Ctrl+Space で候補が出ない（ライブプレビュー）' })
    await closeHelpers()
  })

  it('場面 2b：空の行で Ctrl+Space → 書き方の分類（わからない：）の候補が出る（M20。旧 Alt+K の代わり）', async () => {
    await cursorIn('', 'end')
    await browser.keys(CTRL_SPACE)
    await browser.waitUntil(async () => (await helpersNow()).suggest > 0, { timeout: 3000, interval: 100, timeoutMsg: '空の行で Ctrl+Space を押しても候補が出ない' })
    expect(await suggestText()).toContain('わからない')
    await closeHelpers()
  })

  it('場面 3：Alt+Q で、ライブプレビュー → ソースモード（source が true）→ ライブプレビュー（source が false）', async () => {
    await cursorIn('資料を作る', 'end')
    await browser.keys(ALT_Q_SOURCE)
    await browser.waitUntil(async () => (await viewState()).source === true, { timeout: 3000, interval: 100, timeoutMsg: 'Alt+Q でソースモードにならない' })
    expect((await viewState()).mode).toBe('source')
    await browser.keys(ALT_Q_SOURCE)
    await browser.waitUntil(async () => (await viewState()).source === false, { timeout: 3000, interval: 100, timeoutMsg: 'Alt+Q でライブプレビューに戻らない' })
  })

  it('場面 1・2（ソースモード）：ソースモードでも、Ctrl+Shift+Space で日付ピッカー、Ctrl+Space で候補が出る', async () => {
    await browser.keys(ALT_Q_SOURCE)
    await browser.waitUntil(async () => (await viewState()).source === true, { timeout: 3000, interval: 100 })

    await cursorIn('@期限:', 'value')
    await browser.keys(CTRL_SHIFT_SPACE)
    await browser.waitUntil(async () => (await helpersNow()).picker > 0, { timeout: 3000, interval: 100, timeoutMsg: 'Ctrl+Shift+Space で日付ピッカーが出ない（ソースモード）' })
    await closeHelpers()

    await cursorIn('資料を作る', 'end')
    await browser.keys(CTRL_SPACE)
    await browser.waitUntil(async () => (await helpersNow()).suggest > 0, { timeout: 3000, interval: 100, timeoutMsg: 'Ctrl+Space で候補が出ない（ソースモード）' })
    await closeHelpers()

    await browser.keys(ALT_Q_SOURCE)
    await browser.waitUntil(async () => (await viewState()).source === false, { timeout: 3000, interval: 100 })
  })

  it('場面 4：読む画面（閲覧）で Alt+Q を押しても、モードは変わらない（質問-001 の A）', async () => {
    await browser.execute(async () => {
      const leaf = (window as any).app.workspace.activeLeaf
      await leaf.setViewState({ type: 'markdown', state: { ...leaf.view.getState(), mode: 'preview', source: false } })
      return null
    })
    await browser.waitUntil(async () => (await viewState()).mode === 'preview', { timeout: 3000, interval: 100, timeoutMsg: '読む画面に切り替わらない' })
    const before = await viewState()
    await browser.keys(ALT_Q_SOURCE)
    await browser.pause(600)
    expect(await viewState()).toEqual(before)

    // 元の編集の画面（ライブプレビュー）に戻す
    await browser.execute(async () => {
      const leaf = (window as any).app.workspace.activeLeaf
      await leaf.setViewState({ type: 'markdown', state: { ...leaf.view.getState(), mode: 'source', source: false } })
      return null
    })
    await browser.waitUntil(async () => (await viewState()).mode === 'source', { timeout: 3000, interval: 100 })
  })

  it('場面 5：Alt+K・Ctrl+Alt+Space では何も起きない（外した）', async () => {
    await cursorIn('資料を作る', 'end')
    await browser.keys(['Alt', 'k'])
    await browser.keys(['Control', 'Alt', ' '])
    await browser.pause(600)
    expect(await helpersNow()).toEqual({ picker: 0, suggest: 0 })
    expect((await viewState()).source).toBe(false)
  })

  it('場面 5b（TASK-153）：旧キー Ctrl+Q を押しても、モードは変わらない（Alt+Q に変えて旧キーをなくした）', async () => {
    await cursorIn('資料を作る', 'end')
    const before = await viewState()
    await browser.keys(CTRL_Q_OLD)
    await browser.pause(600)
    expect(await viewState()).toEqual(before)
  })

  it('場面 6：コマンドの一覧に mywork の 3 つのコマンドがあり、keyword-suggest はない', async () => {
    const ids = await browser.execute(() => Object.keys((window as any).app.commands.commands) as string[])
    for (const id of ['mywork:open-helper', 'mywork:open-suggest', 'mywork:toggle-source-mode']) {
      expect(ids).toContain(id)
    }
    expect(ids).not.toContain('mywork:keyword-suggest')
  })
})
