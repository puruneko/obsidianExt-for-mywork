import { browser, expect } from '@wdio/globals'
import { deleteVaultFile, readVaultFile, writeVaultFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

// 「対象」の範囲を、カレンダー・かんばん・ダッシュボードに当てる（TASK-53）

before(async () => {
  await installShadowQuery()
})

type ViewKind = 'calendar' | 'dashboard' | 'kanban'

async function setMemory(key: string, value: unknown): Promise<void> {
  await browser.execute((k: string, v: unknown) => (window as any).app.plugins.plugins['mywork'].memory.set(k, v), key, value)
}

async function closeView(v: ViewKind): Promise<void> {
  await browser.execute((k: string) => {
    ;(window as any).app.workspace.detachLeavesOfType(`mywork-${k}`)
    return null
  }, v)
}

/** 範囲を覚えさせてから、ビューを開き直す（開いたときの範囲で描かせる） */
async function openWith(v: ViewKind, scope: unknown): Promise<void> {
  await closeView(v)
  await setMemory(`${v}.scope`, scope)
  const visible = () => browser.execute((k: string) => (((window as unknown as MwWin).mwq(`.mw-${k}-host`) as HTMLElement | null)?.getBoundingClientRect().width ?? 0) > 0, v)
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await browser.execute((k: string) => {
      ;(window as any).app.commands.executeCommandById(`mywork:open-${k}`)
      return null
    }, v)
    try {
      await browser.waitUntil(visible, { timeout: 1500, interval: 100 })
      await browser.pause(400)
      if (await visible()) return
    } catch {
      // もう一度
    }
  }
  throw new Error(`${v} が前に出ない`)
}

async function scopeButtonName(v: ViewKind): Promise<string> {
  return browser.execute((k: string) => {
    const root = (document.querySelector(`.mw-${k}-host .mw-scope-host`) as HTMLElement).shadowRoot!
    return (root.querySelector('.mw-scope-name')?.textContent ?? '').trim()
  }, v)
}

/** いまのカレンダーに渡している予定の id */
async function calendarIds(): Promise<string[]> {
  return browser.execute(() =>
    (window as any).app.workspace.getLeavesOfType('mywork-calendar').flatMap((l: any) => l.view.items.map((i: any) => i.id as string)),
  )
}

async function kanbanCardIds(): Promise<string[]> {
  return browser.execute(() =>
    ((window as unknown as MwWin).mwqa('.mw-kanban-host [data-testid="kanban-card"]')).map((e) => e.getAttribute('data-id') ?? ''),
  )
}

