import { browser, expect } from '@wdio/globals'
import { openFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

// ガントの Alt＋ホイール（横）・Shift＋ホイール（縦）とハイライト（ganttchart M46・M50。TASK-105）を、本物の Obsidian で確かめる。
// 修飾キーとホイールは WebDriver の performActions で送る。キーの押下とホイールを同じ tick にそろえ、ホイールの時に修飾キーが押されているようにする
// （browser.keys は押したままにできないため）。Alt・Shift は WebDriver のキー値（・）。
const SHELF = '案件/社内システム.md'
const ALT = ''
const SHIFT = ''

// 行の数（9 行）は、見出し「タスク」を隠す設定で数える（gantt.e2e・gantt-special.e2e と同じ）。元の値を覚えて戻す
let hiddenBefore: string[] = []

before(async () => {
  await installShadowQuery()
  hiddenBefore = await browser.execute(async () => {
    const p = (window as any).app.plugins.plugins['mywork']
    const original = [...p.settings.parser.hiddenHeadings] as string[]
    p.settings.parser.hiddenHeadings = ['タスク']
    p.settings.gantt.showFileRows = true
    p.settings.gantt.showSpecialProjects = false
    await p.applySettings()
    return original
  })
})

after(async () => {
  await browser.execute(async (original: string[]) => {
    const p = (window as any).app.plugins.plugins['mywork']
    p.settings.parser.hiddenHeadings = original
    p.memory.set('gantt.scope', { type: 'project' })
    await p.applySettings()
    return null
  }, hiddenBefore)
})

afterEach(async () => {
  await browser.keys(['Escape'])
})

async function open(path: string): Promise<void> {
  await openFile(path)
  await browser.waitUntil(
    async () =>
      browser.execute(
        (p: string) => (window as any).app.workspace.getLeavesOfType('markdown').some((l: any) => l.view.file?.path === p && !!l.view.editor?.getValue),
        path,
      ),
    { timeout: 5000, interval: 100, timeoutMsg: `${path} のエディタが開かない` },
  )
}

async function cursorTo(text: string): Promise<void> {
  await browser.execute((t: string) => {
    const editor = (window as any).app.workspace.activeEditor.editor
    const line = (editor.getValue().split('\n') as string[]).findIndex((l) => l.includes(t))
    editor.setCursor({ line, ch: 0 })
    editor.focus()
    return null
  }, text)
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

async function rowIds(): Promise<string[]> {
  return browser.execute(() => (window as unknown as MwWin).mwqa('.mw-gantt-host [data-testid="gantt-row"]').map((e) => (e as HTMLElement).dataset.id ?? ''))
}

async function waitRows(n: number): Promise<void> {
  await browser.waitUntil(async () => (await rowIds()).length === n, { timeout: 5000, interval: 100, timeoutMsg: `ガントの行が ${n} 個にならない` })
}

async function idOf(path: string, title: string): Promise<string> {
  const line = await browser.execute((p: string, t: string) => {
    const leaf = (window as any).app.workspace.getLeavesOfType('markdown').find((l: any) => l.view.file?.path === p)
    const text = (leaf ? leaf.view.editor.getValue() : '') as string
    return text.split('\n').findIndex((l) => l.includes(t))
  }, path, title)
  return `${path}#${line}`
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

/** 準備：案件/社内システム.md の「画面一覧の作成」にカーソルを置いて、いまの案件のガント（9 行）を開く */
async function prepare(): Promise<void> {
  // 前の場面が途中で落ちても、残ったガントを閉じてから始める（前の場面の範囲・高さを持ち越さない）
  await closeGantt()
  await browser.execute(() => {
    ;(window as any).app.plugins.plugins['mywork'].memory.set('gantt.scope', { type: 'project' })
    return null
  })
  await open(SHELF)
  await cursorTo('画面一覧の作成')
  await openGantt()
  await waitRows(9)
}

/** ガントの本体（横と縦に動く入れ物 .gantt-body）の真ん中の点（ビューポートの座標） */
async function bodyCenter(): Promise<{ x: number; y: number }> {
  return browser.execute(() => {
    const el = (window as unknown as MwWin).mwq('.mw-gantt-host .gantt-body') as HTMLElement
    el.scrollIntoView({ block: 'nearest' })
    const r = el.getBoundingClientRect()
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }
  })
}

const scrollPos = () =>
  browser.execute(() => {
    const el = (window as unknown as MwWin).mwq('.mw-gantt-host .gantt-body') as HTMLElement
    return { left: el.scrollLeft, top: el.scrollTop, scrollable: el.scrollHeight > el.clientHeight }
  })

/** 左端に見えている日（ツリーの右端の x を含むマスの data-start の日付） */
const leftStart = () =>
  browser.execute(() => {
    const w = window as unknown as MwWin
    const tree = w.mwq('.mw-gantt-host .gantt-tree') as HTMLElement | null
    const x = (tree ? tree.getBoundingClientRect().right : 0) + 0.5
    for (const c of w.mwqa('.mw-gantt-host [data-testid="gantt-grid-cell"]') as HTMLElement[]) {
      const r = c.getBoundingClientRect()
      if (r.left <= x && x < r.right) return (c.dataset.start ?? '').slice(0, 10)
    }
    return ''
  })

/** 2 つの日付の差（日） */
const dayDiff = (a: string, b: string) => (Date.parse(a) - Date.parse(b)) / 86400000

/**
 * 修飾キーを押したままホイールを 1 回回す。キーの押下（tick 0）と、ホイール（tick 1）を同じ tick にそろえ、
 * keyUp は最後の tick。ホイールの時に修飾キーが押されていることを、ブラウザの wheel イベントの altKey・shiftKey で作る。
 */
async function wheelWithKey(key: string, deltaX: number, deltaY: number, x: number, y: number): Promise<void> {
  await browser.performActions([
    {
      type: 'key',
      id: 'keyboard',
      actions: [{ type: 'keyDown', value: key }, { type: 'pause', duration: 0 }, { type: 'pause', duration: 0 }, { type: 'keyUp', value: key }],
    },
    {
      type: 'wheel',
      id: 'wheel',
      actions: [{ type: 'pause', duration: 0 }, { type: 'scroll', x, y, deltaX, deltaY, origin: 'viewport' }, { type: 'pause', duration: 0 }, { type: 'pause', duration: 0 }],
    },
  ])
  await browser.releaseActions()
}

/** 目盛りの 2 行目（日）のセルのうち、見えていて今日を含むもの（なければ見えている最初のセル）の真ん中の点と、その data-start */
async function visibleRulerCell(): Promise<{ x: number; y: number; start: string } | null> {
  return browser.execute(() => {
    const w = window as unknown as MwWin
    const treeRight = ((w.mwq('.mw-gantt-host .gantt-tree') as HTMLElement | null)?.getBoundingClientRect().right ?? 0) + 5
    const today: string = (window as any).app.plugins.plugins['mywork'].host.getClock().today
    const cells = (w.mwqa('.mw-gantt-host .gantt-ruler-cell') as HTMLElement[]).filter((c) => {
      const r = c.getBoundingClientRect()
      const cx = r.left + r.width / 2
      return cx > treeRight && cx < window.innerWidth - 5
    })
    const pick = cells.find((c) => (c.dataset.start ?? '').startsWith(today)) ?? cells[0]
    if (!pick) return null
    const r = pick.getBoundingClientRect()
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2), start: pick.dataset.start ?? '' }
  })
}

