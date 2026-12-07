import { browser, expect } from '@wdio/globals'
import { openFile, readVaultFile, writeVaultFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

// 案件タブの 3 つのビュー（カード・リスト・カンバン）と、リストの取っ手・カンバンのレーンのドラッグを、Obsidian の実機で確かめる（M77・TASK-126）。
// 入口は利用者の操作（本物のマウス・ビューの切替・ダッシュボードを閉じて開き直す）。書き込みは SHELF（案件/社内システム.md）だけ。
// SHELF は before で控え、after で元の文字に戻す（@優先度・@緊急度 を残さない）。

const SHELF = '案件/社内システム.md'
const MAIN = '新基幹システム導入'
const KINTAI = '勤怠システムの更新'

type Point = { x: number; y: number }

let SHELF_BEFORE = ''
let tabBefore: unknown = null
let viewBefore: unknown = null
let groupBefore = false

async function openDashboard(): Promise<void> {
  await browser.execute(() => {
    ;(window as any).app.commands.executeCommandById('mywork:open-dashboard')
    return null
  })
  await browser.waitUntil(
    async () => browser.execute(() => (window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-testid="db-project"]').length >= 2),
    { timeout: 5000, interval: 100, timeoutMsg: 'ダッシュボードの案件の行が出ない' },
  )
}

async function closeDashboard(): Promise<void> {
  await browser.execute(() => {
    ;(window as any).app.workspace.detachLeavesOfType('mywork-dashboard')
    return null
  })
}

/** 要素の中央（画面の座標）。なければ null */
async function centerOf(sel: string): Promise<Point | null> {
  return browser.execute((s: string) => {
    const el = (window as unknown as MwWin).mwq(s) as HTMLElement | null
    if (!el) return null
    const r = el.getBoundingClientRect()
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }
  }, sel)
}

/** 本物のマウスで押す（mousedown → mouseup） */
async function pressSel(sel: string): Promise<void> {
  await browser.waitUntil(async () => (await centerOf(sel)) !== null, { timeout: 5000, interval: 100, timeoutMsg: `${sel} が出ない` })
  const p = (await centerOf(sel))!
  await browser.action('pointer', { parameters: { pointerType: 'mouse' } }).move(p).down().up().perform()
}

/**
 * 本物のマウスで、from から to へ、少しずつ動かして離す（dashboard.e2e.ts の取っ手の形）。
 * 押したあとに少し動かしてから（4px 以上）、途中を何段かに分けて動かす。
 */
async function pointerDrag(from: Point, to: Point): Promise<void> {
  const mid = Math.round((from.y + to.y) / 2)
  // 1 本の操作の鎖にする（押したままの状態を、途中で切らない）。間の待ちは pause で入れる
  await browser
    .action('pointer', { parameters: { pointerType: 'mouse' } })
    .move(from)
    .down()
    .move({ x: from.x, y: from.y + 8 })
    .pause(150)
    .move({ x: from.x, y: mid })
    .pause(150)
    .move({ x: to.x, y: to.y - 2 })
    .pause(150)
    .move({ x: to.x, y: to.y })
    .up()
    .perform()
}

/** 取っ手（list）の中央から、対象の行の上端（top + 2）へ落とす */
async function dragSel(fromSel: string, toSel: string): Promise<void> {
  const from = await centerOf(fromSel)
  const target = await browser.execute((s: string) => {
    const el = (window as unknown as MwWin).mwq(s) as HTMLElement | null
    if (!el) return null
    const r = el.getBoundingClientRect()
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + 2) }
  }, toSel)
  if (!from || !target) throw new Error(`ドラッグの起点か終点が無い: 起点=${JSON.stringify(from)} 終点=${JSON.stringify(target)} （${fromSel} → ${toSel}）`)
  // dashboard.e2e.ts の取っ手と同じ: x は動かさず、縦だけ動かす（取っ手の列の中で動かす）
  await pointerDrag(from, { x: from.x, y: target.y })
}

