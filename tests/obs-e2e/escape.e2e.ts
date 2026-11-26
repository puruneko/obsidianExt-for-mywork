import { browser, expect } from '@wdio/globals'
import { deleteVaultFile, openFile, writeVaultFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

// Esc で日時ヘルパー・プロパティパネルを取り消す（TASK-76。要望 2026-11-25「Esc で取り消しができない」）。
// フォーカスがヘルパーのどこにあっても、Esc 1 回で閉じ、md が変わらず、エディタにフォーカスが戻る。
// テスト用の md は、テストの中で作って消す。キーは WebDriver の keys で押す（本物のキーイベント）。
const FILE = 'Escの確かめ.md'
const TEXT = ['# Escの確かめ', '- [ ] 資料を作る', '  - @実施日時: 2026-11-26T11:00/11:30', '', '##', ''].join('\n')

/** 開いているヘルパー・パネル・候補の数 */
async function overlaysNow(): Promise<{ picker: number; panel: number; suggest: number }> {
  return browser.execute(() => {
    const w = window as unknown as MwWin
    return {
      picker: w.mwqa('[data-testid="mw-picker"]').length,
      panel: w.mwqa('[data-testid="mw-panel"]').length,
      suggest: w.mwqa('[data-testid="mw-suggest"]').length,
    }
  })
}

/** アクティブなエディタの文字全部 */
async function editorText(): Promise<string> {
  return browser.execute(() => (window as any).app.workspace.activeEditor.editor.getValue() as string)
}

/** エディタ（本文）にフォーカスがあるか */
async function editorFocused(): Promise<boolean> {
  return browser.execute(() => {
    const cm = (window as any).app.workspace.activeEditor.editor.cm
    return cm.hasFocus as boolean
  })
}

/** 値の行（@実施日時）の値の途中にカーソルを置き、コマンド（mywork:open-helper）で日時ヘルパーを開く */
async function openHelper(): Promise<void> {
  await browser.execute(() => {
    const app = (window as any).app
    const editor = app.workspace.activeEditor.editor
    const lines = editor.getValue().split('\n') as string[]
    const line = lines.findIndex((l) => l.includes('@実施日時'))
    editor.setCursor({ line, ch: lines[line].indexOf('2026-11-26') + 4 })
    editor.focus()
    app.commands.executeCommandById('mywork:open-helper')
    return null
  })
  await browser.waitUntil(async () => (await overlaysNow()).picker === 1, { timeout: 4000, interval: 100, timeoutMsg: 'ヘルパーが開かない' })
}

/** ヘルパーの中の要素（selector）にフォーカスを置き、本当にそこにあることを確かめる */
async function focusInPicker(selector: string): Promise<void> {
  const ok = await browser.execute((sel: string) => {
    const w = window as unknown as MwWin
    const el = w.mwq(sel) as HTMLElement | null
    if (!el) return false
    el.focus()
    return (el.getRootNode() as ShadowRoot).activeElement === el
  }, selector)
  expect(ok).toBe(true)
}

/** 開いているものがすべて閉じるまで待つ */
async function waitClosed(message: string): Promise<void> {
  await browser.waitUntil(
    async () => {
      const o = await overlaysNow()
      return o.picker === 0 && o.panel === 0
    },
    { timeout: 3000, interval: 100, timeoutMsg: message },
  )
}

const PLACES: Array<[string, string]> = [
  ['開始の日付の欄', '[data-testid="mw-picker-date"][data-row="start"]'],
  ['開始の時刻の欄', '[data-testid="mw-picker-time"][data-row="start"]'],
  ['終了の日付の欄', '[data-testid="mw-picker-date"][data-row="end"]'],
  ['終了の時刻の欄', '[data-testid="mw-picker-time"][data-row="end"]'],
  ['カレンダーの日のボタン', '[data-testid="mw-picker-day"]'],
  ['決定のボタン', '[data-testid="mw-picker-decide"]'],
]

describe('Esc の取り消し（日時ヘルパー・プロパティパネル）', () => {
  before(async () => {
    await installShadowQuery()
    await writeVaultFile(FILE, TEXT)
    await openFile(FILE)
  })

  after(async () => {
    await browser.keys(['Escape'])
    await deleteVaultFile(FILE)
  })

  for (const [name, selector] of PLACES) {
    it(`AC1・2：フォーカスが ${name} にあるとき Esc 1 回でヘルパーが閉じ、md が変わらず、エディタにフォーカスが戻る`, async () => {
      const before = await editorText()
      await openHelper()
      await focusInPicker(selector)
      await browser.keys(['Escape'])
      await waitClosed(`${name} にフォーカスがあるとき、Esc でヘルパーが閉じない`)
      expect(await editorText()).toBe(before)
      await browser.waitUntil(editorFocused, { timeout: 2000, interval: 100, timeoutMsg: 'エディタにフォーカスが戻らない' })
    })
  }

  it('AC1・2：フォーカスがどこにもない（body。ヘルパーの文字の所を押して欄から外れた状態）でも Esc 1 回でヘルパーが閉じる', async () => {
    const before = await editorText()
    await openHelper()
    await browser.execute(() => {
      const w = window as unknown as MwWin
      ;(w.mwq('[data-testid="mw-picker-date"][data-row="start"]') as HTMLElement).blur()
      ;(document.activeElement as HTMLElement | null)?.blur()
      return null
    })
    await browser.keys(['Escape'])
    await waitClosed('フォーカスが body にあるとき、Esc でヘルパーが閉じない')
    expect(await editorText()).toBe(before)
  })

  it('AC3：何も開いていないとき、サジェストの一覧は Esc で閉じ、モーダルは Obsidian の Esc で閉じる', async () => {
    // サジェスト：## の行で Ctrl+Space 相当のコマンドを実行する
    await browser.execute(() => {
      const app = (window as any).app
      const editor = app.workspace.activeEditor.editor
      const lines = editor.getValue().split('\n') as string[]
      const line = lines.findIndex((l) => l === '##')
      editor.setCursor({ line, ch: 2 })
      editor.focus()
      app.commands.executeCommandById('mywork:open-suggest')
      return null
    })
    await browser.waitUntil(async () => (await overlaysNow()).suggest > 0, { timeout: 3000, interval: 100, timeoutMsg: 'サジェストが開かない' })
    await browser.keys(['Escape'])
    await browser.waitUntil(async () => (await overlaysNow()).suggest === 0, { timeout: 3000, interval: 100, timeoutMsg: 'サジェストが Esc で閉じない' })

    // ヘルパーもサジェストも開いていないとき、Obsidian のモーダル（コマンドパレット）は Esc で閉じる
    await browser.execute(() => {
      ;(window as any).app.commands.executeCommandById('command-palette:open')
      return null
    })
    await browser.waitUntil(async () => browser.execute(() => document.querySelectorAll('.modal-container').length > 0), { timeout: 3000, interval: 100, timeoutMsg: 'コマンドパレットが開かない' })
    await browser.keys(['Escape'])
    await browser.waitUntil(async () => browser.execute(() => document.querySelectorAll('.modal-container').length === 0), {
      timeout: 3000,
      interval: 100,
      timeoutMsg: 'モーダルが Esc で閉じない（Esc を邪魔している）',
    })
  })

  it('AC4：プロパティパネルの欄にフォーカスがある状態で Esc 1 回で、パネルが閉じる', async () => {
    const before = await editorText()
    await browser.execute(() => {
      const app = (window as any).app
      const editor = app.workspace.activeEditor.editor
      const lines = editor.getValue().split('\n') as string[]
      editor.setCursor({ line: lines.findIndex((l) => l.includes('資料を作る')), ch: 3 })
      editor.focus()
      app.commands.executeCommandById('mywork:open-property-panel')
      return null
    })
    await browser.waitUntil(async () => (await overlaysNow()).panel === 1, { timeout: 4000, interval: 100, timeoutMsg: 'パネルが開かない' })
    // パネルの欄（入力）にフォーカスを置く
    const ok = await browser.execute(() => {
      const w = window as unknown as MwWin
      const el = w.mwq('[data-testid="mw-panel-field"] input, [data-testid="mw-panel-field"] textarea') as HTMLElement | null
      if (!el) return false
      el.focus()
      return (el.getRootNode() as ShadowRoot).activeElement === el
    })
    expect(ok).toBe(true)
    await browser.keys(['Escape'])
    await waitClosed('パネルの欄にフォーカスがあるとき、Esc でパネルが閉じない')
    expect(await editorText()).toBe(before)
  })
})
