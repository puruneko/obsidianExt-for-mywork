import { browser, expect } from '@wdio/globals'
import { readVaultFile, writeVaultFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

// カレンダーは Shadow DOM の中に描く（TASK-32）。探すのは window.mwq・mwqa
before(async () => {
  await installShadowQuery()
  // 会議メモを置くフォルダは、作るときに選んで覚える（設定ではない）。ここでは覚えた状態から始める（初めて聞く場面は folders.e2e.ts）
  await browser.execute(() => (window as any).app.plugins.plugins['mywork'].memory.set('folder.meeting', '会議/'))
})

const SHELF = '案件/会議試験.md'

async function waitIndex(): Promise<void> {
  await browser.waitUntil(
    async () => browser.execute(() => (window as any).app.plugins.plugins['mywork'].index.index.paths().length >= 4),
    { timeout: 5000, interval: 100 },
  )
}

async function today(): Promise<string> {
  return browser.execute(() => (window as any).app.plugins.plugins['mywork'].host.getClock().today as string)
}

async function md(today: string): Promise<string> {
  const [, m, d] = today.split('-')
  return `${Number(m)}/${Number(d)}`
}

async function waitFile(path: string): Promise<string> {
  await browser.waitUntil(async () => (await readVaultFile(path)) !== null, { timeout: 5000, interval: 100, timeoutMsg: `${path} ができない` })
  return (await readVaultFile(path)) as string
}

async function activePath(): Promise<string> {
  return browser.execute(() => (window as any).app.workspace.getActiveFile()?.path as string)
}

async function cursor(): Promise<{ line: string; ch: number }> {
  return browser.execute(() => {
    const e = (window as any).app.workspace.activeEditor.editor
    const c = e.getCursor()
    return { line: e.getLine(c.line) as string, ch: c.ch as number }
  })
}

/** Alt+M を押し、件名を入れて「作る」を押す */
async function startMeeting(title: string): Promise<void> {
  await browser.keys(['Alt', 'm'])
  await browser.waitUntil(async () => browser.execute(() => !!(window as unknown as MwWin).mwq('[data-testid="mw-meeting-input"]')), {
    timeout: 4000,
    interval: 100,
    timeoutMsg: '件名の画面が出ない',
  })
  await browser.execute((t: string) => {
    ;((window as unknown as MwWin).mwq('[data-testid="mw-meeting-input"]') as HTMLInputElement).value = t
    ;((window as unknown as MwWin).mwq('[data-testid="mw-meeting-ok"]') as HTMLElement).click()
    return null
  }, title)
}

/** その行（md の文字に text を含む）を右クリックして、メニューの項目の一覧を返す */
async function openContextMenu(text: string): Promise<string[]> {
  await browser.execute((t: string) => {
    const editor = (window as any).app.workspace.activeEditor.editor
    const line = (editor.getValue().split('\n') as string[]).findIndex((l) => l.includes(t))
    editor.setCursor({ line, ch: 0 })
    editor.focus()
    const root = (window as unknown as MwWin).mwq('.workspace-leaf.mod-active') as HTMLElement
    const el = Array.from(root.querySelectorAll('.cm-line')).find((l) => (l.textContent ?? '').includes(t)) as HTMLElement
    const r = el.getBoundingClientRect()
    el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: r.left + 40, clientY: r.top + r.height / 2 }))
    return null
  }, text)
  await browser.waitUntil(async () => (await menuTitles()).length > 0, { timeout: 3000, interval: 100 })
  return menuTitles()
}

async function menuTitles(): Promise<string[]> {
  return browser.execute(() => ((window as unknown as MwWin).mwqa('.menu .menu-item-title')).map((e) => (e.textContent ?? '').trim()))
}

async function clickMenuItem(title: string): Promise<void> {
  await browser.execute((t: string) => {
    const item = ((window as unknown as MwWin).mwqa('.menu .menu-item')).find((e) => (e.querySelector('.menu-item-title')?.textContent ?? '').trim() === t) as HTMLElement
    item.click()
    return null
  }, title)
}

