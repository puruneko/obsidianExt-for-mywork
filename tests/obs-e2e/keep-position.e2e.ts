import { browser, expect } from '@wdio/globals'
import { deleteVaultFile, openFile, readVaultFile, writeVaultFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

// 4 つのビューは、md が変わっても作り直さず、中身だけを差し替える（TASK-47・T6）。
// スクロール・開いた案件・入れ物の要素（.mw-shadow-host）が、md に 1 行足す前と後で同じであることを確かめる。

const LONG = '案件/位置試験.md'

before(async () => {
  await installShadowQuery()
  // タスクが 30 行以上ある案件（想定期間を日ごとにずらし、ガントの横が長くなるようにする）
  const lines = ['# 位置試験の案件', '- @期限: 2027-03-31', '- @優先度: 2', '', '## タスク']
  for (let i = 0; i < 36; i += 1) {
    const d = String(1 + (i % 28)).padStart(2, '0')
    lines.push(`- [ ] 試験タスク ${i + 1}`, `  - @想定期間: 2026-11-${d}/2026-12-${d}`)
  }
  await writeVaultFile(LONG, `${lines.join('\n')}\n`)
  // 索引の変わった回数を数える（ビューの登録より後に登録するので、数えたときには、ビューの差し替えが済んでいる）
  await browser.execute(() => {
    const w = window as any
    w.__mwChanges = 0
    w.app.plugins.plugins['mywork'].index.onChange(() => (w.__mwChanges += 1))
    return null
  })
})

after(async () => {
  await deleteVaultFile(LONG)
})

async function changes(): Promise<number> {
  return browser.execute(() => (window as any).__mwChanges as number)
}

async function today(): Promise<string> {
  return browser.execute(() => (window as any).app.plugins.plugins['mywork'].host.getClock().today as string)
}

/** 位置試験の md の最後に 1 行足し、索引が変わる（ビューが差し替わる）まで待つ */
async function appendLine(extra: string): Promise<void> {
  const before = await changes()
  const text = (await readVaultFile(LONG)) ?? ''
  await writeVaultFile(LONG, `${text}${extra}\n`)
  await browser.waitUntil(async () => (await changes()) > before, { timeout: 8000, interval: 100, timeoutMsg: '索引が変わらない' })
}

async function openView(command: string, type: string, hostClass: string): Promise<void> {
  await browser.execute((c: string) => {
    ;(window as any).app.commands.executeCommandById(c)
    return null
  }, command)
  await browser.waitUntil(
    async () =>
      browser.execute(
        (t: string, h: string) =>
          (window as any).app.workspace.getLeavesOfType(t).length > 0 &&
          !!(document.querySelector(`.${h} .mw-shadow-host`) as HTMLElement | null)?.shadowRoot?.firstElementChild,
        type,
        hostClass,
      ),
    { timeout: 8000, interval: 100, timeoutMsg: `${type} が開かない` },
  )
}

async function closeView(type: string): Promise<void> {
  await browser.execute((t: string) => {
    ;(window as any).app.workspace.detachLeavesOfType(t)
    return null
  }, type)
}

/** ビューの入れ物（.mw-shadow-host）に印を付ける。差し替えのあとも同じ要素なら、印が残る */
async function markHost(hostClass: string): Promise<void> {
  await browser.execute((h: string) => {
    ;((document.querySelector(`.${h} .mw-shadow-host`) as HTMLElement).dataset as DOMStringMap).mark = 'keep'
    return null
  }, hostClass)
}

async function hostMarked(hostClass: string): Promise<boolean> {
  return browser.execute((h: string) => (document.querySelector(`.${h} .mw-shadow-host`) as HTMLElement | null)?.dataset.mark === 'keep', hostClass)
}

/** Shadow DOM の中の要素（sel）を、縦・横にスクロールし、実際に動いた位置を返す */
async function scrollTo(sel: string, left: number, top: number): Promise<{ left: number; top: number }> {
  return browser.execute(
    (s: string, l: number, t: number) => {
      const el = (window as unknown as MwWin).mwq(s) as HTMLElement
      el.scrollLeft = l
      el.scrollTop = t
      return { left: Math.round(el.scrollLeft), top: Math.round(el.scrollTop) }
    },
    sel,
    left,
    top,
  )
}

async function scrollOf(sel: string): Promise<{ left: number; top: number }> {
  return browser.execute((s: string) => {
    const el = (window as unknown as MwWin).mwq(s) as HTMLElement
    return { left: Math.round(el.scrollLeft), top: Math.round(el.scrollTop) }
  }, sel)
}

/** 描画を 2 フレーム待つ（スクロールのあとの範囲の足しなどが済むまで。固定の時間は待たない） */
async function nextFrames(): Promise<void> {
  await browser.executeAsync((done: () => void) => {
    requestAnimationFrame(() => requestAnimationFrame(() => done()))
  })
}

/** ガントの、見えている範囲のいちばん左のマス（gantt-grid-cell）の data-start */
async function ganttLeftCell(): Promise<string> {
  return browser.execute(() => {
    const w = window as unknown as MwWin
    const body = w.mwq('.mw-gantt-host .gantt-body') as HTMLElement
    const bodyLeft = body.getBoundingClientRect().left
    let best: { left: number; start: string } | null = null
    for (const c of w.mwqa('.mw-gantt-host [data-testid="gantt-grid-cell"]')) {
      const r = c.getBoundingClientRect()
      if (r.right <= bodyLeft || r.width === 0) continue
      if (!best || r.left < best.left) best = { left: r.left, start: (c as HTMLElement).dataset.start ?? '' }
    }
    return best?.start ?? ''
  })
}

function near(a: number, b: number): boolean {
  return Math.abs(a - b) <= 2
}

describe('4 つのビューは、md が変わっても位置を保つ（TASK-47）', () => {
  it('AC3・AC5: ガント：横・縦のスクロールが変わらず、新しい行が出て、入れ物は同じ要素', async () => {
    await openFile(LONG)
    await browser.execute(() => {
      const editor = (window as any).app.workspace.activeEditor.editor
      editor.setCursor({ line: 6, ch: 0 })
      return null
    })
    await openView('mywork:open-gantt', 'mywork-gantt', 'mw-gantt-host')
    await browser.waitUntil(async () => ((await browser.execute(() => (window as unknown as MwWin).mwqa('.mw-gantt-host [data-testid="gantt-row"]').length)) as number) >= 30, {
      timeout: 8000,
      interval: 100,
      timeoutMsg: 'ガントの行が出ない',
    })
    // 今の位置から横に 300px・縦に 100px 動かす。ganttchart の M14（左右の無限スクロール）は、端に近づくと範囲を足し、
    // そのぶん scrollLeft の px が変わるので、px ではなく「見えている左端のマスの日時」と scrollTop で比べる
    const start = await scrollOf('.mw-gantt-host .gantt-body')
    await scrollTo('.mw-gantt-host .gantt-body', start.left + 300, 100)
    await nextFrames()
    const moved = await scrollOf('.mw-gantt-host .gantt-body')
    expect(moved.top).toBeGreaterThan(0)
    const leftCell = await ganttLeftCell()
    expect(leftCell).not.toBe('')
    await markHost('mw-gantt-host')
    await appendLine('- [ ] 足した行')
    await browser.waitUntil(
      async () => browser.execute(() => (window as unknown as MwWin).mwqa('.mw-gantt-host [data-testid="gantt-row"]').some((e) => (e.textContent ?? '').includes('足した行'))),
      { timeout: 5000, interval: 100, timeoutMsg: '足した行がツリーに出ない' },
    )
    await nextFrames()
    const after = await scrollOf('.mw-gantt-host .gantt-body')
    // 見えている左端の日時は同じ・縦は 2px 以内
    expect(await ganttLeftCell()).toBe(leftCell)
    expect(near(after.top, moved.top)).toBe(true)
    expect(await hostMarked('mw-gantt-host')).toBe(true)
    await closeView('mywork-gantt')
  })

  it('AC4・AC5: カレンダー（週）：縦のスクロールが変わらず、入れ物は同じ要素', async () => {
    await openView('mywork:open-calendar', 'mywork-calendar', 'mw-calendar-host')
    const moved = await scrollTo('.mw-calendar-host .cal-scroll', 0, 240)
    expect(moved.top).toBeGreaterThan(0)
    await markHost('mw-calendar-host')
    const d = await today()
    await appendLine(`- [ ] カレンダーに足した行\n  - @実施日時: ${d}T09:00/09:30`)
    const after = await scrollOf('.mw-calendar-host .cal-scroll')
    expect(near(after.top, moved.top)).toBe(true)
    expect(await hostMarked('mw-calendar-host')).toBe(true)
    await closeView('mywork-calendar')
  })

  it('AC4・AC5: ダッシュボード（案件のタブ）：開いた案件が、開いたままで、入れ物は同じ要素', async () => {
    await browser.execute(() => {
      ;(window as any).app.plugins.plugins['mywork'].memory.set('db.tab', 'board')
      return null
    })
    await openView('mywork:open-dashboard', 'mywork-dashboard', 'mw-dashboard-host')
    const toggles = '.mw-dashboard-host .db-toggle'
    await browser.waitUntil(async () => ((await browser.execute((s: string) => (window as unknown as MwWin).mwqa(s).length, toggles)) as number) >= 2, {
      timeout: 8000,
      interval: 100,
      timeoutMsg: '案件が 2 つ出ない',
    })
    // 閉じている案件（三角が aria-expanded=false）の最初のものを開く。優先度のある案件は既定で開くので、その三角を押すと閉じてしまう
    const closedIdx = await browser.execute((s: string) => (window as unknown as MwWin).mwqa(s).findIndex((e) => e.getAttribute('aria-expanded') === 'false'), toggles)
    expect(closedIdx).toBeGreaterThanOrEqual(0)
    await browser.execute(
      (s: string, i: number) => {
        ;((window as unknown as MwWin).mwqa(s)[i] as HTMLElement).click()
        return null
      },
      toggles,
      closedIdx,
    )
    const expanded = () =>
      browser.execute((s: string, i: number) => (window as unknown as MwWin).mwqa(s)[i]?.getAttribute('aria-expanded'), toggles, closedIdx)
    await browser.waitUntil(async () => (await expanded()) === 'true', { timeout: 3000, interval: 100, timeoutMsg: '閉じていた案件が開かない' })
    await markHost('mw-dashboard-host')
    await appendLine('- [ ] ダッシュボードに足した行')
    expect(await expanded()).toBe('true')
    expect(await hostMarked('mw-dashboard-host')).toBe(true)
    await closeView('mywork-dashboard')
  })

  it('AC4・AC5: カンバン：横のスクロールが変わらず、入れ物は同じ要素', async () => {
    await openView('mywork:open-kanban', 'mywork-kanban', 'mw-kanban-host')
    // 横に動かせる幅があるか（レーンの幅の合計が、見える幅より広いか）。狭い画面でも動かせるよう、動いた位置を基準にする
    const moved = await scrollTo('.mw-kanban-host .kanban-root', 200, 0)
    expect(moved.left).toBeGreaterThan(0)
    await markHost('mw-kanban-host')
    await appendLine('- [ ] カンバンに足した行')
    const after = await scrollOf('.mw-kanban-host .kanban-root')
    expect(near(after.left, moved.left)).toBe(true)
    expect(await hostMarked('mw-kanban-host')).toBe(true)
    await closeView('mywork-kanban')
  })
})
