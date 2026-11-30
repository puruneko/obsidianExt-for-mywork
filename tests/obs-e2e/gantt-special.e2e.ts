import { browser, expect } from '@wdio/globals'
import { openFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

// ガントの特別なファイル（_その他.md・TASK-102）・ファイルの行（TASK-103）・2 つの設定（TASK-103・104）を、本物の Obsidian で確かめる（TASK-105）。
// 設定は既定のまま（ファイルの行を出す・特別なファイルの案件は出さない）から始める。
// 「対象」は画面のメニューから選ぶ。設定の窓は別の窓（popout）に出るので、その窓のスイッチを押してから本体の窓へ戻る（calendar-sections と同じ形）。
const SHELF = '案件/社内システム.md'
const OTHER = '_その他.md'
const SHELF_FILE_ID = `${SHELF}#file`
const OTHER_FILE_ID = `${OTHER}#file`
const OTHER_PROJECT_ID = `${OTHER}#0`

// 行の数（案件の行＋7 行など）は、見出し「タスク」を隠す設定で数える（gantt.e2e と同じ。markdownParser M9 で既定の隠しがなくなった）。
// 元の値を覚えて、後始末で戻す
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
    p.settings.gantt.showFileRows = true
    p.settings.gantt.showSpecialProjects = false
    p.memory.set('gantt.scope', { type: 'project' })
    await p.applySettings()
    return null
  }, hiddenBefore)
})

afterEach(async () => {
  await browser.keys(['Escape'])
})

/** md（path）を開き、エディタに出るまで待つ */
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

/** 開いている md（path）のエディタの文字 */
async function mdText(path: string): Promise<string> {
  return browser.execute((p: string) => {
    const leaf = (window as any).app.workspace.getLeavesOfType('markdown').find((l: any) => l.view.file?.path === p)
    return (leaf ? leaf.view.editor.getValue() : '') as string
  }, path)
}

/** md（今アクティブなエディタ）の、text を含む行にカーソルを置く（ガントは、カーソルのある案件・ファイルを出す） */
async function cursorTo(text: string): Promise<void> {
  await browser.execute((t: string) => {
    const editor = (window as any).app.workspace.activeEditor.editor
    const line = (editor.getValue().split('\n') as string[]).findIndex((l) => l.includes(t))
    editor.setCursor({ line, ch: 0 })
    editor.focus()
    return null
  }, text)
}

/** 行の id（<パス>#<行>）。md の中の、題を含む行の番号から作る */
async function idOf(path: string, title: string): Promise<string> {
  const text = await mdText(path)
  const line = text.split('\n').findIndex((l) => l.includes(title))
  return `${path}#${line}`
}

/** 「ガントを開く」を実行し、ガントが前に出るまで待つ（gantt.e2e と同じ形） */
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

/** 出ている行（タイムラインの行）の data-id の一覧 */
async function rowIds(): Promise<string[]> {
  return browser.execute(() => (window as unknown as MwWin).mwqa('.mw-gantt-host [data-testid="gantt-row"]').map((e) => (e as HTMLElement).dataset.id ?? ''))
}

async function waitRows(n: number): Promise<void> {
  await browser.waitUntil(async () => (await rowIds()).length === n, { timeout: 5000, interval: 100, timeoutMsg: `ガントの行が ${n} 個にならない` })
}

/** 「対象」のメニューから、範囲を選ぶ（vault・folder・query・file・project） */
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

/** 範囲を、覚えている値として直接戻す（準備だけ。画面の操作ではない） */
async function resetScope(): Promise<void> {
  await browser.execute(() => {
    ;(window as any).app.plugins.plugins['mywork'].memory.set('gantt.scope', { type: 'project' })
    return null
  })
}

