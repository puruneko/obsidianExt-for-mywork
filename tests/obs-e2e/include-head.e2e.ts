import { browser, expect } from '@wdio/globals'
import { deleteVaultFile, openFile, readVaultFile, writeVaultFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

// 差し込みのヘッダー行（名前・開く ↗・▾ 中身・変える）を、Obsidian の実機で確かめる（M56・TASK-108）。
// 入口は利用者の操作: ヘッダーのボタンを本物のマウスで押す・Ctrl+Z・Esc。ヘッダーの中身の値は見えている値で測る。
// 試験用の md は、この spec だけの名前（案件/ヘッダー元.md・会議/ヘッダー試験.md）で書き、after で消す。固定の待ちはしない。
// 「中身を隠す」の覚えは plugin.memory の include.hidden:<読んでいる側のパス>#<囲みの開始の行>（囲みの開始の行は 2・0 始まり）で、after で戻す。

const SOURCE = '案件/ヘッダー元.md'
const MEMO = '会議/ヘッダー試験.md'
const HIDE_KEY = 'include.hidden:会議/ヘッダー試験.md#2'

const SOURCE_TEXT = '# 元の案件\n## タスク\n- [ ] 元のタスク\n  - @期限: 2026-11-17\n'
const MEMO_TEXT = '# 差し込み試験\n\n```include\n[[ヘッダー元#元の案件#タスク]]\n```\n\n## メモ\n'
const INCLUDE_LINE = '[[ヘッダー元#元の案件#タスク]]'

type Point = { x: number; y: number }

/** 有効な md の葉の中で、data-testid の要素の中央（なければ null） */
async function centerOf(testid: string): Promise<Point | null> {
  return browser.execute((id: string) => {
    const el = document.querySelector(`.workspace-leaf.mod-active [data-testid="${id}"]`) as HTMLElement | null
    if (!el) return null
    const r = el.getBoundingClientRect()
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }
  }, testid)
}

/** Shadow DOM の中の要素（浮く部品）の中央。window.mwq で探す（なければ null） */
async function centerOfShadow(sel: string): Promise<Point | null> {
  return browser.execute((s: string) => {
    const el = (window as unknown as MwWin).mwq(s) as HTMLElement | null
    if (!el) return null
    const r = el.getBoundingClientRect()
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }
  }, sel)
}

/** 点を、本物のマウスで押す（mousedown → mouseup） */
async function pressAt(p: Point): Promise<void> {
  await browser.action('pointer', { parameters: { pointerType: 'mouse' } }).move({ x: p.x, y: p.y }).down().up().perform()
}

/** data-testid の要素が見つかるまで待ってから、その中央を押す */
async function pressTestId(testid: string): Promise<void> {
  await browser.waitUntil(async () => (await centerOf(testid)) !== null, { timeout: 5000, interval: 100, timeoutMsg: `${testid} が出ない` })
  await pressAt((await centerOf(testid))!)
}

/** 差し込みのヘッダーの、ボタンの文字（左から） */
async function headButtonTexts(): Promise<string[]> {
  return browser.execute(() => {
    const head = document.querySelector('.workspace-leaf.mod-active [data-testid="mw-include-head"]') as HTMLElement | null
    return Array.from(head?.querySelectorAll('button') ?? []).map((b) => (b.textContent ?? '').trim())
  })
}

/** 中身（mw-include-body）が隠れているか（hidden 属性） */
async function bodyHidden(): Promise<boolean | null> {
  return browser.execute(() => {
    const body = document.querySelector('.workspace-leaf.mod-active [data-testid="mw-include-body"]') as HTMLElement | null
    return body ? body.hasAttribute('hidden') : null
  })
}

/** 中身の文字（見えているもの） */
async function bodyText(): Promise<string> {
  return browser.execute(() => {
    const body = document.querySelector('.workspace-leaf.mod-active [data-testid="mw-include-body"]') as HTMLElement | null
    return (body?.textContent ?? '').trim()
  })
}

/** plugin.memory の値 */
async function memoryOf(key: string): Promise<unknown> {
  return browser.execute((k: string) => (window as any).app.plugins.plugins['mywork'].memory.get(k), key)
}