describe('会議を始める（Alt+M）', () => {
  before(async () => {
    await waitIndex()
  })

  it('Alt+M で件名「定例」を入れると、会議/<今日> 定例.md ができて開き、@EVENT の行がない。カーソルは「- 聞く：」の行の終わり', async () => {
    const t = await today()
    await startMeeting('定例')
    const path = `会議/${t} 定例.md`
    const text = await waitFile(path)
    expect(text.split('\n')[0]).toBe(`# ${await md(t)} 定例 ##会議`)
    expect(text).not.toContain('@EVENT')
    // 実施日時：15 分刻みで切り下げた時刻から 1 時間
    const m = text.match(/^- @実施日時: (\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})\/(\d{2}):(\d{2})$/m)
    expect(m).not.toBeNull()
    expect(m![1]).toBe(t)
    expect(['00', '15', '30', '45']).toContain(m![3])
    expect(text).toContain('- @関係者:\n')
    expect(text).toContain('## 準備\n- 話す：\n- 聞く：\n')
    await browser.waitUntil(async () => (await activePath()) === path, { timeout: 4000, interval: 100, timeoutMsg: 'メモが開かない' })
    await browser.waitUntil(async () => (await cursor()).line === '- 聞く：', { timeout: 4000, interval: 100, timeoutMsg: 'カーソルが 聞く の行に来ない' })
    expect((await cursor()).ch).toBe('- 聞く：'.length)
  })

  it('同じ件名でもう一度作ると ` (2)`。件名が空なら「会議」', async () => {
    const t = await today()
    await startMeeting('定例')
    expect(await waitFile(`会議/${t} 定例 (2).md`)).toContain('定例')
    await startMeeting('   ')
    const text = await waitFile(`会議/${t} 会議.md`)
    expect(text.split('\n')[0]).toBe(`# ${await md(t)} 会議 ##会議`)
  })
})

