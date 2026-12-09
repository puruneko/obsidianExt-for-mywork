import { browser, expect } from '@wdio/globals'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

// 案件タブの 1 行目の札と数・既定の展開・プロパティの表・プレビューを、Obsidian の実機で確かめる（M56・TASK-109）。
// 入口は利用者の操作: コマンド（ダッシュボードを開く）・三角・案件の行の中のボタンを、本物のマウスで押す。
// 配布物はテスト用の Vault（案件/社内システム.md）。新基幹システム導入（優先度 1）と勤怠システムの更新（優先度なし）を使う。
// 開閉の覚えは plugin.remember の db.project.open:<id>。before と after で消して、前の spec の値に左右されないようにする。
// 固定の待ちはしない（表示・文字・件数を待つ）。

const SHELF = '案件/社内システム.md'
const MAIN = '新基幹システム導入'
const OTHER = '勤怠システムの更新'

type Point = { x: number; y: number }

/** 案件の行（名前で選ぶ）の中の要素の中央（なければ null）。ダッシュボードの葉の中（Shadow DOM の中）を探す */
async function centerInRow(name: string, sel: string): Promise<Point | null> {
  return browser.execute(
    (n: string, s: string) => {
      const rows = (window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-testid="db-project"]')
      const row = rows.find((r) => (r.querySelector('.db-project-name')?.textContent ?? '').trim() === n)
      const el = row?.querySelector(s) as HTMLElement | null | undefined
      if (!el) return null
      const r = el.getBoundingClientRect()
      if (r.width === 0) return null
      return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }
    },
    name,
    sel,
  )
}

/** 案件の行のプレビューの、題（text と同じ文字の押せる題）の中央（なければ null） */
async function previewTitlePoint(name: string, text: string): Promise<Point | null> {
  return browser.execute(
    (n: string, t: string) => {
      const rows = (window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-testid="db-project"]')
      const row = rows.find((r) => (r.querySelector('.db-project-name')?.textContent ?? '').trim() === n)
      const el = Array.from(row?.querySelectorAll<HTMLElement>('[data-testid="db-pv"] .db-pv-title') ?? []).find(
        (e) => (e.textContent ?? '').trim() === t,
      )
      if (!el) return null
      const r = el.getBoundingClientRect()
      if (r.width === 0) return null
      return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }
    },
    name,
    text,
  )
}

/** 本物のマウスで押す */
async function pressAt(p: Point): Promise<void> {
  await browser.action('pointer', { parameters: { pointerType: 'mouse' } }).move({ x: p.x, y: p.y }).down().up().perform()
}

/** 案件の行の中の要素を、見つかるまで待ってから押す */
async function pressInRow(name: string, sel: string): Promise<void> {
  await browser.waitUntil(async () => (await centerInRow(name, sel)) !== null, { timeout: 5000, interval: 100, timeoutMsg: `${name} の ${sel} が出ない` })
  await pressAt((await centerInRow(name, sel))!)
}

/** 案件の行の、三角（開閉）の aria-expanded（行がなければ null） */
async function expandedOf(name: string): Promise<string | null> {
  return browser.execute((n: string) => {
    const rows = (window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-testid="db-project"]')
    const row = rows.find((r) => (r.querySelector('.db-project-name')?.textContent ?? '').trim() === n)
    return row?.querySelector('.db-toggle')?.getAttribute('aria-expanded') ?? null
  }, name)
}

/** ダッシュボードを（コマンドで）開き、案件の行が出るまで待つ */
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

/** 開閉の覚え（db.project.open:）の鍵を全部消す（前の spec の値に左右されないように） */
async function clearOpenMemory(): Promise<void> {
  await browser.execute(() => {
    const p = (window as any).app.plugins.plugins['mywork']
    for (const k of Object.keys(p.remember ?? {})) if (k.startsWith('db.project.open:')) p.memory.set(k, undefined)
    return null
  })
}

/** 案件の行の、テキストの一覧（セレクタの要素の文字を、空白を 1 つにそろえて） */
async function textsIn(name: string, sel: string): Promise<string[]> {
  return browser.execute(
    (n: string, s: string) => {
      const rows = (window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-testid="db-project"]')
      const row = rows.find((r) => (r.querySelector('.db-project-name')?.textContent ?? '').trim() === n)
      return Array.from(row?.querySelectorAll(s) ?? []).map((e) => (e.textContent ?? '').replace(/\s+/g, ' ').trim())
    },
    name,
    sel,
  )
}