async function clickAt(p: { x: number; y: number }): Promise<void> {
  await browser.action('pointer', { parameters: { pointerType: 'mouse' } }).move({ x: p.x, y: p.y }).down().up().perform()
}

/** ガントの中の要素（Shadow DOM の中）を、ポインタで押す */
async function clickGantt(sel: string): Promise<void> {
  const p = await browser.execute((s: string) => {
    const el = (window as unknown as MwWin).mwq(s) as HTMLElement | null
    if (!el) throw new Error(`押す要素がない: ${s}`)
    el.scrollIntoView({ block: 'nearest' })
    const r = el.getBoundingClientRect()
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }
  }, sel)
  await clickAt(p)
}

/** ハイライトの状態（塗りの列の数・スイッチの押された状態・ラベルの文字・押せるか） */
const highlightState = () =>
  browser.execute(() => {
    const w = window as unknown as MwWin
    const toggle = w.mwq('.mw-gantt-host [data-testid="gantt-hl-toggle"]') as HTMLButtonElement | null
    return {
      cols: w.mwqa('.mw-gantt-host [data-testid="gantt-hl-col"]').length,
      hlRows: w.mwqa('.mw-gantt-host [data-testid="gantt-row"][data-hl="true"]').length,
      checked: toggle?.getAttribute('aria-checked') ?? null,
      disabled: toggle?.disabled ?? null,
      label: ((w.mwq('.mw-gantt-host [data-testid="gantt-hl-label"]') as HTMLElement | null)?.textContent ?? '').trim(),
    }
  })

