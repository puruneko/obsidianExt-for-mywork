import { browser, expect } from '@wdio/globals'
import { deleteVaultFile, openFile, readVaultFile, writeVaultFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

// カレンダーは Shadow DOM の中に描く（TASK-32）。探すのは window.mwq・mwqa
before(async () => {
  await installShadowQuery()
})

const OTHER = '_その他.md'
const MEMO_FILE = 'メモ帳の試験.md'
const SLOT_FILE = '小タスク枠の試験.md'

async function runCommand(id: string): Promise<void> {
  await browser.execute((c: string) => {
    ;(window as any).app.commands.executeCommandById(c)
    return null
  }, id)
}

async function today(): Promise<string> {
  return browser.execute(() => (window as any).app.plugins.plugins['mywork'].host.getClock().today as string)
}

async function activePath(): Promise<string | null> {
  return browser.execute(() => (window as any).app.workspace.getActiveFile()?.path ?? null)
}

async function waitInput(): Promise<void> {
  await browser.waitUntil(async () => browser.execute(() => !!(window as unknown as MwWin).mwq('[data-testid="mw-capture-input"]')), { timeout: 3000, interval: 100, timeoutMsg: '書き留める画面が出ない' })
}

async function modalGone(): Promise<boolean> {
  return browser.execute(() => !(window as unknown as MwWin).mwq('[data-testid="mw-capture-input"]'))
}

/** 入力欄に文を入れて Enter を押す */
async function typeAndEnter(text: string): Promise<void> {
  await browser.execute((t: string) => {
    const input = (window as unknown as MwWin).mwq('[data-testid="mw-capture-input"]') as HTMLInputElement
    input.value = t
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    return null
  }, text)
}

async function noticeShown(text: string): Promise<boolean> {
  return browser.execute((t: string) => ((window as unknown as MwWin).mwqa('.notice')).some((n) => (n.textContent ?? '').includes(t)), text)
}

describe('すばやく書き留める', () => {
  it('「すばやく書き留める」→「牛乳を買う」→ Enter で、_その他.md の末尾に - [ ] 牛乳を買う が入り、ファイルは開かない', async () => {
    const before = (await readVaultFile(OTHER)) as string
    expect(before).not.toBeNull()
    const activeBefore = await activePath()
    await runCommand('mywork:quick-capture')
    await waitInput()
    await typeAndEnter('牛乳を買う')
    await browser.waitUntil(async () => ((await readVaultFile(OTHER)) ?? '').endsWith('- [ ] 牛乳を買う'), { timeout: 5000, interval: 100, timeoutMsg: '末尾に入らない' })
    const after = (await readVaultFile(OTHER)) as string
    // もとの文字はそのまま、最後が改行でなければ改行を足してから足す
    expect(after).toBe(`${before}${before.endsWith('\n') ? '' : '\n'}- [ ] 牛乳を買う`)
    expect(await modalGone()).toBe(true)
    expect(await activePath()).toBe(activeBefore)
    expect(await noticeShown('書き留めました')).toBe(true)
  })

  it('続けて書き留めると、最後が改行でないので、改行を足してから足す。空のまま Enter なら何もせず閉じる', async () => {
    await runCommand('mywork:quick-capture')
    await waitInput()
    await typeAndEnter('洗剤を買う')
    await browser.waitUntil(async () => ((await readVaultFile(OTHER)) ?? '').endsWith('\n- [ ] 牛乳を買う\n- [ ] 洗剤を買う'), { timeout: 5000, interval: 100, timeoutMsg: '続けて入らない' })
    const before = await readVaultFile(OTHER)
    await runCommand('mywork:quick-capture')
    await waitInput()
    await typeAndEnter('   ')
    await browser.waitUntil(modalGone, { timeout: 3000, interval: 100, timeoutMsg: '空のままでも閉じる' })
    await browser.pause(300)
    expect(await readVaultFile(OTHER)).toBe(before)
  })

  it('_その他.md がなければ作る（- [ ] <文> だけのファイル）', async () => {
    await deleteVaultFile(OTHER)
    await browser.waitUntil(async () => (await readVaultFile(OTHER)) === null, { timeout: 3000, interval: 100 })
    await runCommand('mywork:quick-capture')
    await waitInput()
    await typeAndEnter('切手を買う')
    await browser.waitUntil(async () => (await readVaultFile(OTHER)) === '- [ ] 切手を買う', { timeout: 5000, interval: 100, timeoutMsg: 'ファイルができない' })
    expect(await activePath()).not.toBe(OTHER)
  })
})

describe('メモ帳を入れる', () => {
  const cursor = async (): Promise<{ line: number; ch: number }> => browser.execute(() => (window as any).app.workspace.activeEditor.editor.getCursor())
  const setCursor = async (line: number): Promise<void> => {
    await browser.execute((l: number) => {
      ;(window as any).app.workspace.activeEditor.editor.setCursor({ line: l, ch: 0 })
      return null
    }, line)
  }
  const editorText = async (): Promise<string> => browser.execute(() => (window as any).app.workspace.activeEditor.editor.getValue())

  before(async () => {
    await writeVaultFile(MEMO_FILE, '- [ ] タスク\n\n次の行\n')
    await openFile(MEMO_FILE)
    await browser.waitUntil(async () => browser.execute(() => !!(window as unknown as MwWin).mwq('.workspace-leaf.mod-active .cm-line')), { timeout: 5000, interval: 200 })
  })

  it('カーソルの行が空でなければ次の行に ```memo・空行・``` を入れ、カーソルは中の空行に来る', async () => {
    await setCursor(0)
    await runCommand('mywork:insert-memo')
    await browser.waitUntil(async () => (await editorText()).includes('```memo'), { timeout: 3000, interval: 100, timeoutMsg: 'メモ帳が入らない' })
    expect(await editorText()).toBe('- [ ] タスク\n```memo\n\n```\n\n次の行\n')
    expect(await cursor()).toEqual({ line: 2, ch: 0 })
  })

  it('カーソルの行が空なら、その行に入れる', async () => {
    await setCursor(4)
    await runCommand('mywork:insert-memo')
    await browser.waitUntil(async () => (await editorText()).split('```memo').length === 3, { timeout: 3000, interval: 100, timeoutMsg: '2 つ目が入らない' })
    expect(await editorText()).toBe('- [ ] タスク\n```memo\n\n```\n```memo\n\n```\n次の行\n')
    expect(await cursor()).toEqual({ line: 5, ch: 0 })
  })
})

describe('小タスク枠からマイビューの「小タスク」へ', () => {
  it('カレンダーの小タスク枠を押すと、ダッシュボードのマイビューの小タスクのビューが開く', async () => {
    const t = await today()
    await writeVaultFile(SLOT_FILE, `- 小タスクの実施 ##小タスク枠\n  - @実施日時: ${t}T16:00/16:30\n`)
    await browser.waitUntil(async () => browser.execute((p: string) => ((window as any).app.plugins.plugins['mywork'].index.index.doc(p)?.text ?? '').includes('小タスク枠'), SLOT_FILE), { timeout: 5000, interval: 100 })
    await runCommand('mywork:open-calendar')
    const slot = '.workspace-leaf.mod-active [data-testid="cal-block"][data-role="quickSlot"]'
    await browser.waitUntil(async () => browser.execute((s: string) => (window as unknown as MwWin).mwqa(s).length >= 1, slot), { timeout: 5000, interval: 100, timeoutMsg: '小タスク枠が出ない' })
    await browser.execute((s: string) => {
      ;((window as unknown as MwWin).mwq(s) as HTMLElement).click()
      return null
    }, slot)
    await browser.waitUntil(
      async () => browser.execute(() => !!(window as unknown as MwWin).mwq('[data-testid="db-view"][data-name="小タスク"][aria-pressed="true"]')),
      { timeout: 5000, interval: 100, timeoutMsg: 'マイビューの小タスクが開かない' },
    )
    expect(await browser.execute(() => (window as any).app.plugins.plugins['mywork'].settings.dashboard.currentView)).toBe('小タスク')
  })
})