/** 今のカーソルのあるファイルのパスと、カーソルの行（0 始まり） */
async function activeCursor(): Promise<{ path: string | null; line: number }> {
  return browser.execute(() => {
    const app = (window as any).app
    return { path: app.workspace.getActiveFile()?.path ?? null, line: app.workspace.activeEditor?.editor?.getCursor().line ?? -1 }
  })
}

describe('ダッシュボードの案件タブ：1 行目の札と数・既定の展開・プロパティの表・プレビュー（実機）', () => {
  before(async () => {
    await installShadowQuery()
    await clearOpenMemory()
    // 案件タブ（既定）から始める。前の spec でタブを変えていても、案件タブに戻す
    await browser.execute(() => (window as any).app.plugins.plugins['mywork'].memory.set('db.tab', 'board'))
    await openDashboard()
  })

  after(async () => {
    await clearOpenMemory()
  })

  it('場面 1（札）: 新基幹システム導入の 1 行目に「#優先度 1」の札があり、勤怠システムの更新には札がない', async () => {
    expect(await textsIn(MAIN, '[data-testid="db-priority"]')).toEqual(['#優先度 1'])
    expect(await textsIn(OTHER, '[data-testid="db-priority"]')).toEqual([])
  })

  it('場面 2（数）: 新基幹システム導入の数は 超過 1・待ち 1・進行中 1・未着手 3・完了 1 の順。勤怠の数は、数と data-zero が合っている', async () => {
    const counts = await browser.execute((n: string) => {
      const rows = (window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-testid="db-project"]')
      const row = rows.find((r) => (r.querySelector('.db-project-name')?.textContent ?? '').trim() === n)
      return Array.from(row?.querySelectorAll('[data-testid="db-count"]') ?? []).map((e) => ({
        type: e.getAttribute('data-type'),
        text: (e.textContent ?? '').replace(/\s+/g, ' ').trim(),
      }))
    }, MAIN)
    expect(counts.map((c) => c.type)).toEqual(['overdue', 'waiting', 'doing', 'todo', 'done'])
    expect(counts.map((c) => c.text)).toEqual(['超過 1', '待ち 1', '進行中 1', '未着手 3', '完了 1'])

    const other = await browser.execute((n: string) => {
      const rows = (window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-testid="db-project"]')
      const row = rows.find((r) => (r.querySelector('.db-project-name')?.textContent ?? '').trim() === n)
      return Array.from(row?.querySelectorAll('[data-testid="db-count"]') ?? []).map((e) => ({
        type: e.getAttribute('data-type'),
        num: (e.querySelector('.db-count-num')?.textContent ?? '').trim(),
        zero: e.getAttribute('data-zero'),
      }))
    }, OTHER)
    expect(other.length).toBe(5)
    for (const c of other) {
      // 0 のときだけ data-zero が付く（数と印が合っている）
      expect(c.zero === 'true').toBe(c.num === '0')
    }
  })

  it('場面 3（既定で開く）: 覚えがないとき、優先度のある新基幹システム導入は開いて表が見え、優先度のない勤怠システムの更新は閉じている', async () => {
    await browser.waitUntil(async () => (await expandedOf(MAIN)) === 'true', { timeout: 5000, interval: 100, timeoutMsg: '新基幹システム導入が既定で開かない' })
    expect(await expandedOf(OTHER)).toBe('false')
    expect(await textsIn(MAIN, '[data-testid="db-prop"][data-name="ゴール"] .db-prop-value')).toEqual(['3 月に新システムで受注が回っている'])
    expect(await textsIn(OTHER, '.db-props')).toEqual([])
  })

  it('場面 4（閉じたら覚える）: 新基幹システム導入を閉じてダッシュボードを開き直すと、閉じたまま。もう一度開いて戻す', async () => {
    await pressInRow(MAIN, '.db-toggle')
    await browser.waitUntil(async () => (await expandedOf(MAIN)) === 'false', { timeout: 3000, interval: 100, timeoutMsg: '閉じない' })
    await browser.execute(() => {
      ;(window as any).app.workspace.detachLeavesOfType('mywork-dashboard')
      return null
    })
    await openDashboard()
    await browser.waitUntil(async () => (await expandedOf(MAIN)) === 'false', { timeout: 5000, interval: 100, timeoutMsg: '開き直したら閉じていない（覚えていない）' })
    await pressInRow(MAIN, '.db-toggle')
    await browser.waitUntil(async () => (await expandedOf(MAIN)) === 'true', { timeout: 3000, interval: 100, timeoutMsg: '開き直しで開かない' })
  })

  // 置き換え（TASK-126）: 次の区切りは表から出さない（2026-12-01 の要望）。前: ゴール・期限・次の区切り・ファイル → 後: ゴール・期限・ファイル
  // 置き換え（TASK-149。2026-12-09 の要望）: ファイルの行も出さない。前: ゴール・期限・ファイル → 後: ゴール・期限（ファイルの値の確かめは、ファイルの行がないことの確かめに）
  it('場面 5（表）: 新基幹システム導入の表の行は ゴール・期限 の順。ファイル・次の区切り・優先度・緊急度の行はない。ゴールの値は md のとおり', async () => {
    const names = await browser.execute((n: string) => {
      const rows = (window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-testid="db-project"]')
      const row = rows.find((r) => (r.querySelector('.db-project-name')?.textContent ?? '').trim() === n)
      return Array.from(row?.querySelectorAll('[data-testid="db-prop"]') ?? []).map((e) => e.getAttribute('data-name'))
    }, MAIN)
    expect(names).toEqual(['ゴール', '期限'])
    expect(names).not.toContain('ファイル')
    expect(await textsIn(MAIN, '[data-testid="db-prop"][data-name="ゴール"] .db-prop-value')).toEqual(['3 月に新システムで受注が回っている'])
    expect(await textsIn(MAIN, '[data-testid="db-prop"][data-name="ファイル"] .db-prop-value')).toEqual([])
  })

  it('場面 6（プレビュー）: 深さ 0 の行は 帳票レイアウト確認（超過）・画面一覧の作成・Bさんに見積を依頼 の順。画面一覧の作成の下に配下の 2 つの文字が出る', async () => {
    const lines = await browser.execute((n: string) => {
      const rows = (window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-testid="db-project"]')
      const row = rows.find((r) => (r.querySelector('.db-project-name')?.textContent ?? '').trim() === n)
      return Array.from(row?.querySelectorAll('[data-testid="db-pv"]') ?? []).map((e) => ({
        depth: e.getAttribute('data-depth'),
        overdue: e.getAttribute('data-overdue'),
        title: (e.querySelector('.db-pv-title, .db-pv-text')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      }))
    }, MAIN)
    const top = lines.filter((l) => l.depth === '0')
    expect(top.map((l) => l.title)).toEqual(['帳票レイアウト確認', '画面一覧の作成', 'Bさんに見積を依頼'])
    expect(top[0].overdue).toBe('true')
    const titles = lines.map((l) => l.title)
    const sub = lines.filter((l) => l.depth === '1').map((l) => l.title)
    expect(sub).toContain('画面は全部で 10 枚。6 枚まで済み')
    expect(sub).toContain('わからない：送料の扱い')
    // 配下は「画面一覧の作成」の下に出る
    expect(titles.indexOf('画面一覧の作成')).toBeLessThan(titles.indexOf('画面は全部で 10 枚。6 枚まで済み'))
    expect(titles.indexOf('画面は全部で 10 枚。6 枚まで済み')).toBeLessThan(titles.indexOf('Bさんに見積を依頼'))
  })

  it('場面 7（プレビューから移る）: 「Bさんに見積を依頼」の題を押すと、案件ファイルのその行（18 行目。0 始まり）にカーソルが移る', async () => {
    // 「Bさんに見積を依頼」の題（ボタン）の中央を、本物のマウスで押す
    await browser.waitUntil(async () => (await previewTitlePoint(MAIN, 'Bさんに見積を依頼')) !== null, { timeout: 5000, interval: 100, timeoutMsg: '題が出ない' })
    await pressAt((await previewTitlePoint(MAIN, 'Bさんに見積を依頼'))!)
    await browser.waitUntil(async () => (await activeCursor()).path === SHELF, { timeout: 5000, interval: 100, timeoutMsg: '案件ファイルが開かない' })
    expect(await activeCursor()).toEqual({ path: SHELF, line: 18 })
  })
})