describe('ガントの Alt＋ホイール・Shift＋ホイール・ハイライト（TASK-105）', () => {
  it('場面 1（AC7）: ガントの上で Alt を押したまま、ホイールを下へ 300 回すと、横に動き（250px 以上、または左端の日が右へ動く）、縦は動かない（±1px）', async () => {
    await prepare()
    const c = await bodyCenter()
    const s0 = await scrollPos()
    const d0 = await leftStart()
    await wheelWithKey(ALT, 0, 300, c.x, c.y)
    await browser.waitUntil(async () => (await scrollPos()).left !== s0.left || (await leftStart()) !== d0, {
      timeout: 5000,
      interval: 100,
      timeoutMsg: 'Alt＋ホイールで横に動かない（scrollLeft も左端の日も変わらない）',
    })
    const s1 = await scrollPos()
    const d1 = await leftStart()
    // 横：scrollLeft が 250px 以上増えるか、左端の日が右へ 8 日以上動く（無限の範囲の足しで scrollLeft が直されたとき）
    const movedRight = s1.left - s0.left >= 250 || dayDiff(d1, d0) >= 8
    console.log(`[wheel 場面1] scrollLeft ${s0.left} → ${s1.left}・左端の日 ${d0} → ${d1}・scrollTop ${s0.top} → ${s1.top}`)
    expect(movedRight).toBe(true)
    expect(Math.abs(s1.top - s0.top)).toBeLessThanOrEqual(1)
    await closeGantt()
  })

  it('場面 2（AC8）: Shift を押したまま、ホイールを下へ回すと、縦に動き（縦に動ける行があるとき）、横は動かない（±1px）', async () => {
    await prepare()
    // 縦に動けるよう、ガントのビューの高さを 200px にする（ganttchart の wheel.spec と同じ考え。行が本体の高さより多くなる）。
    // 準備だけの変更で、本体の作りは変えない。ガントを閉じると、この高さは残らない
    await browser.execute(() => {
      ;(document.querySelector('.mw-gantt-host') as HTMLElement).style.height = '200px'
      return null
    })
    await browser.waitUntil(async () => (await scrollPos()).scrollable, { timeout: 5000, interval: 100, timeoutMsg: '高さを縮めても縦に動けない' })
    const c = await bodyCenter()
    const s0 = await scrollPos()
    const d0 = await leftStart()
    await wheelWithKey(SHIFT, 0, 300, c.x, c.y)
    await browser.waitUntil(async () => (await scrollPos()).top !== s0.top, { timeout: 5000, interval: 100, timeoutMsg: 'Shift＋ホイールで縦に動かない' })
    const s1 = await scrollPos()
    console.log(`[wheel 場面2] scrollTop ${s0.top} → ${s1.top}・scrollLeft ${s0.left} → ${s1.left}・左端の日 ${d0} → ${await leftStart()}`)
    expect(s1.top - s0.top).toBeGreaterThan(0)
    expect(Math.abs(s1.left - s0.left)).toBeLessThanOrEqual(1)
    await closeGantt()
  })

  it('場面 3（AC9）: 目盛りの日のセル（今日・見えているもの）を押すと、ハイライトの列が出て、スイッチが ON・ラベルが「ハイライト：なし」でなくなる', async () => {
    await prepare()
    const cell = await visibleRulerCell()
    expect(cell).not.toBeNull()
    await clickAt(cell!)
    await browser.waitUntil(async () => (await highlightState()).cols >= 1, { timeout: 5000, interval: 100, timeoutMsg: 'ハイライトの列が出ない' })
    const st = await highlightState()
    console.log(`[wheel 場面3] 押したセル ${cell!.start}・塗る列 ${st.cols}・当たる行 ${st.hlRows}・ラベル「${st.label}」`)
    expect(st.checked).toBe('true')
    expect(st.label.startsWith('ハイライト：')).toBe(true)
    expect(st.label).not.toContain('なし')
    await closeGantt()
  })

  it('場面 4（AC9）: スイッチを押すと塗りが消え、ラベルは残る。もう一度押すと塗りが戻る', async () => {
    await prepare()
    const cell = await visibleRulerCell()
    await clickAt(cell!)
    await browser.waitUntil(async () => (await highlightState()).cols >= 1, { timeout: 5000, interval: 100, timeoutMsg: 'ハイライトの列が出ない' })
    const on = await highlightState()
    await clickGantt('.mw-gantt-host [data-testid="gantt-hl-toggle"]')
    await browser.waitUntil(async () => (await highlightState()).cols === 0, { timeout: 5000, interval: 100, timeoutMsg: 'スイッチで塗りが消えない' })
    const off = await highlightState()
    expect(off.checked).toBe('false')
    expect(off.label).toBe(on.label)
    await clickGantt('.mw-gantt-host [data-testid="gantt-hl-toggle"]')
    await browser.waitUntil(async () => (await highlightState()).cols >= 1, { timeout: 5000, interval: 100, timeoutMsg: 'スイッチを戻しても塗りが戻らない' })
    await closeGantt()
  })

  it('場面 5（AC9）: 同じセルをもう一度押すとハイライトがやめられ、ラベルが「ハイライト：なし」・スイッチが押せなくなる', async () => {
    await prepare()
    const cell = await visibleRulerCell()
    await clickAt(cell!)
    await browser.waitUntil(async () => (await highlightState()).cols >= 1, { timeout: 5000, interval: 100, timeoutMsg: 'ハイライトの列が出ない' })
    await clickAt(cell!)
    await browser.waitUntil(async () => (await highlightState()).cols === 0, { timeout: 5000, interval: 100, timeoutMsg: '同じセルの二回目で塗りが消えない' })
    const st = await highlightState()
    expect(st.label).toContain('ハイライト：なし')
    expect(st.disabled).toBe(true)
    await closeGantt()
  })
})
