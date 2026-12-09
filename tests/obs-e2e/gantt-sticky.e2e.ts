import { browser, expect } from '@wdio/globals'
import { deleteVaultFile, openFile, writeVaultFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

// ガントの sticky（案件・セクションの行が見出しの下に止まる）・今日ボタン・日週月の目盛り・スクロールバーの読み足しの停止を、本物の Obsidian で確かめる（M104・TASK-148）。
// ganttchart の M100・M101 の部品が、Shadow DOM の中・Obsidian の CSS が当たる中で働くことを見る（デモの E2E では分からない所）。
const FILE = 'ガントの確かめ20261209.md'
const HOST = '.mw-gantt-host'
const q = (s: string) => `${HOST} ${s}`

async function today(): Promise<string> {
  return browser.execute(() => (window as any).app.plugins.plugins['mywork'].host.getClock().today as string)
}

function addDays(ymd: string, n: number): string {
  const d = new Date(`${ymd}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

async function open(path: string): Promise<void> {
  await openFile(path)
  await browser.waitUntil(
    async () => browser.execute((p: string) => (window as any).app.workspace.getLeavesOfType('markdown').some((l: any) => l.view.file?.path === p && !!l.view.editor?.getValue), path),
    { timeout: 5000, interval: 100, timeoutMsg: `${path} のエディタが開かない` },
  )
}

async function openGantt(): Promise<void> {
  const visible = () => browser.execute(() => (((window as unknown as MwWin).mwq('.mw-gantt-host') as HTMLElement | null)?.getBoundingClientRect().width ?? 0) > 0)
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await browser.execute(() => {
      ;(window as any).app.commands.executeCommandById('mywork:open-gantt')
      return null
    })
    try {
      await browser.waitUntil(visible, { timeout: 1500, interval: 100 })
      await browser.pause(400)
      if (await visible()) return
    } catch {
      // もう一度
    }
  }
  throw new Error('ガントが前に出ない')
}

async function closeGantt(): Promise<void> {
  await browser.execute(() => {
    ;(window as any).app.workspace.detachLeavesOfType('mywork-gantt')
    return null
  })
}

async function pickScope(item: 'vault' | 'file' | 'project'): Promise<void> {
  await browser.execute(() => {
    const host = document.querySelector('.mw-gantt-host .mw-scope-host') as HTMLElement
    ;(host.shadowRoot!.querySelector('[data-testid="mw-scope-button"]') as HTMLElement).click()
    return null
  })
  await browser.waitUntil(
    async () => browser.execute(() => !!(document.querySelector('.mw-gantt-host .mw-scope-host') as HTMLElement).shadowRoot!.querySelector('[data-testid="mw-scope-menu"]')),
    { timeout: 3000, interval: 100, timeoutMsg: '「対象」のメニューが開かない' },
  )
  await browser.execute((i: string) => {
    const root = (document.querySelector('.mw-gantt-host .mw-scope-host') as HTMLElement).shadowRoot!
    ;(root.querySelector(`[data-testid="mw-scope-item"][data-id="${i}"]`) as HTMLElement).click()
    return null
  }, item)
}

async function resetScope(): Promise<void> {
  await browser.execute(() => {
    ;(window as any).app.plugins.plugins['mywork'].memory.set('gantt.scope', { type: 'project' })
    return null
  })
}

/** ツリーの行（data-id の行）の { top, bottom, id } を、上から順に */
async function treeRows(): Promise<{ id: string; title: string; top: number; bottom: number; sticky: boolean }[]> {
  return browser.execute((host: string) => {
    const w = window as unknown as MwWin
    return w.mwqa(`${host} [data-testid="gantt-tree-row"]`).map((e) => {
      const r = (e as HTMLElement).getBoundingClientRect()
      return {
        id: (e as HTMLElement).dataset.id ?? '',
        title: (e.querySelector('[data-testid="gantt-tree-title"]')?.textContent ?? '').trim(),
        top: Math.round(r.top * 10) / 10,
        bottom: Math.round(r.bottom * 10) / 10,
        sticky: !!e.closest('[data-testid="gantt-sticky-head"]'),
      }
    })
  }, HOST)
}

async function headerBottom(): Promise<number> {
  return browser.execute((host: string) => {
    const el = (window as unknown as MwWin).mwq(`${host} .gantt-tree-header`) as HTMLElement
    return Math.round(el.getBoundingClientRect().bottom * 10) / 10
  }, HOST)
}

async function scrollBodyTo(top: number): Promise<void> {
  await browser.execute((host: string, t: number) => {
    const body = (window as unknown as MwWin).mwq(`${host} .gantt-body`) as HTMLElement
    body.scrollTop = t
    return null
  }, HOST, top)
  await browser.pause(300)
}

/** タスクの行の本体上の位置（offsetTop。スクロールの入れ物の中の位置） */
async function rowOffset(title: string): Promise<number> {
  return browser.execute((host: string, t: string) => {
    const w = window as unknown as MwWin
    const body = w.mwq(`${host} .gantt-body`) as HTMLElement
    const row = w.mwqa(`${host} [data-testid="gantt-tree-row"]`).find((e) => (e.querySelector('[data-testid="gantt-tree-title"]')?.textContent ?? '').trim() === t && !e.closest('[data-testid="gantt-sticky-head"]')) as HTMLElement
    const b = body.getBoundingClientRect()
    const r = row.getBoundingClientRect()
    return Math.round(r.top - b.top + body.scrollTop)
  }, HOST, title)
}

let rowH = 24

describe('ガントの sticky・今日ボタン・日週月・読み足しの停止（Obsidian の実機。M104・TASK-148）', function () {
  this.timeout(180_000)

  before(async () => {
    await installShadowQuery()
    await closeGantt()
    // 窓の大きさは変えられない（Electron は getWindowSize 未対応）。縦にスクロールできるよう、各セクションに 20 個のタスクを置く
    const t = await today()
    const t3 = addDays(t, 3)
    const task = (name: string) => `- [ ] ${name}\n  - @想定期間: ${t}/${t3}\n`
    const tasks = (prefix: string) => Array.from({ length: 20 }, (_, i) => task(`${prefix}のタスク ${i + 1}`)).join('')
    await writeVaultFile(FILE, `# 確かめ案件\n## 前の段\n${tasks('前の段')}## 後の段\n${tasks('後の段')}`)
    await open(FILE)
    await openGantt()
    await pickScope('file')
    await browser.waitUntil(async () => (await treeRows()).some((r) => r.title === '後の段'), { timeout: 5000, interval: 100, timeoutMsg: 'セクションの行がツリーに出ない' })
    const rows = await treeRows()
    rowH = Math.round(rows[1].top - rows[0].top)
  })

  after(async () => {
    await closeGantt()
    await resetScope()
    await deleteVaultFile(FILE)
  })

  describe('sticky（モック 30）', () => {
    it('実機 AC1: 前の段の 6 つ目のタスクが上の端に来るまで縦に動かすと、案件の行とセクション「前の段」の行が見出しの直下に重なって止まる', async () => {
      const off = await rowOffset('前の段のタスク 6')
      await scrollBodyTo(off)
      const rows = await treeRows()
      const head = await headerBottom()
      const project = rows.find((r) => r.title === '確かめ案件' && r.sticky)
      const section = rows.find((r) => r.title === '前の段' && r.sticky)
      expect(project).toBeDefined()
      expect(section).toBeDefined()
      expect(Math.abs(project!.top - head)).toBeLessThanOrEqual(1)
      expect(Math.abs(section!.top - (head + rowH))).toBeLessThanOrEqual(1)
    })

    it('実機 AC3: 止まっている行の背景は不透明で、下を通るタスク行の文字が透けない', async () => {
      const bg = await browser.execute((host: string) => {
        const el = (window as unknown as MwWin).mwq(`${host} [data-testid="gantt-sticky-head"]`) as HTMLElement
        return getComputedStyle(el).backgroundColor
      }, HOST)
      expect(bg).not.toBe('rgba(0, 0, 0, 0)')
      expect(bg).not.toBe('transparent')
    })

    it('実機 AC4: タスクの行は止まらない（動かしたあと、最初のタスクの行は見出しより上へ出ている）', async () => {
      const rows = await treeRows()
      const head = await headerBottom()
      const first = rows.find((r) => r.title === '前の段のタスク 1' && !r.sticky)
      expect(first).toBeDefined()
      expect(first!.top).toBeLessThan(head)
    })

    it('実機 AC2: 次のセクション「後の段」まで動かすと、「前の段」は押し上げられて見出しの下に残らず、「後の段」が案件の 1 行下に止まる', async () => {
      const off = await rowOffset('後の段のタスク 6')
      await scrollBodyTo(off)
      const rows = await treeRows()
      const head = await headerBottom()
      const stuck = rows.filter((r) => r.sticky)
      expect(stuck.some((r) => r.title === '前の段' && Math.abs(r.top - (head + rowH)) <= 1)).toBe(false)
      const next = stuck.find((r) => r.title === '後の段')
      expect(next).toBeDefined()
      expect(Math.abs(next!.top - (head + rowH))).toBeLessThanOrEqual(1)
      await scrollBodyTo(0)
    })
  })

  describe('今日ボタン（モック 31）', () => {
    it('実機 AC5・AC6: 「今日」のボタンがあり、右へ 1500px 動かして押すと、今日の線が見えている幅の中央（±1 マス）に戻る。縦のスクロール量は変わらない', async () => {
      const hasButton = await browser.execute((host: string) => !!(window as unknown as MwWin).mwq(`${host} [data-testid="gantt-today-button"]`), HOST)
      expect(hasButton).toBe(true)
      await scrollBodyTo(120)
      const info = await browser.execute((host: string) => {
        const body = (window as unknown as MwWin).mwq(`${host} .gantt-body`) as HTMLElement
        body.scrollLeft = body.scrollLeft + 1500
        return { top: body.scrollTop, left: body.scrollLeft }
      }, HOST)
      await browser.pause(400)
      await browser.execute((host: string) => {
        ;((window as unknown as MwWin).mwq(`${host} [data-testid="gantt-today-button"]`) as HTMLElement).click()
        return null
      }, HOST)
      await browser.pause(600)
      const after = await browser.execute((host: string) => {
        const w = window as unknown as MwWin
        const body = w.mwq(`${host} .gantt-body`) as HTMLElement
        const line = w.mwq(`${host} [data-testid="gantt-today"]`) as HTMLElement | null
        const cell = w.mwq(`${host} [data-testid="gantt-grid-cell"]`) as HTMLElement | null
        const b = body.getBoundingClientRect()
        // 時間の軸の見えている幅の中央（ツリーの右端から、入れ物の右端まで）
        const treeRight = (w.mwq(`${host} .gantt-tree-header`) as HTMLElement).getBoundingClientRect().right
        const paneMid = (treeRight + b.right) / 2
        const l = line?.getBoundingClientRect()
        return { top: body.scrollTop, mid: l ? l.left + l.width / 2 - paneMid : null, cellW: cell?.getBoundingClientRect().width ?? 0 }
      }, HOST)
      expect(after.mid).not.toBeNull()
      expect(Math.abs(after.mid as number)).toBeLessThanOrEqual(Math.max(after.cellW, 1) + 1)
      expect(after.top).toBe(info.top)
      await scrollBodyTo(0)
    })
  })

  describe('日・週・月の目盛り（モック 33）', () => {
    const CONTROL = ''
    const level = () => browser.execute((host: string) => ((window as unknown as MwWin).mwq(`${host} [data-testid="gantt-grid"]`) as HTMLElement | null)?.dataset.level ?? '', HOST)
    const cellWidth = () =>
      browser.execute((host: string) => ((window as unknown as MwWin).mwq(`${host} [data-testid="gantt-grid-cell"]`) as HTMLElement | null)?.getBoundingClientRect().width ?? 0, HOST)
    const rulerTexts = () =>
      browser.execute((host: string) => (window as unknown as MwWin).mwqa(`${host} [data-testid="gantt-ruler-group"]`).map((e) => (e.textContent ?? '').trim()), HOST)
    /** Control を押したまま、時間の軸の上でホイールを 1 回（deltaY が正で縮め、負で広げる） */
    async function ctrlWheel(deltaY: number): Promise<void> {
      const p = await browser.execute((host: string) => {
        const g = (window as unknown as MwWin).mwq(`${host} [data-testid="gantt-grid"]`) as HTMLElement
        const r = g.getBoundingClientRect()
        const b = (window as unknown as MwWin).mwq(`${host} .gantt-body`) as HTMLElement
        const br = b.getBoundingClientRect()
        return { x: Math.round(Math.max(r.left, br.left + br.width * 0.7)), y: Math.round(br.top + 120) }
      }, HOST)
      await browser.performActions([
        { type: 'key', id: 'keyboard', actions: [{ type: 'keyDown', value: CONTROL }, { type: 'pause', duration: 0 }, { type: 'pause', duration: 0 }, { type: 'keyUp', value: CONTROL }] },
        { type: 'wheel', id: 'wheel', actions: [{ type: 'pause', duration: 0 }, { type: 'scroll', x: p.x, y: p.y, deltaX: 0, deltaY, origin: 'viewport' }, { type: 'pause', duration: 0 }, { type: 'pause', duration: 0 }] },
      ])
      await browser.releaseActions()
      await browser.pause(120)
    }

    it('実機 AC7: Ctrl＋ホイールで縮めると、2 段目が週 → 月に変わる。もっと縮めても 3px より縮まない。広げると日に戻る', async () => {
      const w0 = await cellWidth()
      const l0 = await level()
      let seenWeek = false
      let seenMonth = false
      for (let i = 0; i < 60 && !seenMonth; i += 1) {
        await ctrlWheel(100)
        const l = await level()
        if (l === 'week') seenWeek = true
        if (l === 'month') seenMonth = true
      }
      console.log(`[TASK-148 AC7] 最初 ${l0}・幅 ${w0}px → 週 ${seenWeek}・月 ${seenMonth}・今 ${await level()}・幅 ${await cellWidth()}px`)
      expect(seenWeek || seenMonth).toBe(true)
      expect(seenMonth).toBe(true)
      for (let i = 0; i < 20; i += 1) await ctrlWheel(100)
      expect(await cellWidth()).toBeGreaterThanOrEqual(3 - 0.01)
      // 広げると日に戻る
      for (let i = 0; i < 120 && (await level()) !== 'day'; i += 1) await ctrlWheel(-100)
      expect(await level()).toBe('day')
    })

    it('実機 AC8: 週のセルを押すと、操作の行に「…の週」が出て、もう一度押すと消える', async () => {
      // 週の段が出るまで縮める
      for (let i = 0; i < 60 && (await level()) === 'day'; i += 1) await ctrlWheel(100)
      const cell = await browser.execute((host: string) => {
        const w = window as unknown as MwWin
        const body = (w.mwq(`${host} .gantt-body`) as HTMLElement).getBoundingClientRect()
        const treeRight = (w.mwq(`${host} .gantt-tree-header`) as HTMLElement).getBoundingClientRect().right
        // 見えている幅の中に全部入っている、いちばん左の週のセル（端で切れたセルは避ける）
        const g = (w.mwqa(`${host} [data-testid="gantt-ruler-group"]`) as HTMLElement[]).find((e) => {
          const r = e.getBoundingClientRect()
          return r.left > treeRight + 4 && r.right < body.right - 4
        })
        if (!g) return null
        const r = g.getBoundingClientRect()
        return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }
      }, HOST)
      expect(cell).not.toBeNull()
      const note = () => browser.execute((host: string) => ((window as unknown as MwWin).mwq(`${host} [data-testid="gantt-hl-label"]`)?.textContent ?? '').trim(), HOST)
      await browser.action('pointer', { parameters: { pointerType: 'mouse' } }).move(cell!).down().up().perform()
      await browser.pause(300)
      const shown = await note()
      console.log(`[TASK-148 AC8] 押したあとの文字: ${JSON.stringify(shown)}`)
      expect(shown).toMatch(/[週月]/)
      await browser.action('pointer', { parameters: { pointerType: 'mouse' } }).move(cell!).down().up().perform()
      await browser.pause(300)
      expect(await note()).toBe('ハイライト：なし')
      for (let i = 0; i < 120 && (await level()) !== 'day'; i += 1) await ctrlWheel(-100)
    })
  })

  describe('スクロールバーの読み足しの停止（モック 32）', () => {
    it('実機 AC9: .gantt-body そのものへの pointerdown のあと右端へ動かしても、範囲が変わらず、pointerup のあとに 1 回だけ足される', async () => {
      const range = () =>
        browser.execute((host: string) => {
          const cells = (window as unknown as MwWin).mwqa(`${host} [data-testid="gantt-grid-cell"]`) as HTMLElement[]
          return { first: cells[0]?.dataset.start ?? '', last: cells[cells.length - 1]?.dataset.start ?? '', n: cells.length }
        }, HOST)
      const before = await range()
      await browser.execute((host: string) => {
        const body = (window as unknown as MwWin).mwq(`${host} .gantt-body`) as HTMLElement
        body.dispatchEvent(new PointerEvent('pointerdown', { button: 0, bubbles: true }))
        body.scrollLeft = body.scrollWidth
        return null
      }, HOST)
      await browser.pause(400)
      const during = await range()
      expect(during).toEqual(before)
      await browser.execute(() => {
        window.dispatchEvent(new PointerEvent('pointerup'))
        return null
      })
      await browser.pause(600)
      const after = await range()
      // 右に足される（末尾の日が先へ進む）。足すときに左を捨てることがあるので、セル数でなく末尾の日で見る
      expect(after.last > before.last).toBe(true)
      await browser.execute((host: string) => {
        ;((window as unknown as MwWin).mwq(`${host} [data-testid="gantt-today-button"]`) as HTMLElement).click()
        return null
      }, HOST)
      await browser.pause(400)
    })
  })
})
