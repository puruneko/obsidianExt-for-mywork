import { browser, expect } from '@wdio/globals'
import { deleteVaultFile, openFile, writeVaultFile } from './helpers/obsidian-helpers'

// エディタで選んだ文字のドラッグを覚える（TASK-77 AC5）。
// テスト用の md は、テストの中で作って消す。選ぶのは editor.setSelection、dragstart は .cm-content に DragEvent を送る。
const FILE = 'ドラッグの記憶.md'
const TEXT = ['# ドラッグの記憶', '- [ ] 見積もりを出す', '  - @期限: 2026-11-30', '- [ ] 資料を作る', ''].join('\n')

type Mem = { path: string; from: number; to: number; line: number; text: string } | null

/** アクティブなエディタの 3 行目（「資料を作る」の行）の「資料」を選ぶ */
async function selectWord(): Promise<void> {
  await browser.execute(() => {
    const editor = (window as any).app.workspace.activeEditor.editor
    const lines = editor.getValue().split('\n') as string[]
    const line = lines.findIndex((l) => l.includes('資料を作る'))
    editor.setSelection({ line, ch: lines[line].indexOf('資料') }, { line, ch: lines[line].indexOf('資料') + 2 })
    return null
  })
}

/** .cm-content に dragstart を送る */
async function sendDragStart(): Promise<void> {
  await browser.execute(() => {
    const el = (window as any).app.workspace.activeEditor.editor.cm.contentDOM as HTMLElement
    el.dispatchEvent(new DragEvent('dragstart', { bubbles: true }))
    return null
  })
}

async function memory(): Promise<Mem> {
  return browser.execute(() => {
    const m = (window as any).app.plugins.plugins['mywork'].dragMemory.get()
    return m ? { ...m } : null
  })
}

async function setSource(source: boolean): Promise<void> {
  await browser.execute(async (s: boolean) => {
    const leaf = (window as any).app.workspace.activeLeaf
    await leaf.setViewState({ type: 'markdown', state: { ...leaf.view.getState(), mode: 'source', source: s } })
    return null
  }, source)
  await browser.waitUntil(
    async () => browser.execute((s: boolean) => (window as any).app.workspace.activeLeaf.view.getState().source === s, source),
    { timeout: 3000, interval: 100, timeoutMsg: 'ソースモードの切り替えが終わらない' },
  )
}

describe('エディタの選んだ文字のドラッグの記憶', () => {
  before(async () => {
    await writeVaultFile(FILE, TEXT)
    await openFile(FILE)
  })

  after(async () => {
    await browser.execute(() => (window as any).app.plugins.plugins['mywork'].dragMemory.clear())
    await setSource(false)
    await deleteVaultFile(FILE)
  })

  for (const [name, source] of [['ライブプレビュー', false], ['ソースモード', true]] as const) {
    it(`AC5：${name}で、選んだ文字を dragstart すると記憶に入り、dragend で消える`, async () => {
      await setSource(source)
      await selectWord()
      await sendDragStart()
      const mem = await memory()
      expect(mem).not.toBeNull()
      expect(mem!.path).toBe(FILE)
      expect(mem!.text).toBe('資料')
      expect(mem!.line).toBe(3)
      expect(mem!.to - mem!.from).toBe(2)
      await browser.execute(() => {
        document.body.dispatchEvent(new DragEvent('dragend', { bubbles: true }))
        return null
      })
      expect(await memory()).toBeNull()
    })
  }

  it('AC5：選択が空のとき dragstart しても入らない', async () => {
    await setSource(false)
    await browser.execute(() => {
      const editor = (window as any).app.workspace.activeEditor.editor
      editor.setCursor({ line: 1, ch: 3 })
      return null
    })
    await sendDragStart()
    expect(await memory()).toBeNull()
  })

  it('AC5：読む画面（プレビュー）の要素の dragstart では入らない', async () => {
    await selectWord()
    await browser.execute(async () => {
      const leaf = (window as any).app.workspace.activeLeaf
      await leaf.setViewState({ type: 'markdown', state: { ...leaf.view.getState(), mode: 'preview', source: false } })
      return null
    })
    await browser.waitUntil(async () => browser.execute(() => !!document.querySelector('.workspace-leaf.mod-active .markdown-preview-view')), {
      timeout: 3000,
      interval: 100,
      timeoutMsg: '読む画面にならない',
    })
    await browser.execute(() => {
      const el = document.querySelector('.workspace-leaf.mod-active .markdown-preview-view') as HTMLElement
      el.dispatchEvent(new DragEvent('dragstart', { bubbles: true }))
      return null
    })
    expect(await memory()).toBeNull()
    await browser.execute(async () => {
      const leaf = (window as any).app.workspace.activeLeaf
      await leaf.setViewState({ type: 'markdown', state: { ...leaf.view.getState(), mode: 'source', source: false } })
      return null
    })
  })

  // 無効化での片付け（registerDomEvent と plugin.register）は lifecycle.e2e.ts が、登録が残らないことで確かめる
})
