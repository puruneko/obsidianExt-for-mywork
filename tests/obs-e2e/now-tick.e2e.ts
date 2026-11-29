import { browser, expect } from '@wdio/globals'
import { openFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

// 現在時刻の線（TASK-98。2026-11-29 の要望 R2）: 分の境目にそろえて 1 分ごとに動く。
// カレンダーの cal-now（1 時間 48px。1 分 0.8px）と、ガントの gantt-today の data-now を、
// 70 秒以内に読み直して確かめる。その間、索引の知らせ（onChange）は来ない（索引を読み直さない）。
const SHELF = '案件/社内システム.md'
const CAL_NOW = '.mw-calendar-host [data-testid="cal-now"]'
const GANTT_NOW = '.mw-gantt-host [data-testid="gantt-today"]'

async function runCommand(id: string): Promise<void> {
  await browser.execute((c: string) => {
    ;(window as any).app.commands.executeCommandById(c)
    return null
  }, id)
}

/** 両方の見えている範囲を、一度に読む（カレンダーの線の top・ガントの data-now・ブラウザの今の HH:MM） */
async function readLines(): Promise<{ top: number | null; data: string | null; hhmm: string }> {
  return browser.execute((calSel: string, ganttSel: string) => {
    const w = window as unknown as MwWin
    const cal = w.mwq(calSel) as HTMLElement | null
    const gantt = w.mwq(ganttSel) as HTMLElement | null
    const d = new Date()
    const hhmm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
    return { top: cal ? parseFloat(cal.style.top) : null, data: gantt ? gantt.getAttribute('data-now') : null, hhmm }
  }, CAL_NOW, GANTT_NOW)
}

/**
 * カレンダー（週）を上に、ガント（いまの案件）を下に、両方見えるように開く。
 * 入口はコマンド（ガントは md のカーソルのある案件。カレンダーは分割の下の葉に開く）。
 */
async function openBoth(): Promise<void> {
  await openFile(SHELF)
  await browser.execute(() => {
    const app = (window as any).app
    const ed = app.workspace.activeEditor.editor
    const line = (ed.getValue().split('\n') as string[]).findIndex((l) => l.includes('画面一覧の作成'))
    ed.setCursor({ line, ch: 0 })
    ed.focus()
    return null
  })
  await runCommand('mywork:open-gantt')
  await browser.execute(() => {
    const app = (window as any).app
    // ガントの葉を上下に分け、下の葉にカレンダーを開く（ガントを隠さない）
    const below = app.workspace.getLeaf('split', 'horizontal')
    app.workspace.setActiveLeaf(below, { focus: true })
    return null
  })
  await runCommand('mywork:open-calendar')
  await browser.execute(() => {
    const cal = (window as any).app.workspace.getLeavesOfType('mywork-calendar')[0]
    cal.view.view = 'week'
    cal.view.refresh()
    return null
  })
  await browser.waitUntil(
    async () =>
      browser.execute(() => {
        const w = window as unknown as MwWin
        const c = w.mwq('.mw-calendar-host') as HTMLElement | null
        const g = w.mwq('.mw-gantt-host') as HTMLElement | null
        return (c?.getBoundingClientRect().width ?? 0) > 0 && (g?.getBoundingClientRect().width ?? 0) > 0
      }),
    { timeout: 5000, interval: 100, timeoutMsg: 'カレンダーとガントが両方見えない' },
  )
}

describe('現在時刻の線（TASK-98）', function () {
  this.timeout(180_000)

  before(async () => {
    await installShadowQuery()
  })

  after(async () => {
    await browser.execute(() => {
      const w = window as any
      if (w.__mwTickOff) w.__mwTickOff()
      w.__mwTickOff = null
      w.app.workspace.detachLeavesOfType('mywork-calendar')
      w.app.workspace.detachLeavesOfType('mywork-gantt')
      return null
    })
  })

  it('場面 1: カレンダーとガントを開いて置くと、70 秒以内に、カレンダーの cal-now の top が 0.6〜1.0px 下がり、ガントの data-now がその時の HH:MM と同じになる', async () => {
    await openBoth()
    // 索引の知らせの数を数える（場面 2 で見る）
    await browser.execute(() => {
      const w = window as any
      w.__mwTickCount = 0
      const plugin = w.app.plugins.plugins['mywork']
      w.__mwTickOff = plugin.index.onChange(() => {
        w.__mwTickCount += 1
      })
      return null
    })
    const before = await readLines()
    expect(before.top).not.toBeNull()
    expect(before.data).not.toBeNull()
    await browser.waitUntil(
      async () => {
        const now = await readLines()
        return now.top !== before.top && now.data !== before.data
      },
      { timeout: 70_000, interval: 500, timeoutMsg: '70 秒以内に現在時刻の線が動かない' },
    )
    const after = await readLines()
    const delta = (after.top as number) - (before.top as number)
    console.log(`[線] 線の top の差 ${delta.toFixed(2)}px・data-now ${after.data}・ブラウザの今 ${after.hhmm}`)
    expect(delta).toBeGreaterThanOrEqual(0.6)
    expect(delta).toBeLessThanOrEqual(1.0)
    expect(after.data).toBe(after.hhmm)
  })

  it('場面 2: 場面 1 の間、索引の知らせ（onChange）は 1 回も来ない（1 分ごとの処理は索引を読み直さない・md を書かない）', async () => {
    const count = await browser.execute(() => (window as any).__mwTickCount as number)
    expect(count).toBe(0)
  })
})
