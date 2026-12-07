import { browser, expect } from '@wdio/globals'
import { deleteVaultFile, writeVaultFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

// 重なりの「＋n」が、件数 × 日の幅 × 設定（OFF・ON）でどう変わるかを、Obsidian の実機で表にする（M76・TASK-123）。
// 既定（OFF）は、どの件数・幅でも「＋n」が 0 個。ON は、calendar の表（overlap-boundary.test.ts の ON_LIMIT。TASK-55 の後の値）と同じ:
// 日の幅 95px 未満は列の上限 1、96px 以上は 2。並ぶ数 = min(件数, 上限)、「＋n」は隠れた件数（1 個）。
// 幅は窓の幅（browser.setWindowSize）で変える。測るのは今日の日の欄の幅。試験の md は before で書き、after で消す。
// 表は console.log（[calendar-matrix 記録]）に出し、実装メモに写す。

const FILE = '重なりの診断.md'
const ACTIVE = '.workspace-leaf.mod-active'
const COUNTS = [2, 3, 4, 5]
// 日の幅を変える手段: この Chrome は窓の大きさを変える WebDriver のコマンドに対応しない（setWindowSize が使えない）。
// そこで、カレンダーの葉のコンテナの幅（containerEl.style.width）を変える。幅は葉の幅（px）
const WINDOWS = [600, 900, 1200]

/** ON の列の上限（calendar の ON_LIMIT。日の幅 95 以下は 1、96 以上は 2） */
const limitOf = (dayWidth: number): number => (dayWidth < 96 ? 1 : 2)

type Row = { window: number; dayWidth: number; overlapMore: boolean; n: number; blocks: number; more: number; moreText: string }

async function today(): Promise<string> {
  return browser.execute(() => (window as any).app.plugins.plugins['mywork'].host.getClock().today as string)
}

async function runCommand(id: string): Promise<void> {
  await browser.execute((c: string) => {
    ;(window as any).app.commands.executeCommandById(c)
    return null
  }, id)
}

async function showWeek(anchor: string): Promise<void> {
  await browser.execute((a: string) => {
    const leaf = (window as any).app.workspace.getLeavesOfType('mywork-calendar')[0]
    leaf.view.view = 'week'
    leaf.view.anchorDate = a
    leaf.view.refresh()
    return null
  }, anchor)
}

/** カレンダーの葉のコンテナの幅を px で変える（null で元に戻す） */
async function setLeafWidth(px: number | null): Promise<void> {
  await browser.execute((p: number | null) => {
    const leaf = (window as any).app.workspace.getLeavesOfType('mywork-calendar')[0]
    const el = leaf.containerEl as HTMLElement
    el.style.width = p === null ? '' : `${p}px`
    el.style.flex = p === null ? '' : 'none'
    return null
  }, px)
  await browser.pause(300)
}

async function setOverlapMore(v: boolean): Promise<void> {
  await browser.execute(async (x: boolean) => {
    const p = (window as any).app.plugins.plugins['mywork']
    p.settings.calendar.overlapMore = x
    await p.applySettings()
    return null
  }, v)
}

/** 今日の日の欄（時間の欄）の幅と、その中の予定（この md のもの）の数・「＋n」の数と文字 */
async function measure(day: string): Promise<{ dayWidth: number; blocks: number; more: number; moreText: string }> {
  return browser.execute(
    (d: string, file: string) => {
      const w = window as unknown as MwWin
      const dayEl = w.mwq(d) as HTMLElement | null
      if (!dayEl) return { dayWidth: 0, blocks: -1, more: -1, moreText: '' }
      const blocks = Array.from(dayEl.querySelectorAll<HTMLElement>('[data-testid="cal-block"]')).filter((b) =>
        (b.dataset.id ?? '').startsWith(`${file}#`),
      )
      const more = Array.from(dayEl.querySelectorAll<HTMLElement>('[data-testid="cal-overflow"]'))
      return {
        dayWidth: Math.round(dayEl.getBoundingClientRect().width),
        blocks: blocks.length,
        more: more.length,
        moreText: more.map((m) => (m.textContent ?? '').trim()).join(','),
      }
    },
    `${ACTIVE} [data-testid="cal-day"][data-date="${day}"]`,
    FILE,
  )
}

/** n 件（10:00〜11:00 の重なり）の md を書き、その件数の予定が出るまで待ち、測る */
async function run(t: string, winW: number, overlapMore: boolean, n: number, expectedBlocks: (dayWidth: number) => number): Promise<Row> {
  const names = ['一', '二', '三', '四', '五']
  await writeVaultFile(FILE, names.slice(0, n).map((x) => `- [ ] 重なり${x}\n  - @実施日時: ${t}T10:00/11:00\n`).join(''))
  // 描き直しの合図: 並んだ予定 + 「＋n」で隠れた件数の合計が件数と同じになり、並ぶ数が期待どおりになるまで待つ。
  // 届かなければ、その値を表に残す（古い件数の表示を測らない）
  await browser.waitUntil(
    async () => {
      const m = await measure(t)
      const hidden = m.moreText ? Number(m.moreText.replace('＋', '')) : 0
      return m.blocks + hidden === n && m.blocks === expectedBlocks(m.dayWidth)
    },
    { timeout: 8000, interval: 200 },
  ).catch(() => undefined)
  const m = await measure(t)
  return { window: winW, dayWidth: m.dayWidth, overlapMore, n, blocks: m.blocks, more: m.more, moreText: m.moreText }
}

describe('カレンダーの重なり: 件数 × 日の幅 × 設定（TASK-123・表を作る）', () => {
  let t = ''
  let overlapBefore = false

  before(async () => {
    await installShadowQuery()
    await browser.execute(() => {
      ;(window as any).app.workspace.detachLeavesOfType('mywork-calendar')
      return null
    })
    t = await today()
    overlapBefore = await browser.execute(() => (window as any).app.plugins.plugins['mywork'].settings.calendar.overlapMore as boolean)
    await runCommand('mywork:open-calendar')
    await showWeek(t)
    await browser.waitUntil(async () => (await measure(t)).dayWidth > 0, { timeout: 8000, interval: 200, timeoutMsg: '今日の日の欄が出ない' })
  })

  after(async () => {
    await setOverlapMore(overlapBefore)
    await setLeafWidth(null)
    await deleteVaultFile(FILE)
  })

  it('OFF（既定）：件数 2〜5 × 窓の幅 3 通りのどれでも、時間の欄の「＋n」が 0 個（予定は件数ぶん全部並ぶ）', async () => {
    const rows: Row[] = []
    await setOverlapMore(false)
    for (const w of WINDOWS) {
      await setLeafWidth(w)
      for (const n of COUNTS) {
        rows.push(await run(t, w, false, n, () => n))
      }
    }
    console.log('[calendar-matrix 記録] OFF ' + JSON.stringify(rows))
    for (const r of rows) {
      expect(r.more).toBe(0)
      expect(r.blocks).toBe(r.n)
    }
  })

  it('ON：件数 2〜5 × 窓の幅 3 通りで、並ぶ数は min(件数, 上限) と「＋n」（隠れた件数）が calendar の表どおり', async () => {
    const rows: Row[] = []
    await setOverlapMore(true)
    for (const w of WINDOWS) {
      await setLeafWidth(w)
      for (const n of COUNTS) {
        rows.push(await run(t, w, true, n, (dw) => Math.min(n, limitOf(dw))))
      }
    }
    console.log('[calendar-matrix 記録] ON ' + JSON.stringify(rows))
    for (const r of rows) {
      const shown = Math.min(r.n, limitOf(r.dayWidth))
      expect(r.blocks).toBe(shown)
      expect(r.more).toBe(r.n > shown ? 1 : 0)
      if (r.n > shown) expect(r.moreText).toBe(`＋${r.n - shown}`)
    }
  })
})