/** 案件の行の取っ手（data-handle）の selector */
const handleOf = (name: string): string =>
  `[data-testid="db-project"][data-id="${name}"] [data-testid="db-handle"]`

/** 案件の名前 → data-id（一覧の行・カンバンのカードのどちらでも） */
async function projectId(name: string): Promise<string> {
  return browser.execute((n: string) => {
    const rows = (window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-testid="db-project"], .workspace-leaf.mod-active [data-testid="db-kcard"]')
    const row = rows.find((r) => ((r.querySelector('.db-project-name, .db-kcard-name')?.textContent ?? '').trim() === n))
    return row?.getAttribute('data-id') ?? ''
  }, name)
}

/** カンバンのカード（名前で探す）の中央。なければ null */
async function centerOfCard(name: string): Promise<Point | null> {
  return browser.execute((n: string) => {
    const cards = (window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-testid="db-kcard"]')
    const card = cards.find((c) => (c.querySelector('.db-kcard-name')?.textContent ?? '').trim() === n) as HTMLElement | undefined
    if (!card) return null
    // 名前のボタンを避け、カードの左下の余白を押す（画面の内側に入るように、幅と高さを見て決める）
    const r = card.getBoundingClientRect()
    const x = Math.min(Math.round(r.left + 12), window.innerWidth - 2)
    const y = Math.min(Math.round(r.bottom - 6), window.innerHeight - 2)
    return { x, y }
  }, name)
}

/** カードを、名前で選んで、レーン（data-lane）へ本物のマウスで落とす */
async function dragCard(name: string, lane: string): Promise<void> {
  const from = await centerOfCard(name)
  const to = await centerOf(`.workspace-leaf.mod-active [data-testid="db-lane"][data-lane="${lane}"]`)
  if (!from || !to) throw new Error(`カードかレーンが無い: カード=${JSON.stringify(from)} レーン=${JSON.stringify(to)}（${name} → ${lane}）`)
  await pointerDrag(from, to)
}

/** 指定のレーン（data-lane）に入っている案件の名前 */
async function laneNames(lane: string): Promise<string[]> {
  return browser.execute((l: string) => {
    const el = (window as unknown as MwWin).mwq(`.workspace-leaf.mod-active [data-testid="db-lane"][data-lane="${l}"]`) as HTMLElement | null
    if (!el) return []
    return Array.from(el.querySelectorAll('.db-kcard-name')).map((e) => (e.textContent ?? '').trim())
  }, lane)
}

/** SHELF の中で、見出し 1 の「名前」から次の見出し 1 までの範囲（案件の節） */
function sectionOf(text: string, name: string): string {
  const start = text.indexOf(`# ${name}`)
  if (start < 0) return ''
  const next = text.indexOf('\n# ', start + 1)
  return text.slice(start, next < 0 ? undefined : next)
}

async function waitShelf(pred: (t: string) => boolean, msg: string): Promise<void> {
  await browser.waitUntil(async () => pred(((await readVaultFile(SHELF)) as string) ?? ''), { timeout: 5000, interval: 200, timeoutMsg: msg })
}