/** ガントの中の要素（Shadow DOM の中）の、押す点の真ん中。押す点に対象が見えているかを確かめる */
async function centerOf(sel: string): Promise<{ x: number; y: number }> {
  return browser.execute((s: string) => {
    const el = (window as unknown as MwWin).mwq(s) as HTMLElement | null
    if (!el) throw new Error(`押す要素がない: ${s}`)
    el.scrollIntoView({ block: 'nearest' })
    const r = el.getBoundingClientRect()
    const x = Math.round(r.left + r.width / 2)
    const y = Math.round(r.top + r.height / 2)
    const hit = (el.getRootNode() as Document | ShadowRoot).elementFromPoint(x, y) as Element | null
    if (!hit || !(el === hit || el.contains(hit))) throw new Error(`押す点が対象でない: ${s} の中心 (${x},${y})`)
    return { x, y }
  }, sel)
}

/** ガントの要素を、ポインタで押して離す（クリック） */
async function clickGantt(sel: string): Promise<void> {
  const p = await centerOf(sel)
  await browser.action('pointer', { parameters: { pointerType: 'mouse' } }).move({ x: p.x, y: p.y }).down().up().perform()
}

/** ガントの行を右ボタンで押して離す（gantt.e2e の「ここを期限にする」と同じ。行の onTimelineDown が右クリックのメニューを出す） */
async function rightPressRow(id: string): Promise<void> {
  await browser.execute((i: string) => {
    const row = (window as unknown as MwWin).mwq(`.mw-gantt-host [data-testid="gantt-row"][data-id="${i}"]`) as HTMLElement
    const r = row.getBoundingClientRect()
    const init = { bubbles: true, composed: true, cancelable: true, button: 2, buttons: 2, clientX: r.left + 40, clientY: r.top + r.height / 2, pointerType: 'mouse' }
    row.dispatchEvent(new PointerEvent('pointerdown', init))
    window.dispatchEvent(new PointerEvent('pointerup', { ...init, buttons: 0 }))
    return null
  }, id)
}

const menuLabels = () =>
  browser.execute(() => (window as unknown as MwWin).mwqa('[data-testid="mw-menu-item"]').map((e) => (e.textContent ?? '').trim()))

const emptyText = () => browser.execute(() => ((window as unknown as MwWin).mwq('[data-testid="mw-view-empty"]')?.textContent ?? '').trim())

/** 設定画面を、このプラグインのタブで開き、ガントの欄が出るまで待つ（calendar-sections と同じ入口） */
async function openSettings(): Promise<void> {
  await browser.execute(() => {
    const s = (window as any).app.setting
    s.open()
    s.openTabById('mywork')
    return null
  })
  await browser.waitUntil(
    async () => browser.execute(() => !!(window as any).app.setting.activeTab?.containerEl?.querySelector('[data-testid="mw-set-ganttShowFileRows"]')),
    { timeout: 5000, interval: 150, timeoutMsg: '設定画面にガントの欄が出ない' },
  )
}

async function closeSettings(): Promise<void> {
  await browser.execute(() => {
    ;(window as any).app.setting.close()
    return null
  })
}

/** 設定の窓のスイッチを、ポインタで押す。設定の窓は別の窓（popout）に出るので、その窓へ切り替えて押し、最後に本体の窓へ戻す（calendar-sections と同じ） */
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

/** 設定の値（gantt の 2 つ）を、プラグインの値として読む */
const gantt = () =>
  browser.execute(() => {
    const g = (window as any).app.plugins.plugins['mywork'].settings.gantt
    return { showFileRows: g.showFileRows as boolean, showSpecialProjects: g.showSpecialProjects as boolean }
  })

async function waitGantt(key: 'showFileRows' | 'showSpecialProjects', want: boolean): Promise<void> {
  await browser.waitUntil(async () => (await gantt())[key] === want, { timeout: 5000, interval: 100, timeoutMsg: `設定 gantt.${key} が ${want} にならない` })
}