describe('md の会議の行から会議メモを作る', () => {
  before(async () => {
    await waitIndex()
    const t = await today()
    await writeVaultFile(SHELF, `# 会議試験の案件\n## タスク\n- [ ] 社外との打合せ ##会議\n  - @実施日時: ${t}T14:00/15:00\n  - @関係者: Bさん、Cさん\n`)
    await browser.waitUntil(
      async () => browser.execute((p: string) => ((window as any).app.plugins.plugins['mywork'].index.index.doc(p)?.text ?? '').includes('社外との打合せ'), SHELF),
      { timeout: 5000, interval: 100 },
    )
  })

  it('会議の行の右クリック「会議メモを作る」で、会議メモができ、会議の行とメモの両方に同じ @EVENT: md-… が書かれ、メモに案件へのリンクが入る', async () => {
    const t = await today()
    await browser.execute(async (p: string) => {
      const app = (window as any).app
      await app.workspace.getLeaf(false).openFile(app.vault.getAbstractFileByPath(p))
      return null
    }, SHELF)
    await browser.waitUntil(async () => (await activePath()) === SHELF, { timeout: 4000, interval: 100 })
    await browser.waitUntil(async () => browser.execute(() => !!(window as any).app.workspace.activeEditor?.editor), { timeout: 4000, interval: 100 })
    const titles = await openContextMenu('社外との打合せ')
    expect(titles).toContain('会議メモを作る')
    await clickMenuItem('会議メモを作る')

    const notePath = `会議/${t} 社外との打合せ.md`
    const note = await waitFile(notePath)
    const event = note.match(/^- @EVENT: (md-\d{12}-[a-z0-9]{4})$/m)?.[1]
    expect(event).toBeDefined()
    expect(note.split('\n')[0]).toBe(`# ${await md(t)} 社外との打合せ ##会議`)
    expect(note).toContain(`- @実施日時: ${t}T14:00/15:00\n`)
    expect(note).toContain('- @関係者: Bさん、Cさん\n')
    expect(note).toContain('- 案件：[[会議試験#会議試験の案件|会議試験の案件]]\n')
    // 会議の行にも、同じ @EVENT が書かれる
    await browser.waitUntil(async () => ((await readVaultFile(SHELF)) ?? '').includes('@EVENT'), { timeout: 5000, interval: 100, timeoutMsg: '会議の行に @EVENT が書かれない' })
    expect(await readVaultFile(SHELF)).toContain(`  - @EVENT: ${event}\n`)
    // メモが開き、カーソルは 聞く の行
    await browser.waitUntil(async () => (await activePath()) === notePath, { timeout: 4000, interval: 100 })
    await browser.waitUntil(async () => (await cursor()).line === '- 聞く：', { timeout: 4000, interval: 100 })
  })

  it('同じ会議からもう一度作ると、2 つ目のメモにも同じ @EVENT が入る（新しい ID は作らない）', async () => {
    const t = await today()
    const first = ((await readVaultFile(`会議/${t} 社外との打合せ.md`)) as string).match(/^- @EVENT: (.+)$/m)![1]
    await browser.execute(async (p: string) => {
      const app = (window as any).app
      await app.workspace.getLeaf(false).openFile(app.vault.getAbstractFileByPath(p))
      return null
    }, SHELF)
    await browser.waitUntil(async () => (await activePath()) === SHELF, { timeout: 4000, interval: 100 })
    await browser.waitUntil(async () => browser.execute(() => !!(window as any).app.workspace.activeEditor?.editor), { timeout: 4000, interval: 100 })
    await openContextMenu('社外との打合せ')
    await clickMenuItem('会議メモを作る')
    const second = await waitFile(`会議/${t} 社外との打合せ (2).md`)
    expect(second).toContain(`- @EVENT: ${first}\n`)
    // 会議の行の @EVENT は 1 つのまま
    expect(((await readVaultFile(SHELF)) as string).match(/@EVENT/g)?.length).toBe(1)
  })

  it('カレンダーのその時間には、会議メモの予定だけが出て、元の会議の行は出ない', async () => {
    await browser.execute(() => {
      ;(window as any).app.commands.executeCommandById('mywork:open-calendar')
      return null
    })
    await browser.waitUntil(async () => browser.execute(() => (window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-testid="cal-day"]').length >= 5), {
      timeout: 5000,
      interval: 100,
    })
    // 索引が、2 つの会議メモと @EVENT を書いた会議の行を読み終えて、カレンダーが作り直されるまで待つ
    const t = await today()
    await browser.waitUntil(
      async () =>
        browser.execute(
          (a: string, b: string, s: string) => {
            const index = (window as any).app.plugins.plugins['mywork'].index.index
            return !!index.doc(a) && !!index.doc(b) && (index.doc(s)?.text ?? '').includes('@EVENT')
          },
          `会議/${t} 社外との打合せ.md`,
          `会議/${t} 社外との打合せ (2).md`,
          SHELF,
        ),
      { timeout: 5000, interval: 100, timeoutMsg: '索引が会議メモを読まない' },
    )
    // ブロックの文字は、幅が狭いと省かれる（11/11…）ので、id で見る。会議メモの予定の id は <メモのパス>#0
    const blockIds = async () =>
      browser.execute(() => ((window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-testid="cal-block"]')).map((e) => (e as HTMLElement).dataset.id ?? ''))
    await browser.waitUntil(async () => (await blockIds()).some((id) => id.startsWith(`会議/${t} 社外との打合せ`)), {
      timeout: 5000,
      interval: 100,
      timeoutMsg: `会議メモの予定が出ない（今出ているブロック: ${JSON.stringify(await blockIds())}、テスト ID 一覧: ${JSON.stringify(await browser.execute(() => Array.from(new Set((window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-testid]').map((e) => e.getAttribute('data-testid'))))))}）`,
    })
    // 元の会議の行（案件/会議試験.md）の予定は出ない（同じ時間のメモが 2 つあるので、重なって一方が「+n」に入ることがある）
    expect((await blockIds()).some((id) => id.startsWith(`${SHELF}#`))).toBe(false)
  })
})