/** 外のエディタ（差し込みの枠の外）の、text を含む行の右の余白を押して、外のエディタにフォーカスする */
async function focusOuterLine(text: string): Promise<void> {
  const p = await browser.execute((t: string) => {
    const leaf = document.querySelector('.workspace-leaf.mod-active') as HTMLElement
    const line = Array.from(leaf.querySelectorAll<HTMLElement>('.cm-line')).find(
      (l) => !l.closest('[data-testid="mw-include-body"]') && (l.textContent ?? '').includes(t),
    )
    if (!line) return null
    // 行が画面の外にあると押せない。先に画面の中へ出す（スクロールの準備だけ。押す操作は下のマウス）
    line.scrollIntoView({ block: 'center' })
    const r = line.getBoundingClientRect()
    return { x: Math.round(r.right - 6), y: Math.round((r.top + r.bottom) / 2), w: window.innerWidth, h: window.innerHeight }
  }, text)
  if (!p) throw new Error(`外の行が見つからない: ${text}`)
  if (p.x < 0 || p.y < 0 || p.x > p.w || p.y > p.h) throw new Error(`外の行の押す位置が画面の外: ${JSON.stringify(p)}`)
  await pressAt(p)
}

describe('差し込みのヘッダー行（Obsidian の実機）', () => {
  before(async () => {
    await installShadowQuery()
    await writeVaultFile(SOURCE, SOURCE_TEXT)
    await writeVaultFile(MEMO, MEMO_TEXT)
    await browser.execute((k: string) => (window as any).app.plugins.plugins['mywork'].memory.set(k, false), HIDE_KEY)
    await browser.waitUntil(
      async () => browser.execute((p: string) => ((window as any).app.plugins.plugins['mywork'].index.index.doc(p)?.text ?? '').includes('元のタスク'), SOURCE),
      { timeout: 5000, interval: 100 },
    )
    await openFile(MEMO)
    await browser.waitUntil(async () => (await bodyText()).includes('元のタスク'), { timeout: 8000, interval: 200, timeoutMsg: '差し込みの中身が出ない' })
  })

  after(async () => {
    await deleteVaultFile(SOURCE)
    await deleteVaultFile(MEMO)
    await browser.execute((k: string) => (window as any).app.plugins.plugins['mywork'].memory.set(k, false), HIDE_KEY)
  })

  it('場面 1（ヘッダーの中身）：名前は「元の案件 › タスク」。ボタンは左から「開く ↗」「▾ 中身」「変える」。字は 11px・高さ 22px', async () => {
    const label = await browser.execute(() => {
      const el = document.querySelector('.workspace-leaf.mod-active [data-testid="mw-include-label"]') as HTMLElement | null
      return (el?.textContent ?? '').trim()
    })
    expect(label).toBe('元の案件 › タスク')
    expect(await headButtonTexts()).toEqual(['開く ↗', '▾ 中身', '変える'])
    const style = await browser.execute(() => {
      const head = document.querySelector('.workspace-leaf.mod-active [data-testid="mw-include-head"]') as HTMLElement
      const cs = getComputedStyle(head)
      return { fontSize: cs.fontSize, height: parseFloat(cs.height) }
    })
    expect(style.fontSize).toBe('11px')
    expect(Math.abs(style.height - 22)).toBeLessThanOrEqual(1)
  })

  it('場面 2（中身を隠す）：「▾ 中身」を押すと中身が隠れ（hidden・aria-expanded="false"・「▸ 中身」）、覚える鍵が true になる', async () => {
    await pressTestId('mw-include-toggle')
    await browser.waitUntil(async () => (await bodyHidden()) === true, { timeout: 3000, interval: 100, timeoutMsg: '中身が隠れない' })
    const toggle = await browser.execute(() => {
      const b = document.querySelector('.workspace-leaf.mod-active [data-testid="mw-include-toggle"]') as HTMLElement
      return { expanded: b.getAttribute('aria-expanded'), text: (b.textContent ?? '').trim() }
    })
    expect(toggle).toEqual({ expanded: 'false', text: '▸ 中身' })
    expect(await memoryOf(HIDE_KEY)).toBe(true)
  })

  it('場面 3（隠したまま開き直す）：別のファイルを開いてから開き直しても中身は隠れたまま。もう一度押すと中身が戻り、覚える鍵が false になる', async () => {
    await openFile(SOURCE)
    await openFile(MEMO)
    await browser.waitUntil(async () => (await centerOf('mw-include-toggle')) !== null, { timeout: 8000, interval: 200, timeoutMsg: 'ヘッダーが出ない' })
    expect(await bodyHidden()).toBe(true)
    await pressTestId('mw-include-toggle')
    await browser.waitUntil(async () => (await bodyHidden()) === false, { timeout: 3000, interval: 100, timeoutMsg: '中身が戻らない' })
    expect(await bodyText()).toContain('元のタスク')
    expect(await memoryOf(HIDE_KEY)).toBe(false)
  })

  it('場面 4（変える）：「変える」で小窓が開き、「社内」と打って「案件/社内システム.md」→「新基幹システム導入」を押すと、囲みが書き換わり名前が変わる', async () => {
    await pressTestId('mw-include-change')
    await browser.waitUntil(async () => (await centerOfShadow('[data-testid="mw-include-choose-filter"]')) !== null, {
      timeout: 5000,
      interval: 100,
      timeoutMsg: '差し込み先の小窓が開かない',
    })
    await pressAt((await centerOfShadow('[data-testid="mw-include-choose-filter"]'))!)
    await browser.keys(Array.from('社内'))
    await browser.waitUntil(async () => (await centerOfShadow('[data-path="案件/社内システム.md"]')) !== null, {
      timeout: 5000,
      interval: 100,
      timeoutMsg: '小窓に案件/社内システム.md が出ない',
    })
    await pressAt((await centerOfShadow('[data-path="案件/社内システム.md"]'))!)
    await browser.waitUntil(
      async () =>
        browser.execute(() =>
          Array.from((window as unknown as MwWin).mwqa('[data-testid="mw-include-choose-heading"]')).some((e) => (e.textContent ?? '').includes('新基幹システム導入')),
        ),
      { timeout: 5000, interval: 100, timeoutMsg: '見出しの行が出ない' },
    )
    await pressAt((await browser.execute(() => {
      const el = (window as unknown as MwWin).mwqa('[data-testid="mw-include-choose-heading"]').find((e) => (e.textContent ?? '').includes('新基幹システム導入')) as HTMLElement
      const r = el.getBoundingClientRect()
      return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }
    })) as Point)
    await browser.waitUntil(async () => (await centerOfShadow('[data-testid="mw-include-choose-filter"]')) === null, {
      timeout: 5000,
      interval: 100,
      timeoutMsg: '選んだあとも小窓が閉じない',
    })
    // 名前が Vault の中で一意なら「社内システム」、一意でなければパス（markdownEditor の TASK-87 の決まり）。どちらかを見る
    await browser.waitUntil(async () => /\[\[(案件\/)?社内システム#新基幹システム導入/.test((await readVaultFile(MEMO)) ?? ''), {
      timeout: 5000,
      interval: 100,
      timeoutMsg: '囲みの中の行が書き換わらない',
    })
    const written = (await readVaultFile(MEMO)) ?? ''
    console.log(`[TASK-108 場面 4] 囲みの行: ${written.split('\n')[3]}`)
    await browser.waitUntil(
      async () => browser.execute(() => {
        const el = document.querySelector('.workspace-leaf.mod-active [data-testid="mw-include-label"]') as HTMLElement | null
        return (el?.textContent ?? '').includes('新基幹システム導入')
      }),
      { timeout: 5000, interval: 100, timeoutMsg: 'ヘッダーの名前に新基幹システム導入が入らない' },
    )
  })

  it('場面 5（変えたのを戻す）：外のエディタで Ctrl+Z を 1 回押すと、囲みの中の行が前（[[ヘッダー元#元の案件#タスク]]）に戻る', async () => {
    await focusOuterLine('メモ')
    await browser.keys(['Control', 'z'])
    await browser.waitUntil(async () => ((await readVaultFile(MEMO)) ?? '').includes(INCLUDE_LINE), {
      timeout: 5000,
      interval: 100,
      timeoutMsg: 'Ctrl+Z で囲みが戻らない',
    })
  })

  it('場面 6（Esc で閉じる）：「変える」を開いて Esc で閉じると、小窓が消え、md は変わらない', async () => {
    const before = await readVaultFile(MEMO)
    await pressTestId('mw-include-change')
    await browser.waitUntil(async () => (await centerOfShadow('[data-testid="mw-include-choose-filter"]')) !== null, {
      timeout: 5000,
      interval: 100,
      timeoutMsg: '差し込み先の小窓が開かない',
    })
    await browser.keys(['Escape'])
    await browser.waitUntil(async () => (await centerOfShadow('[data-testid="mw-include-choose-filter"]')) === null, {
      timeout: 5000,
      interval: 100,
      timeoutMsg: 'Esc で小窓が閉じない',
    })
    expect(await readVaultFile(MEMO)).toBe(before)
  })
})