describe('ガントの特別なファイル・ファイルの行・2 つの設定（TASK-105）', () => {
  it('場面 1（AC1）: _その他.md を開き「健康診断の予約」にカーソルを置いて「対象」→「いま開いているファイル」にすると、空の文が出ず、ツリーの先頭が _その他.md#file・_その他.md#0（個人の用事）で、2 つのタスクの行がある', async () => {
    await open(OTHER)
    await cursorTo('健康診断の予約')
    await openGantt()
    await pickScope('file')
    await browser.waitUntil(async () => (await rowIds())[0] === OTHER_FILE_ID, { timeout: 5000, interval: 100, timeoutMsg: '_その他.md のファイルの行が先頭にならない' })
    expect(await browser.execute(() => (window as unknown as MwWin).mwqa('[data-testid="mw-view-empty"]').length)).toBe(0)
    const ids = await rowIds()
    expect(ids[1]).toBe(OTHER_PROJECT_ID)
    expect(ids).toContain(await idOf(OTHER, '健康診断の予約'))
    expect(ids).toContain(await idOf(OTHER, '部長に予算を確認'))
    await closeGantt()
  })

  it('場面 2（AC2）: 「対象」→「いまの案件」で、_その他.md の「健康診断の予約」にカーソルを置くと、個人の用事の行とそのタスクが出て、「案件の中にカーソルを置いてから開いてください」は出ない', async () => {
    await open(OTHER)
    await cursorTo('健康診断の予約')
    await openGantt()
    await pickScope('project')
    await browser.waitUntil(async () => (await rowIds()).includes(OTHER_PROJECT_ID), { timeout: 5000, interval: 100, timeoutMsg: '個人の用事の行が出ない' })
    expect(await emptyText()).not.toContain('案件の中にカーソルを置いてから開いてください')
    expect(await rowIds()).toContain(await idOf(OTHER, '健康診断の予約'))
    await closeGantt()
  })

  it('場面 3（AC3）: 既定の設定で 案件/社内システム.md の「画面一覧の作成」にカーソルを置いて開くと、ツリーの 1 行目がファイルの行（gantt-file・アイコン 1 個・題 案件/社内システム）、2 行目が新基幹システム導入（深さ 1）で、行が 9 つ', async () => {
    await resetScope()
    await open(SHELF)
    await cursorTo('画面一覧の作成')
    await openGantt()
    await waitRows(9)
    const ids = await rowIds()
    expect(ids[0]).toBe(SHELF_FILE_ID)
    expect(ids[1]).toBe(await idOf(SHELF, '# 新基幹システム導入'))
    const treeOf = (id: string) =>
      browser.execute((i: string) => {
        const row = (window as unknown as MwWin).mwq(`.mw-gantt-host [data-testid="gantt-tree-row"][data-id="${i}"]`) as HTMLElement | null
        if (!row) return null
        return {
          file: row.classList.contains('gantt-file'),
          icon: row.querySelectorAll('.gantt-file-icon').length,
          title: (row.querySelector('[data-testid="gantt-tree-title"]')?.textContent ?? '').trim(),
          depth: row.dataset.depth,
        }
      }, id)
    expect(await treeOf(SHELF_FILE_ID)).toEqual({ file: true, icon: 1, title: '案件/社内システム', depth: '0' })
    expect(await treeOf(ids[1])).toMatchObject({ file: false, depth: '1' })
    // ツリーの行だけを数える（時間軸の行にも gantt-file が付くため）
    expect(await browser.execute(() => (window as unknown as MwWin).mwqa('.mw-gantt-host [data-testid="gantt-tree-row"].gantt-file').length)).toBe(1)
    await closeGantt()
  })

  it('場面 4（AC4）: ファイルの行の題をダブルクリックすると、案件/社内システム.md の 0 行目が開く（カーソルが 0 行目に動く）', async () => {
    await resetScope()
    await open(SHELF)
    await cursorTo('画面一覧の作成')
    await openGantt()
    await waitRows(9)
    // 案件/社内システム.md のエディタ（葉）のカーソルの行。ガントを開くと、アクティブな葉はガントになる
    const cursorLine = () =>
      browser.execute((p: string) => {
        const leaf = (window as any).app.workspace.getLeavesOfType('markdown').find((l: any) => l.view.file?.path === p)
        return (leaf ? leaf.view.editor.getCursor().line : -1) as number
      }, SHELF)
    const before = await cursorLine()
    expect(before).toBeGreaterThan(0)
    const p = await centerOf(`.mw-gantt-host [data-testid="gantt-tree-row"][data-id="${SHELF_FILE_ID}"] [data-testid="gantt-tree-title"]`)
    // 2 回続けて押して離す（ダブルクリック）
    await browser.action('pointer', { parameters: { pointerType: 'mouse' } }).move({ x: p.x, y: p.y }).down().up().down().up().perform()
    await browser.waitUntil(async () => (await cursorLine()) === 0, {
      timeout: 5000,
      interval: 100,
      timeoutMsg: 'ファイルの行のダブルクリックで、0 行目が開かない',
    })
    await closeGantt()
  })

  it('場面 5（AC4）: ファイルの行を右クリックしても、期限・ロックのメニューは出ない（対照：同じ場面でタスクの行を右クリックするとメニューが出る）', async () => {
    await resetScope()
    await open(SHELF)
    await cursorTo('画面一覧の作成')
    await openGantt()
    await waitRows(9)
    await rightPressRow(SHELF_FILE_ID)
    expect(await menuLabels()).toEqual([])
    // 対照：タスクの行は出る（右クリックの押し方が効いていることの確かめ）
    await rightPressRow(await idOf(SHELF, '画面一覧の作成'))
    await browser.waitUntil(async () => (await menuLabels()).length > 0, { timeout: 3000, interval: 100, timeoutMsg: 'タスクの行でメニューが出ない（対照が効いていない）' })
    expect(await menuLabels()).toContain('ここを期限にする')
    await browser.keys(['Escape'])
    await closeGantt()
  })

  it('場面 6（AC5）: 設定の「ファイルの行を出す」を押すと showFileRows が false になり、ガントのファイルの行が 0 個・1 行目が案件の行。最後に ON に戻す', async () => {
    await resetScope()
    await open(SHELF)
    await cursorTo('画面一覧の作成')
    await openGantt()
    await waitRows(9)
    await openSettings()
    await clickSettingsSwitch('mw-set-ganttShowFileRows')
    await waitGantt('showFileRows', false)
    await closeSettings()
    await waitRows(8)
    expect(await browser.execute(() => (window as unknown as MwWin).mwqa('.mw-gantt-host .gantt-file').length)).toBe(0)
    expect(await browser.execute(() => (window as unknown as MwWin).mwq('.mw-gantt-host [data-testid="gantt-row"]')?.classList.contains('gantt-project') ?? false)).toBe(true)
    // 戻す
    await openSettings()
    await clickSettingsSwitch('mw-set-ganttShowFileRows')
    await waitGantt('showFileRows', true)
    await closeSettings()
    await waitRows(9)
    await closeGantt()
  })

  it('場面 7（AC6）: 「対象」→「Vault 全体」で、既定では _その他.md#0 の行が 0 個。設定の「特別なファイルの案件を出す」を ON にすると出る（_その他.md#file も）。最後に OFF に戻す', async () => {
    await resetScope()
    await open(SHELF)
    await cursorTo('画面一覧の作成')
    await openGantt()
    await waitRows(9)
    await pickScope('vault')
    await browser.waitUntil(async () => (await rowIds()).includes(SHELF_FILE_ID), { timeout: 5000, interval: 100, timeoutMsg: 'Vault 全体の行が出ない' })
    expect(await rowIds()).not.toContain(OTHER_PROJECT_ID)
    await openSettings()
    await clickSettingsSwitch('mw-set-ganttShowSpecialProjects')
    await waitGantt('showSpecialProjects', true)
    await closeSettings()
    await browser.waitUntil(async () => (await rowIds()).includes(OTHER_PROJECT_ID), { timeout: 5000, interval: 100, timeoutMsg: '特別なファイルの案件が出ない' })
    expect(await rowIds()).toContain(OTHER_FILE_ID)
    // 戻す
    await openSettings()
    await clickSettingsSwitch('mw-set-ganttShowSpecialProjects')
    await waitGantt('showSpecialProjects', false)
    await closeSettings()
    await browser.waitUntil(async () => !(await rowIds()).includes(OTHER_PROJECT_ID), { timeout: 5000, interval: 100, timeoutMsg: '戻した後も特別なファイルの案件が出る' })
    await closeGantt()
  })
})
