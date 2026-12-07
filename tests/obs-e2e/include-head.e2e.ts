import { browser, expect } from '@wdio/globals'
import { deleteVaultFile, openFile, readVaultFile, writeVaultFile } from './helpers/obsidian-helpers'
import { installShadowQuery } from './helpers/shadow-query'

// 差し込みのヘッダー行（名前・開く ↗・参照先変更）を、Obsidian の実機で確かめる（M56・TASK-108。M76・TASK-122 で「中身」「変える」を廃止し、場面 1〜4・6 を置き換えた）。
// 入口は利用者の操作: ヘッダーのボタンを本物のマウスで押す・Ctrl+Z・Esc。ヘッダーの中身の値は見えている値で測る。
// 例外: 場面 9 の `[[…]]` の書き換えは editor.replaceRange（プログラムによる編集。利用者の打鍵ではない）。囲みの行へのカーソルは利用者の操作の代わりに setCursor で置く。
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

  it('場面 1（ヘッダーの中身）：名前は「元の案件 › タスク」。ボタンは左から「開く ↗」「参照先変更」。字は 11px・高さ 22px', async () => {
    const label = await browser.execute(() => {
      const el = document.querySelector('.workspace-leaf.mod-active [data-testid="mw-include-label"]') as HTMLElement | null
      return (el?.textContent ?? '').trim()
    })
    expect(label).toBe('元の案件 › タスク')
    expect(await headButtonTexts()).toEqual(['開く ↗', '参照先変更'])
    // M83・TASK-132：ボタンの高さ 20px（±1）が 2 つとも
    const btnHeights = await browser.execute(() => {
      const head = document.querySelector('.workspace-leaf.mod-active [data-testid="mw-include-head"]') as HTMLElement
      return Array.from(head.querySelectorAll('button')).map((b) => b.getBoundingClientRect().height)
    })
    expect(btnHeights.length).toBe(2)
    for (const h of btnHeights) expect(Math.abs(h - 20)).toBeLessThanOrEqual(1)
    const style = await browser.execute(() => {
      const head = document.querySelector('.workspace-leaf.mod-active [data-testid="mw-include-head"]') as HTMLElement
      const cs = getComputedStyle(head)
      return { fontSize: cs.fontSize, height: parseFloat(cs.height) }
    })
    expect(style.fontSize).toBe('11px')
    expect(Math.abs(style.height - 22)).toBeLessThanOrEqual(1)
  })

  it('場面 2（中身の隠しは無い）：ヘッダーに「中身」（mw-include-toggle）が無く、中身は隠れず、覚えの鍵（include.hidden:*）は true にならない', async () => {
    const toggles = await browser.execute(() => document.querySelectorAll('.workspace-leaf.mod-active [data-testid="mw-include-toggle"]').length)
    expect(toggles).toBe(0)
    expect(await bodyHidden()).toBe(false)
    expect(await memoryOf(HIDE_KEY)).not.toBe(true)
  })

  it('場面 3（開き直しても隠れない）：別のファイルを開いてから開き直しても、中身は見えたまま（鍵は true にならない）', async () => {
    await openFile(SOURCE)
    await openFile(MEMO)
    await browser.waitUntil(async () => (await centerOf('mw-include-head')) !== null, { timeout: 8000, interval: 200, timeoutMsg: 'ヘッダーが出ない' })
    expect(await bodyHidden()).toBe(false)
    expect(await bodyText()).toContain('元のタスク')
    expect(await memoryOf(HIDE_KEY)).not.toBe(true)
  })

  it('場面 9（参照先を md の文字で変える）：呼ぶ側の囲みの行にカーソルを置くと囲みの行が出て、[[…]] の先を書き換えると、枠の名前が新しい先に変わる', async () => {
    // 囲みの開始の行（```include。2 始まり）にカーソルを置く → mw-include-fence-line が出る
    await browser.execute(() => {
      const ed = (window as any).app.workspace.activeEditor.editor
      ed.setCursor({ line: 2, ch: 0 })
      ed.focus()
    })
    await browser.waitUntil(
      async () =>
        browser.execute(() =>
          Array.from(document.querySelectorAll('.workspace-leaf.mod-active .cm-line.mw-include-fence-line')).some((l) => (l.textContent ?? '').includes('```include')),
        ),
      { timeout: 5000, interval: 100, timeoutMsg: '囲みの行が出ない（mw-include-fence-line）' },
    )
    // 指定の行（3 始まり）の [[…]] の先を、見出しだけの先に書き換える（同じ源の「元の案件」）
    await browser.execute((oldText: string) => {
      const ed = (window as any).app.workspace.activeEditor.editor
      ed.replaceRange('[[ヘッダー元#元の案件]]', { line: 3, ch: 0 }, { line: 3, ch: oldText.length })
    }, INCLUDE_LINE)
    await browser.waitUntil(
      async () => browser.execute(() => {
        const el = document.querySelector('.workspace-leaf.mod-active [data-testid="mw-include-label"]') as HTMLElement | null
        return (el?.textContent ?? '').trim() === 'ヘッダー元 › 元の案件'
      }),
      { timeout: 5000, interval: 100 },
    ).catch(() => undefined)
    // md への保存は少し遅れる（Obsidian が書く）。書かれるまで待ってから読む
    await browser.waitUntil(async () => ((await readVaultFile(MEMO)) ?? '').includes('[[ヘッダー元#元の案件]]'), {
      timeout: 5000,
      interval: 100,
    }).catch(() => undefined)
    const label = await browser.execute(() => (document.querySelector('.workspace-leaf.mod-active [data-testid="mw-include-label"]') as HTMLElement | null)?.textContent ?? '')
    const written = (await readVaultFile(MEMO)) ?? ''
    console.log('[TASK-122 場面 9] label=' + JSON.stringify(label) + ' 囲みの行=' + JSON.stringify(written.split('\n')[3]))
    // 見出しが 1 段だけの先は「ファイル名 › 見出し」（実機の表示。「元の案件 › タスク」とは別の名前）
    expect(label.trim()).toBe('ヘッダー元 › 元の案件')
    expect(written).toContain('[[ヘッダー元#元の案件]]')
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

  it('場面 6（参照先変更の入力欄）：「参照先変更」を押すと md の文字の入力欄が出て、Esc で閉じる。md は変わらない。小窓（mw-include-choose*）は 0 個', async () => {
    const before = await readVaultFile(MEMO)
    await pressTestId('mw-include-retarget')
    await browser.waitUntil(async () => (await centerOf('mw-include-retarget-row')) !== null, {
      timeout: 5000,
      interval: 100,
      timeoutMsg: '参照先変更の入力欄が出ない',
    })
    const choosers = await browser.execute(() => document.querySelectorAll('[data-testid^="mw-include-choose"]').length)
    expect(choosers).toBe(0)
    await browser.keys(['Escape'])
    await browser.waitUntil(async () => (await centerOf('mw-include-retarget-row')) === null, {
      timeout: 5000,
      interval: 100,
      timeoutMsg: 'Esc で入力欄が閉じない',
    })
    expect(await readVaultFile(MEMO)).toBe(before)
  })
})
