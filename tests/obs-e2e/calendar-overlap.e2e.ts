import { browser, expect } from '@wdio/globals'
import { deleteVaultFile, writeVaultFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

// カレンダーの重なり（既定は全部並ぶ・設定で「＋n」）を、本物の Obsidian で確かめる（TASK-112）。
// 操作は設定タブのトグル（設定の窓は別の窓に出る）と、カレンダーの歯車の小窓のスイッチ。準備と後片付けだけ値の直書き。
const FILE = '重なりの確かめ.md'
const ACTIVE = '.workspace-leaf.mod-active'
const GEAR = `${ACTIVE} [data-testid="cal-settings-open"]`
const GEAR_WINDOW = `${ACTIVE} [data-testid="cal-settings"]`
const OVERLAP_SWITCH = `${ACTIVE} [data-key="overlapMore"] [role="switch"]`
const SET_ROWS = `${ACTIVE} [data-testid="cal-set-row"]`
const DAY_OVERFLOW = `${ACTIVE} [data-testid="cal-day"] [data-testid="cal-overflow"]`

let DAY = ''
let overlapBefore = false

async function today(): Promise<string> {
  return browser.execute(() => (window as any).app.plugins.plugins['mywork'].host.getClock().today as string)
}

const count = (sel: string): Promise<number> => browser.execute((s: string) => (window as unknown as MwWin).mwqa(s).length, sel)

async function waitCount(sel: string, n: number, msg: string): Promise<void> {
  await browser.waitUntil(async () => (await count(sel)) === n, { timeout: 5000, interval: 100, timeoutMsg: msg })
}

async function waitValue<T>(get: () => Promise<T>, want: T, msg: string): Promise<void> {
  await browser.waitUntil(async () => (await get()) === want, { timeout: 5000, interval: 100, timeoutMsg: msg })
}

const overlapNow = async (): Promise<boolean> =>
  (await browser.execute(() => (window as any).app.plugins.plugins['mywork'].settings.calendar.overlapMore)) as boolean

async function runCommand(id: string): Promise<void> {
  await browser.execute((c: string) => {
    ;(window as any).app.commands.executeCommandById(c)
    return null
  }, id)
}

async function showCalendar(view: 'week' | 'month', anchor: string): Promise<void> {
  await browser.execute(
    (v: string, a: string) => {
      const leaf = (window as any).app.workspace.getLeavesOfType('mywork-calendar')[0]
      leaf.view.view = v
      leaf.view.anchorDate = a
      leaf.view.refresh()
      return null
    },
    view,
    anchor,
  )
}

/** この md の cal-block の data-column の一覧と、今日の日の欄の幅 */
async function myBlocks(): Promise<{ columns: number[]; width: number }> {
  return browser.execute(
    (day: string, file: string) => {
      const w = window as unknown as MwWin
      const blocks = w.mwqa(`${day} [data-testid="cal-block"]`).filter((e) => ((e as HTMLElement).dataset.id ?? '').startsWith(`${file}#`)) as HTMLElement[]
      const dayEl = w.mwq(day) as HTMLElement | null
      return { columns: blocks.map((b) => Number(b.dataset.column)), width: dayEl ? Math.round(dayEl.getBoundingClientRect().width) : 0 }
    },
    DAY,
    FILE,
  )
}

async function centerOfCal(sel: string): Promise<{ x: number; y: number }> {
  return browser.execute((s: string) => {
    const el = (window as unknown as MwWin).mwq(s) as HTMLElement | null
    if (!el) throw new Error(`押す要素がない: ${s}`)
    el.scrollIntoView({ block: 'nearest' })
    const r = el.getBoundingClientRect()
    const x = Math.round(r.left + r.width / 2)
    const y = Math.round(r.top + r.height / 2)
    const hit = (el.getRootNode() as Document | ShadowRoot).elementFromPoint(x, y) as Element | null
    if (!hit || !(el === hit || el.contains(hit))) {
      throw new Error(`押す点が対象でない: ${s} の中心 (${x},${y}) に ${hit ? hit.tagName + '.' + String(hit.className) : 'なし'} が当たる`)
    }
    return { x, y }
  }, sel)
}

async function clickCal(sel: string): Promise<void> {
  const p = await centerOfCal(sel)
  await browser.action('pointer', { parameters: { pointerType: 'mouse' } }).move({ x: p.x, y: p.y }).down().up().perform()
}

/** 設定の窓のスイッチを、その窓へ切り替えてポインタで押し、本体の窓へ戻る（calendar-sections と同じ） */
async function clickSettingsSwitch(testid: string): Promise<void> {
  const main = await browser.getWindowHandle()
  try {
    for (const h of await browser.getWindowHandles()) {
      await browser.switchToWindow(h)
      const p = await browser.execute((sel: string) => {
        const el = document.querySelector(sel) as HTMLElement | null
        if (!el) return null
        el.scrollIntoView({ block: 'nearest' })
        const r = el.getBoundingClientRect()
        const x = Math.round(r.left + r.width / 2)
        const y = Math.round(r.top + r.height / 2)
        const hit = document.elementFromPoint(x, y) as Element | null
        if (!hit || !(el === hit || el.contains(hit))) throw new Error(`押す点が対象でない: ${sel} の中心 (${x},${y})`)
        return { x, y }
      }, `[data-testid="${testid}"]`)
      if (p) {
        await browser.action('pointer', { parameters: { pointerType: 'mouse' } }).move({ x: p.x, y: p.y }).down().up().perform()
        return
      }
    }
    throw new Error(`設定の窓にスイッチが見つからない: ${testid}`)
  } finally {
    await browser.switchToWindow(main)
  }
}

async function openSettings(): Promise<void> {
  await browser.execute(() => {
    const s = (window as any).app.setting
    s.open()
    s.openTabById('mywork')
    return null
  })
  await browser.waitUntil(
    async () => browser.execute(() => !!(window as any).app.setting.activeTab?.containerEl?.querySelector('[data-testid="mw-set-calOverlapMore"]')),
    { timeout: 5000, interval: 150, timeoutMsg: '設定画面に重なりのトグルが出ない' },
  )
}

async function closeSettings(): Promise<void> {
  await browser.execute(() => {
    ;(window as any).app.setting.close()
    return null
  })
}

const onoffText = (id: string) =>
  browser.execute((i: string) => (window as any).app.setting.activeTab.containerEl.querySelector(`[data-testid="mw-onoff-${i}"]`)?.textContent?.trim() ?? '', id)

describe('カレンダーの重なり（既定で全部並び、設定で「＋n」）（TASK-112）', () => {
  before(async () => {
    await installShadowQuery()
    await browser.execute(() => {
      ;(window as any).app.workspace.detachLeavesOfType('mywork-calendar')
      return null
    })
    const t = await today()
    DAY = `${ACTIVE} [data-testid="cal-day"][data-date="${t}"]`
    overlapBefore = await browser.execute(async () => {
      const p = (window as any).app.plugins.plugins['mywork']
      const v = p.settings.calendar.overlapMore as boolean
      p.settings.calendar.overlapMore = false
      await p.applySettings()
      return v
    })
    const names = ['一', '二', '三', '四', '五']
    await writeVaultFile(FILE, names.map((n) => `- [ ] 重なり${n}\n  - @実施日時: ${t}T10:00/11:00\n`).join(''))
    await runCommand('mywork:open-calendar')
    await showCalendar('week', t)
    await waitCount(`${DAY} [data-testid="cal-block"]`, 5, '今日の日の欄に 5 件の予定が出ない')
  })

  after(async () => {
    await browser.execute(async (v: boolean) => {
      const p = (window as any).app.plugins.plugins['mywork']
      p.settings.calendar.overlapMore = v
      await p.applySettings()
      return null
    }, overlapBefore)
    await closeSettings()
    await deleteVaultFile(FILE)
  })

  it('場面 1（AC1・2）: 既定（overlapMore false）では 5 件が 5 列（0〜4）に全部並び、時間の欄に「＋n」が出ない', async () => {
    expect(await overlapNow()).toBe(false)
    const b = await myBlocks()
    console.log(`[TASK-112 カレンダー] 場面 1 data-column=${JSON.stringify(b.columns)} 日の欄の幅=${b.width}px`)
    expect(b.columns.length).toBe(5)
    expect([...b.columns].sort()).toEqual([0, 1, 2, 3, 4])
    expect(await count(DAY_OVERFLOW)).toBe(0)
  })

  it('場面 2（AC7〜9）: 設定タブのトグルを押すと ON になり、時間の欄に「＋n」が 1 個出て、予定は 5 件より少なくなる', async () => {
    await openSettings()
    await clickSettingsSwitch('mw-set-calOverlapMore')
    await waitValue(onoffText.bind(null, 'calOverlapMore'), 'ON', '設定のトグルの字が ON にならない')
    await waitValue(overlapNow, true, '設定の overlapMore が true にならない')
    await waitCount(DAY_OVERFLOW, 1, '時間の欄の「＋n」が 1 個出ない')
    const text = await browser.execute((s: string) => ((window as unknown as MwWin).mwq(s) as HTMLElement).textContent?.trim() ?? '', DAY_OVERFLOW)
    expect(text.startsWith('＋')).toBe(true)
    const b = await myBlocks()
    console.log(`[TASK-112 カレンダー] 場面 2 data-column=${JSON.stringify(b.columns)} 日の欄の幅=${b.width}px ＋n=${text}`)
    expect(b.columns.length).toBeLessThan(5)
    await closeSettings()
  })

  it('場面 3（AC10・13〜15）: 歯車の小窓の 9 行目のスイッチで OFF にすると、「＋n」が消えて 5 件に戻り、設定の窓でも OFF', async () => {
    if ((await count(GEAR_WINDOW)) === 0) await clickCal(GEAR)
    await waitCount(GEAR_WINDOW, 1, '設定の小窓が出ない')
    await clickCal(OVERLAP_SWITCH)
    await waitValue(
      () => browser.execute((s: string) => ((window as unknown as MwWin).mwq(s) as HTMLElement | null)?.getAttribute('aria-checked') ?? '', OVERLAP_SWITCH),
      'false',
      '小窓のスイッチの aria-checked が false にならない',
    )
    await waitValue(overlapNow, false, '設定の overlapMore が false に戻らない')
    await waitCount(DAY_OVERFLOW, 0, '時間の欄の「＋n」が消えない')
    await browser.waitUntil(async () => (await myBlocks()).columns.length === 5, { timeout: 5000, interval: 100, timeoutMsg: 'cal-block が 5 個に戻らない' })
    await openSettings()
    expect(await onoffText('calOverlapMore')).toBe('OFF')
    await closeSettings()
  })

  it('場面 4（AC3）: 小窓の行は 9 個で、最後が overlapMore（「重なりを＋nにまとめる」）', async () => {
    if ((await count(GEAR_WINDOW)) === 0) await clickCal(GEAR)
    await waitCount(GEAR_WINDOW, 1, '設定の小窓が出ない')
    await waitCount(SET_ROWS, 9, '小窓の行が 9 個でない')
    const last = await browser.execute((s: string) => {
      const rows = (window as unknown as MwWin).mwqa(s) as HTMLElement[]
      const r = rows[rows.length - 1]
      return { key: r.dataset.key ?? '', text: r.textContent ?? '' }
    }, SET_ROWS)
    expect(last.key).toBe('overlapMore')
    expect(last.text).toContain('重なりを＋nにまとめる')
  })
})