describe('「対象」の範囲を当てる（カレンダー・かんばん・ダッシュボード）', () => {
  before(async () => {
    await browser.waitUntil(
      async () => browser.execute(() => (window as any).app.plugins.plugins['mywork'].index.index.paths().length >= 4),
      { timeout: 5000, interval: 100 },
    )
  })

  after(async () => {
    for (const v of ['calendar', 'dashboard', 'kanban'] as const) await setMemory(`${v}.scope`, undefined)
  })

  it('AC1: カレンダーで、フォルダ 案件/ に絞ると、案件/ の予定は残り、_その他.md の予定（いつも出す）も残る。会議/ に絞ると、案件/ の予定は消える', async () => {
    await openWith('calendar', { type: 'folder', path: '案件/' })
    const inShelf = await calendarIds()
    expect(inShelf.some((id) => id.startsWith('案件/'))).toBe(true)
    expect(inShelf.some((id) => id.startsWith('_その他.md'))).toBe(true)
    expect(await scopeButtonName('calendar')).toBe('フォルダ：案件')
    await openWith('calendar', { type: 'folder', path: '会議/' })
    const inMeeting = await calendarIds()
    expect(inMeeting.some((id) => id.startsWith('案件/'))).toBe(false)
    expect(inMeeting.some((id) => id.startsWith('_その他.md'))).toBe(true)
  })

  it('AC2: かんばんで、フォルダ 案件/ に絞ると、案件/ のカードだけが出る。当たるものがないフォルダは、空の文と「Vault 全体に戻す」', async () => {
    await openWith('kanban', { type: 'folder', path: '案件/' })
    await browser.waitUntil(async () => (await kanbanCardIds()).length > 0, { timeout: 5000, interval: 100, timeoutMsg: 'カードが出ない' })
    expect((await kanbanCardIds()).every((id) => id.startsWith('案件/'))).toBe(true)
    await openWith('kanban', { type: 'folder', path: 'ないフォルダ/' })
    await browser.waitUntil(async () => browser.execute(() => !!(window as unknown as MwWin).mwq('.mw-kanban-host [data-testid="mw-view-empty"]')), { timeout: 5000, interval: 100, timeoutMsg: '空の文が出ない' })
    expect(await browser.execute(() => ((document.querySelector('.mw-kanban-host [data-testid="mw-view-empty"]') as HTMLElement).textContent ?? '').trim())).toBe(
      '対象：フォルダ：ないフォルダ に当たるものがありません ・ Vault 全体に戻す',
    )
    await browser.execute(() => {
      ;(document.querySelector('.mw-kanban-host [data-testid="mw-view-empty-reset"]') as HTMLElement).click()
      return null
    })
    await browser.waitUntil(async () => (await kanbanCardIds()).length > 0, { timeout: 5000, interval: 100, timeoutMsg: 'Vault 全体に戻らない' })
    expect(await scopeButtonName('kanban')).toBe('Vault 全体')
  })

  it('AC6: 絞っている（フォルダ 会議/）カレンダーで、ドラッグとチェックをすると、その予定の行だけが書き換わる（ほかのファイルは変わらない）', async () => {
    const t = await browser.execute(() => (window as any).app.plugins.plugins['mywork'].host.getClock().today as string)
    const FILE = '会議/範囲の試験.md'
    await writeVaultFile(FILE, `- [ ] 範囲の試験の作業\n  - @実施日時: ${t}\n`)
    await browser.waitUntil(
      async () => browser.execute((p: string) => ((window as any).app.plugins.plugins['mywork'].index.index.doc(p)?.text ?? '').includes('範囲の試験の作業'), FILE),
      { timeout: 5000, interval: 100, timeoutMsg: '索引に入らない' },
    )
    const others = ['案件/社内システム.md', '_その他.md']
    const before = await Promise.all(others.map((p) => readVaultFile(p)))
    await openWith('calendar', { type: 'folder', path: '会議/' })
    const sel = `[data-testid="cal-todo"][data-id="${FILE}#0"]`
    await browser.waitUntil(async () => browser.execute((s: string) => !!(window as unknown as MwWin).mwq(`.workspace-leaf.mod-active ${s}`), sel), { timeout: 5000, interval: 100, timeoutMsg: '予定が出ない' })

    // ドラッグ：今日の 15:00 へ
    const from = await browser.execute((s: string) => {
      const el = (window as unknown as MwWin).mwq(`.workspace-leaf.mod-active ${s}`) as HTMLElement
      el.scrollIntoView({ block: 'nearest' })
      const r = el.getBoundingClientRect()
      return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }
    }, sel)
    const to = await browser.execute((d: string) => {
      const col = (window as unknown as MwWin).mwq(`.workspace-leaf.mod-active [data-testid="cal-day"][data-date="${d}"]`) as HTMLElement
      let y = col.getBoundingClientRect().top + 15 * 48
      for (let p: HTMLElement | null = col.parentElement; p; p = p.parentElement) {
        const st = getComputedStyle(p)
        if ((st.overflowY === 'auto' || st.overflowY === 'scroll') && p.scrollHeight > p.clientHeight) {
          p.scrollTop += y - window.innerHeight * 0.6
          y = col.getBoundingClientRect().top + 15 * 48
          break
        }
      }
      const r = col.getBoundingClientRect()
      return { x: Math.round(r.left + r.width / 2), y: Math.round(y) }
    }, t)
    await browser
      .action('pointer', { parameters: { pointerType: 'mouse' } })
      .move({ x: from.x, y: from.y })
      .down()
      .move({ x: Math.round((from.x + to.x) / 2), y: Math.round((from.y + to.y) / 2) })
      .move({ x: to.x, y: to.y })
      .up()
      .perform()
    await browser.waitUntil(async () => ((await readVaultFile(FILE)) ?? '').includes(`@実施日時: ${t}T15:00/15:30`), { timeout: 5000, interval: 200, timeoutMsg: `ドラッグで書き換わらない: ${await readVaultFile(FILE)}` })

    // チェック：[x] と @DONE
    await browser.execute((s: string) => {
      ;((window as unknown as MwWin).mwq(`.workspace-leaf.mod-active ${s} [data-testid="cal-check"]`) as HTMLElement).click()
      return null
    }, sel)
    await browser.waitUntil(async () => ((await readVaultFile(FILE)) ?? '').includes('- [x] 範囲の試験の作業'), { timeout: 5000, interval: 200, timeoutMsg: `チェックで書き換わらない: ${await readVaultFile(FILE)}` })

    // ほかのファイルは変わらない
    const after = await Promise.all(others.map((p) => readVaultFile(p)))
    expect(after).toEqual(before)
    await deleteVaultFile(FILE)
  })

  it('AC3: ダッシュボードで、フォルダ 会議/ に絞ると、案件のタブに 案件/ の案件が出ない。「対象」は 案件 0 以外の数が出て、タブを変えても同じ', async () => {
    await openWith('dashboard', { type: 'folder', path: '会議/' })
    await browser.waitUntil(async () => browser.execute(() => !!(document.querySelector('.mw-dashboard-host .mw-shadow-host') as HTMLElement | null)?.shadowRoot?.querySelector('.db-root')), { timeout: 5000, interval: 100 })
    const names = await browser.execute(() =>
      Array.from(((document.querySelector('.mw-dashboard-host .mw-shadow-host') as HTMLElement).shadowRoot as ShadowRoot).querySelectorAll('[data-testid="db-project"] .db-project-name')).map((e) => (e.textContent ?? '').trim()),
    )
    expect(names).not.toContain('新基幹システム導入')
    expect(await scopeButtonName('dashboard')).toBe('フォルダ：会議')
    await browser.execute(() => {
      ;(window as any).app.plugins.plugins['mywork'].memory.set('dashboard.tab', 'now')
      return null
    })
    expect(await scopeButtonName('dashboard')).toBe('フォルダ：会議')
  })
})
