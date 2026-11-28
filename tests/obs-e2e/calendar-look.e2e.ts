import { browser, expect } from '@wdio/globals'
import { writeVaultFile } from './helpers/obsidian-helpers'

// カレンダーの見た目（TASK-32）：Shadow DOM の入れ物の中に描き、Obsidian の CSS を入れない。
// 部品は .workspace-leaf.mod-active の中の .mw-shadow-host の shadowRoot の中にある。
const FILE = 'カレンダーの見た目.md'

async function runCommand(id: string): Promise<void> {
  await browser.execute((c: string) => {
    ;(window as any).app.commands.executeCommandById(c)
    return null
  }, id)
}

async function today(): Promise<string> {
  return browser.execute(() => (window as any).app.plugins.plugins['mywork'].host.getClock().today as string)
}

/** 日付（YYYY-MM-DD）に日数を足す。UTC で計算し、タイムゾーンに依らない */
function addDays(ymd: string, n: number): string {
  const d = new Date(`${ymd}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** 今日を含む週（月曜始まり）の月曜（一番左の列）と日曜（一番右の列）。今日の曜日には依らず、週の並びから求める */
function weekEdges(ymd: string): { mon: string; sun: string } {
  const dow = new Date(`${ymd}T00:00:00Z`).getUTCDay() // 0 が日曜
  const mon = addDays(ymd, -((dow + 6) % 7))
  return { mon, sun: addDays(mon, 6) }
}

/** 日（YYYY-MM-DD）の列にある予定の枠（列の data-date で選ぶ。題は枠が小さいと出ないので使わない）を見える所に出し、その中心の座標を返す */
async function blockCenterOn(date: string): Promise<{ x: number; y: number }> {
  return browser.execute((d: string) => {
    const root = (document.querySelector('.workspace-leaf.mod-active .mw-shadow-host') as HTMLElement).shadowRoot!
    const block = Array.from(root.querySelectorAll<HTMLElement>('[data-testid="cal-block"]')).find(
      (b) => b.closest<HTMLElement>('[data-testid="cal-day"]')?.dataset.date === d,
    )
    if (!block) throw new Error(`${d} の列に予定の枠が出ない`)
    block.scrollIntoView({ block: 'center' })
    const r = block.getBoundingClientRect()
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }
  }, date)
}

/** カレンダーの shadowRoot が出て、.cal-root が描けるまで待つ */
async function waitForShadowCalendar(): Promise<void> {
  await browser.waitUntil(
    async () =>
      browser.execute(() => {
        const host = document.querySelector('.workspace-leaf.mod-active .mw-shadow-host') as HTMLElement | null
        return !!host?.shadowRoot?.querySelector('.cal-root')
      }),
    { timeout: 5000, interval: 200, timeoutMsg: 'カレンダーの .cal-root が Shadow DOM の中に出ない' },
  )
}

describe('カレンダーの見た目（Shadow DOM）', () => {
  before(async () => {
    // 時刻つきの予定は、週の一番左（月曜）と一番右（日曜）に置く。吹き出しは画面の右端に寄せられるので（calendar の Tooltip の位置の決まり）、AC4 は寄らない月曜で、AC5 は右端の日曜で確かめる。今日の曜日には依らない
    const t = await today()
    const { mon, sun } = weekEdges(t)
    await writeVaultFile(FILE, `- [ ] 見た目の確かめ\n  - @実施日時: ${t}\n- [ ] 時刻つきの確かめ\n  - @実施日時: ${mon}T10:00/11:00\n- [ ] 右端の確かめ\n  - @実施日時: ${sun}T10:00/11:00\n`)
    await runCommand('mywork:open-calendar')
    await waitForShadowCalendar()
  })

  it('AC1: .mw-shadow-host に shadow root があり、その中に .cal-root がある', async () => {
    const ok = await browser.execute(() => {
      const host = document.querySelector('.workspace-leaf.mod-active .mw-shadow-host') as HTMLElement | null
      return !!host?.shadowRoot && !!host.shadowRoot.querySelector('.cal-root')
    })
    expect(ok).toBe(true)
  })

  it('AC2: 今日やるのチェックは 16×16px で box-shadow が none、前のボタンの高さは 28px', async () => {
    const m = await browser.execute(() => {
      const root = (document.querySelector('.workspace-leaf.mod-active .mw-shadow-host') as HTMLElement).shadowRoot!
      const check = root.querySelector('[data-testid="cal-check"]') as HTMLElement
      const prev = root.querySelector('[data-testid="cal-prev"]') as HTMLElement
      const r = check.getBoundingClientRect()
      return {
        w: Math.round(r.width),
        h: Math.round(r.height),
        shadow: getComputedStyle(check).boxShadow,
        prevH: Math.round(prev.getBoundingClientRect().height),
      }
    })
    expect(m.w).toBe(16)
    expect(m.h).toBe(16)
    expect(m.shadow).toBe('none')
    expect(m.prevH).toBe(28)
  })

  /** 空いた時間（列）の、画面の上から rate（0〜1）の高さを右クリックし、メニューが出るまで待って、押した位置とメニューの四角を返す。メニューは閉じる */
  async function rightClickAndMeasure(rate: number): Promise<{ x: number; y: number; left: number; top: number; bottom: number }> {
    const pos = await browser.execute((rt: number) => {
      const root = (document.querySelector('.workspace-leaf.mod-active .mw-shadow-host') as HTMLElement).shadowRoot!
      const col = root.querySelector('[data-testid="cal-day"]') as HTMLElement
      col.scrollIntoView({ block: 'center' })
      const r = col.getBoundingClientRect()
      const x = Math.round(r.left + r.width / 2)
      // 列の見えている範囲の中で、画面の上から rate の高さ
      const y = Math.round(Math.min(Math.max(window.innerHeight * rt, r.top + 4), r.bottom - 4))
      col.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: x, clientY: y }))
      return { x, y }
    }, rate)
    await browser.waitUntil(
      async () =>
        browser.execute(() => {
          const root = (document.querySelector('.workspace-leaf.mod-active .mw-shadow-host') as HTMLElement).shadowRoot!
          return !!root.querySelector('[data-testid="cal-menu"]')
        }),
      { timeout: 3000, interval: 100, timeoutMsg: '右クリックのメニューが出ない' },
    )
    const menu = await browser.execute(() => {
      const root = (document.querySelector('.workspace-leaf.mod-active .mw-shadow-host') as HTMLElement).shadowRoot!
      const r = (root.querySelector('[data-testid="cal-menu"]') as HTMLElement).getBoundingClientRect()
      return { left: r.left, top: r.top, bottom: r.bottom }
    })
    await browser.keys(['Escape'])
    return { ...pos, ...menu }
  }

  it('AC3: 空いた時間を右クリックしたメニューが、下に入る位置では左上が（x, y + 2）と、下に入らない位置では左下が（x, y − 2）と 4px 以内', async () => {
    // 列の上のほう（メニューが下に入る位置）：上端が y+2
    const high = await rightClickAndMeasure(0.3)
    expect(Math.abs(high.left - high.x)).toBeLessThanOrEqual(4)
    expect(Math.abs(high.top - (high.y + 2))).toBeLessThanOrEqual(4)
    // 下のほう（メニューが下に入らず上に出る位置）：下端が y−2
    const low = await rightClickAndMeasure(0.9)
    expect(Math.abs(low.left - low.x)).toBeLessThanOrEqual(4)
    expect(Math.abs(low.bottom - (low.y - 2))).toBeLessThanOrEqual(4)
  })

  it('AC4: 予定（月曜の列）に 0.6 秒マウスを置いた吹き出しの左端が、予定の左端と 1px 以内', async () => {
    await waitForShadowCalendar()
    const { mon } = weekEdges(await today())
    const target = await blockCenterOn(mon)
    await browser.action('pointer').move({ x: target.x, y: target.y, origin: 'viewport' }).pause(600).perform()
    await browser.waitUntil(
      async () =>
        browser.execute(() => {
          const root = (document.querySelector('.workspace-leaf.mod-active .mw-shadow-host') as HTMLElement).shadowRoot!
          return !!root.querySelector('[data-testid="cal-tooltip"]')
        }),
      { timeout: 3000, interval: 100, timeoutMsg: '吹き出しが出ない' },
    )
    const edges = await browser.execute((d: string) => {
      const root = (document.querySelector('.workspace-leaf.mod-active .mw-shadow-host') as HTMLElement).shadowRoot!
      const block = Array.from(root.querySelectorAll<HTMLElement>('[data-testid="cal-block"]')).find(
        (b) => b.closest<HTMLElement>('[data-testid="cal-day"]')?.dataset.date === d,
      )!
      const tip = root.querySelector('[data-testid="cal-tooltip"]') as HTMLElement
      return { block: block.getBoundingClientRect().left, tip: tip.getBoundingClientRect().left }
    }, mon)
    expect(Math.abs(edges.tip - edges.block)).toBeLessThanOrEqual(1)
    await browser.action('pointer').move({ x: 0, y: 0, origin: 'viewport' }).perform()
  })

  it('AC5: 右端寄りの日曜の予定に 0.6 秒マウスを置いた吹き出しは、範囲の外に出ず、予定の左にそろうか範囲の右端の 8px 内に寄せられる', async () => {
    await waitForShadowCalendar()
    const { sun } = weekEdges(await today())
    const target = await blockCenterOn(sun)
    await browser.action('pointer').move({ x: target.x, y: target.y, origin: 'viewport' }).pause(600).perform()
    await browser.waitUntil(
      async () =>
        browser.execute(() => {
          const root = (document.querySelector('.workspace-leaf.mod-active .mw-shadow-host') as HTMLElement).shadowRoot!
          return !!root.querySelector('[data-testid="cal-tooltip"]')
        }),
      { timeout: 3000, interval: 100, timeoutMsg: '吹き出しが出ない' },
    )
    const g = await browser.execute((d: string) => {
      const root = (document.querySelector('.workspace-leaf.mod-active .mw-shadow-host') as HTMLElement).shadowRoot!
      const block = Array.from(root.querySelectorAll<HTMLElement>('[data-testid="cal-block"]')).find(
        (b) => b.closest<HTMLElement>('[data-testid="cal-day"]')?.dataset.date === d,
      )!
      const tip = (root.querySelector('[data-testid="cal-tooltip"]') as HTMLElement).getBoundingClientRect()
      const range = (root.querySelector('.cal-root') as HTMLElement).getBoundingClientRect()
      return {
        block: block.getBoundingClientRect().left,
        tipLeft: tip.left,
        tipRight: tip.right,
        rangeLeft: range.left,
        rangeRight: range.right,
        viewport: window.innerWidth,
      }
    }, sun)
    // 範囲の外に出ない（範囲の内、かつ画面の内）
    expect(g.tipLeft).toBeGreaterThanOrEqual(g.rangeLeft)
    expect(g.tipRight).toBeLessThanOrEqual(g.rangeRight)
    expect(g.tipRight).toBeLessThanOrEqual(g.viewport)
    // 予定の左にそろうか、範囲の右端の 8px 内に寄せる（calendar の吹き出しの位置の決まり）
    const aligned = Math.abs(g.tipLeft - g.block) <= 1
    const pushedRight = Math.abs(g.tipRight - (g.rangeRight - 8)) <= 1
    expect(aligned || pushedRight).toBe(true)
    await browser.action('pointer').move({ x: 0, y: 0, origin: 'viewport' }).perform()
  })
})