describe('案件タブのビュー・リストの取っ手・カンバンのレーン（M77・TASK-126）', () => {
  before(async () => {
    await installShadowQuery()
    SHELF_BEFORE = ((await readVaultFile(SHELF)) as string) ?? ''
    const saved = await browser.execute(() => {
      const p = (window as any).app.plugins.plugins['mywork']
      return {
        tab: p.memory.get('db.tab') ?? null,
        view: p.memory.get('db.view:board') ?? null,
        group: !!p.settings.dashboard.groupByFolder,
      }
    })
    tabBefore = saved.tab
    viewBefore = saved.view
    groupBefore = saved.group
    // 材料: 案件タブを開き、ビューは「カード」、並びは「優先度」、フォルダごとにまとめない（取っ手が動く条件）
    await browser.execute(async () => {
      const p = (window as any).app.plugins.plugins['mywork']
      p.memory.set('db.tab', 'board')
      p.memory.set('db.view:board', 'card')
      p.settings.dashboard.groupByFolder = false
      await p.applySettings?.()
      return null
    })
    await openFile(SHELF)
  })

  after(async () => {
    await closeDashboard()
    await browser.execute(async (t: unknown, v: unknown, g: boolean) => {
      const p = (window as any).app.plugins.plugins['mywork']
      p.memory.set('db.tab', t)
      p.memory.set('db.view:board', v)
      p.settings.dashboard.groupByFolder = g
      await p.applySettings?.()
      document.body.style.removeProperty('--font-text-size')
      return null
    }, tabBefore, viewBefore, groupBefore)
    // SHELF は元の文字に戻す（@優先度・@緊急度 を残さない）
    await writeVaultFile(SHELF, SHELF_BEFORE)
  })

  it('① 切替: 表示の切替に 3 つ（card・list・kanban）。card が押された状態。list を押すと表（db-table）になり、案件の行（カード）は出ず、覚える db.view:board が list', async () => {
    await openDashboard()
    const views = await browser.execute(() =>
      (window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-testid="db-view-switch"] [data-testid="db-view-option"]').map((e) => e.getAttribute('data-view')),
    )
    expect(views).toEqual(['card', 'list', 'kanban'])
    await pressSel('.workspace-leaf.mod-active [data-testid="db-view-option"][data-view="list"]')
    await browser.waitUntil(async () => browser.execute(() => !!(window as unknown as MwWin).mwq('.workspace-leaf.mod-active [data-testid="db-table"]')), {
      timeout: 5000,
      interval: 100,
      timeoutMsg: 'リストの表が出ない',
    })
    // 一覧の行（db-project）は、すべて表の中にある（カードの並びではない）
    const rowsAll = await browser.execute(() => (window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-testid="db-project"]').length)
    const rowsInTable = await browser.execute(() => (window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-testid="db-table"] [data-testid="db-project"]').length)
    expect(rowsInTable).toBeGreaterThan(0)
    expect(rowsInTable).toBe(rowsAll)
    const remembered = await browser.execute(() => (window as any).app.plugins.plugins['mywork'].memory.get('db.view:board'))
    expect(remembered).toBe('list')
  })

  it('② 覚える: ダッシュボードを閉じて開き直しても、まだリスト（db-table）', async () => {
    await closeDashboard()
    await openDashboard()
    await browser.waitUntil(async () => browser.execute(() => !!(window as unknown as MwWin).mwq('.workspace-leaf.mod-active [data-testid="db-table"]')), {
      timeout: 5000,
      interval: 100,
      timeoutMsg: '開き直したあとにリストが出ない',
    })
  })

  it('③ リストの取っ手（本物のマウス）: 勤怠システムの更新を新基幹システム導入の上へ落とすと、SHELF の勤怠の節が @優先度: 1・新基幹の節が @優先度: 2 になる（5 秒以内）', async () => {
    // 取っ手は並びが「優先度」のときだけ動く。並びは「見え方 ▾」のメニュー（db-view-open）の中の「並び」（db-sort）で選ぶ（dashboard.e2e.ts と同じ）
    await pressSel('.workspace-leaf.mod-active [data-testid="db-view-open"]')
    await pressSel('.workspace-leaf.mod-active [data-testid="db-sort"]')
    await pressSel('.workspace-leaf.mod-active [data-testid="db-sort-option"][data-mode="priority"]')
    await pressSel('.workspace-leaf.mod-active [data-testid="db-view-open"]')
    await browser.waitUntil(
      async () => browser.execute((m: string) => {
        const first = (window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-testid="db-project"]')[0]
        return (first?.querySelector('.db-project-name')?.textContent ?? '').trim() === m
      }, MAIN),
      { timeout: 3000, interval: 100, timeoutMsg: '並びが「優先度」で新基幹システム導入が先頭にならない' },
    )
    const sortable = await browser.execute(() => (window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-testid="db-handle"]').map((h) => h.getAttribute('data-sortable')))
    expect(sortable.length).toBeGreaterThan(0)
    expect(sortable.every((s) => s === 'true')).toBe(true)
    const idKintai = await projectId(KINTAI)
    const idMain = await projectId(MAIN)
    await dragSel(handleOf(idKintai), `[data-testid="db-project"][data-id="${idMain}"]`)
    // 画面の並びも記録する（ドラッグが画面で効いたか）
    const rowOrder = await browser.execute(() =>
      (window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-testid="db-project"] .db-project-name').map((e) => (e.textContent ?? '').trim()),
    )
    console.log('[TASK-126 ③ 画面の並び] ' + JSON.stringify(rowOrder))
    // 書かれた値を記録してから判定する（振り直しの結果を見えるように）
    await browser.waitUntil(async () => {
      const t = ((await readVaultFile(SHELF)) as string) ?? ''
      return sectionOf(t, KINTAI).includes('@優先度: 1') && sectionOf(t, MAIN).includes('@優先度: 2')
    }, { timeout: 5000, interval: 200 }).catch(() => undefined)
    const after3 = ((await readVaultFile(SHELF)) as string) ?? ''
    console.log('[TASK-126 ③] 勤怠の節 ' + JSON.stringify(sectionOf(after3, KINTAI)) + ' 新基幹の節 ' + JSON.stringify(sectionOf(after3, MAIN)))
    expect(sectionOf(after3, KINTAI)).toContain('@優先度: 1')
    expect(sectionOf(after3, MAIN)).toContain('@優先度: 2')
  })

  it('④ リストの列: 表の見出しに 優先度・緊急度・超過 が出る', async () => {
    const heads = await browser.execute(() =>
      (window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-testid="db-table"] [role="columnheader"]').map((e) => (e.textContent ?? '').trim()),
    )
    console.log('[TASK-126 ビュー] 表の見出し ' + JSON.stringify(heads))
    for (const word of ['優先度', '緊急度', '超過']) {
      expect(heads.some((h) => h.includes(word))).toBe(true)
    }
  })

  it('⑤ カンバン: 緊急度のレーンが 高・中・低・無し の順で 4 つ。緊急度のない案件（勤怠）は 無し のレーンにある', async () => {
    await pressSel('.workspace-leaf.mod-active [data-testid="db-view-option"][data-view="kanban"]')
    await browser.waitUntil(async () => (await browser.execute(() => (window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-testid="db-lane"]').length)) === 4, {
      timeout: 5000,
      interval: 100,
      timeoutMsg: 'レーンが 4 つ出ない',
    })
    const lanes = await browser.execute(() =>
      (window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-testid="db-lane"]').map((e) => e.getAttribute('data-lane')),
    )
    expect(lanes).toEqual(['high', 'mid', 'low', 'none'])
    expect(await laneNames('none')).toContain(KINTAI)
  })

  it('⑥ カンバンの書き込み: 勤怠のカードを 高 のレーンへ落とすと、SHELF の勤怠の節に @緊急度: 高 が 1 行。@優先度 の後・## タスク の前', async () => {
    await dragCard(KINTAI, 'high')
    await waitShelf((t) => sectionOf(t, KINTAI).includes('@緊急度: 高'), '勤怠の節に @緊急度: 高 が書かれない')
    const sec = sectionOf((await readVaultFile(SHELF)) as string, KINTAI)
    const p = sec.indexOf('@優先度')
    const u = sec.indexOf('@緊急度')
    const t = sec.indexOf('## タスク')
    console.log('[TASK-126 カンバン] 勤怠の節の順 ' + JSON.stringify({ p, u, t }))
    expect(u).toBeGreaterThan(p)
    expect(u).toBeLessThan(t)
    expect(await laneNames('high')).toContain(KINTAI)
  })

  it('⑦ 動かす: 同じカードを 低 のレーンへ落とすと @緊急度: 低 に書き換わり、行は 1 行のまま', async () => {
    await dragCard(KINTAI, 'low')
    await waitShelf((t) => sectionOf(t, KINTAI).includes('@緊急度: 低'), '勤怠の節が @緊急度: 低 にならない')
    const sec = sectionOf((await readVaultFile(SHELF)) as string, KINTAI)
    expect(sec.split('@緊急度').length - 1).toBe(1)
    expect(await laneNames('low')).toContain(KINTAI)
  })

  it('⑧ 無しへ戻す: 無し のレーンへ落とすと、勤怠の節から @緊急度 の行が消える', async () => {
    await dragCard(KINTAI, 'none')
    await waitShelf((t) => !sectionOf(t, KINTAI).includes('@緊急度'), '勤怠の節に @緊急度 が残る')
    expect(await laneNames('none')).toContain(KINTAI)
  })

  it('⑨ 同じレーンへ離す: 無しのまま同じレーンへ落としても md は変わらない', async () => {
    const before = (await readVaultFile(SHELF)) as string
    await dragCard(KINTAI, 'none')
    await browser.pause(1000)
    expect(await readVaultFile(SHELF)).toBe(before)
  })

  it('⑩ 文字の大きさ: .db-root の文字の大きさが、開いている md の本文（.cm-content）と 0.1px 以内で同じ。本文中の文字は 11px 以上', async () => {
    // カードの並びで測る（案件の名前は .db-project-name）
    await pressSel('.workspace-leaf.mod-active [data-testid="db-view-option"][data-view="card"]')
    await browser.waitUntil(async () => browser.execute(() => (window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-testid="db-project"]').length >= 2), {
      timeout: 5000,
      interval: 100,
      timeoutMsg: 'カードの並びが出ない',
    })
    const sizes = await browser.execute(() => {
      const root = (window as unknown as MwWin).mwq('.workspace-leaf.mod-active .db-root') as HTMLElement | null
      const md = document.querySelector('.workspace-leaf-content[data-type="markdown"] .cm-content') as HTMLElement | null
      const rootSize = root ? parseFloat(getComputedStyle(root).fontSize) : NaN
      const mdSize = md ? parseFloat(getComputedStyle(md).fontSize) : NaN
      const texts = Array.from((window as unknown as MwWin).mwqa('.workspace-leaf.mod-active .db-root *')).filter((e) => e.children.length === 0 && (e.textContent ?? '').trim() !== '')
      const minText = Math.min(...texts.map((e) => parseFloat(getComputedStyle(e).fontSize)))
      const nameEl = (window as unknown as MwWin).mwq('.workspace-leaf.mod-active .db-project-name') as HTMLElement | null
      const nameSize = nameEl ? parseFloat(getComputedStyle(nameEl).fontSize) : NaN
      return { rootSize, mdSize, minText, nameSize }
    })
    console.log('[TASK-126 文字] ' + JSON.stringify(sizes))
    expect(Number.isNaN(sizes.mdSize)).toBe(false)
    expect(Math.abs(sizes.rootSize - sizes.mdSize)).toBeLessThanOrEqual(0.1)
    expect(sizes.nameSize).toBeGreaterThanOrEqual(sizes.rootSize)
    expect(sizes.minText).toBeGreaterThanOrEqual(11)
  })

  it('⑪ 追従: body の --font-text-size を 20px にすると、.db-root の文字の大きさが 20px になる（after で戻す）', async () => {
    await browser.execute(() => document.body.style.setProperty('--font-text-size', '20px'))
    await browser.waitUntil(
      async () => browser.execute(() => getComputedStyle((window as unknown as MwWin).mwq('.workspace-leaf.mod-active .db-root') as HTMLElement).fontSize === '20px'),
      { timeout: 3000, interval: 100, timeoutMsg: '--font-text-size に .db-root が追従しない' },
    )
    await browser.execute(() => document.body.style.removeProperty('--font-text-size'))
  })

})
