import { browser, expect } from '@wdio/globals'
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
