import { browser, expect } from '@wdio/globals'
import { deleteVaultFile, openFile, writeVaultFile } from './helpers/obsidian-helpers'

// 2026-12-01 の要望（editor）の見出しと差し込みのヘッダーを、Obsidian の実機で確かめる（M76・TASK-122）。
// 見出し: 外のエディタの見出しの # が、カーソルがあっても出ない・題の左端が動かない・見出し 1 の帯・ソースモードでは # が見える・差し込みの中でも # が出ない。
// ヘッダー: 「開く ↗」と「参照先変更」の 2 つ（中身・変えるは無い）。入口は利用者の操作（カーソルの移動・Ctrl+Q）。
// 試験の md は before で書き、after で消す。待ちは見える合図で行い、「0.3 秒後」「2 秒後」の確かめだけ固定の待ちを使う。

const MEMO = '会議/見出し試験.md'
const SOURCE = '案件/見出し元.md'
const MEMO_TEXT = '# 案件の題\n- [ ] 先頭のタスク\n## 節の題\n- [ ] 節のタスク\n### 小さい題\n\n```include\n[[見出し元#元の案件]]\n```\n'
const SOURCE_TEXT = '# 元の案件\n## タスク\n- [ ] 元のタスク\n'

/** 外のエディタ（アクティブな md）のカーソルを置き、フォーカスする */
async function setOuterCursor(line: number, ch: number): Promise<void> {
  await browser.execute((l: number, c: number) => {
    const ed = (window as any).app.workspace.activeEditor.editor
    ed.setCursor({ line: l, ch: c })
    ed.focus()
  }, line, ch)
}

/** 題（text）の左端（px）。見つからなければ null */
async function titleLeft(text: string): Promise<number | null> {
  return browser.execute((t: string) => {
    const leaf = document.querySelector('.workspace-leaf.mod-active') as HTMLElement
    const line = Array.from(leaf.querySelectorAll<HTMLElement>('.cm-line')).find(
      (l) => !l.closest('[data-testid="mw-include-body"]') && (l.textContent ?? '').includes(t),
    )
    if (!line) return null
    const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const s = (n.textContent ?? '').indexOf(t)
      if (s >= 0) {
        const r = document.createRange()
        r.setStart(n, s)
        r.setEnd(n, s + t.length)
        return r.getBoundingClientRect().left
      }
    }
    return null
  }, text)
}

/** 外の、text を含む行に見えている # の数（.cm-formatting-header の幅が 0 より大きいもの） */
async function visibleHashes(text: string): Promise<number> {
  return browser.execute((t: string) => {
    const leaf = document.querySelector('.workspace-leaf.mod-active') as HTMLElement
    const line = Array.from(leaf.querySelectorAll<HTMLElement>('.cm-line')).find(
      (l) => !l.closest('[data-testid="mw-include-body"]') && (l.textContent ?? '').includes(t),
    )
    if (!line) return -1
    return Array.from(line.querySelectorAll<HTMLElement>('.cm-formatting-header')).filter((m) => m.offsetWidth > 0).length
  }, text)
}

/** 外の見出し 1 の行（mw-h1 が付いた行）の文字と背景の計算値 */
async function h1Lines(): Promise<{ text: string; bg: string }[]> {
  return browser.execute(() => {
    const leaf = document.querySelector('.workspace-leaf.mod-active') as HTMLElement
    return Array.from(leaf.querySelectorAll<HTMLElement>('.cm-line.mw-h1')).map((l) => ({
      text: (l.textContent ?? '').trim(),
      bg: getComputedStyle(l).backgroundColor,
    }))
  })
}

/** 差し込みの中（mw-include-body）の、見えている # の数 */
async function bodyVisibleHashes(): Promise<{ lines: number; hashes: number }> {
  return browser.execute(() => {
    const body = document.querySelector('.workspace-leaf.mod-active [data-testid="mw-include-body"]') as HTMLElement | null
    if (!body) return { lines: -1, hashes: -1 }
    const lines = Array.from(body.querySelectorAll<HTMLElement>('.cm-line'))
    const hashes = lines.flatMap((l) => Array.from(l.querySelectorAll<HTMLElement>('.cm-formatting-header'))).filter((m) => m.offsetWidth > 0).length
    return { lines: lines.length, hashes }
  })
}

/** 差し込みのヘッダーの、ボタンの文字（左から） */
async function headButtonTexts(): Promise<string[]> {
  return browser.execute(() => {
    const head = document.querySelector('.workspace-leaf.mod-active [data-testid="mw-include-head"]') as HTMLElement | null
    return Array.from(head?.querySelectorAll('button') ?? []).map((b) => (b.textContent ?? '').trim())
  })
}

describe('見出しと差し込みのヘッダー（Obsidian の実機。2026-12-01 の要望）', () => {
  before(async () => {
    await writeVaultFile(SOURCE, SOURCE_TEXT)
    await writeVaultFile(MEMO, MEMO_TEXT)
    await openFile(MEMO)
    await browser.waitUntil(async () => (await titleLeft('案件の題')) !== null, { timeout: 8000, interval: 200, timeoutMsg: '見出しの行が出ない' })
  })

  after(async () => {
    await deleteVaultFile(SOURCE)
    await deleteVaultFile(MEMO)
  })

  it('場面 ①（カーソルが題の中）：見出し 2 の行にカーソルを置いても、その行の # は出ない（0.3 秒後）', async () => {
    await setOuterCursor(2, 3)
    await browser.pause(300)
    expect(await visibleHashes('節の題')).toBe(0)
  })

  it('場面 ②（題が動かない）：カーソルが別の行にあるときと置いたときで、題の左端は 0.5px 以内に同じ。2 秒後も動かない', async () => {
    await setOuterCursor(1, 0)
    await browser.pause(300)
    const away = await titleLeft('節の題')
    await setOuterCursor(2, 3)
    await browser.pause(300)
    const on = await titleLeft('節の題')
    expect(away).not.toBeNull()
    expect(on).not.toBeNull()
    expect(Math.abs((away ?? 0) - (on ?? 0))).toBeLessThanOrEqual(0.5)
    await browser.pause(2000)
    const later = await titleLeft('節の題')
    expect(Math.abs((later ?? 0) - (on ?? 0))).toBeLessThanOrEqual(0.5)
  })

  it('場面 ③（見出し 1 の帯）：見出し 1 の行にだけ mw-h1 が付き、背景は --mw-accent の 12% の色（alpha 0.12）。見出し 2・3 には付かない', async () => {
    const lines = await h1Lines()
    console.log('[editor-20261201 記録] mw-h1 の行: ' + JSON.stringify(lines))
    expect(lines.map((l) => l.text)).toEqual(['案件の題'])
    // 期待の色: 同じ画面の中で --mw-accent の 12% の混色を解いた値（probe。計算値の書き方の差に左右されないよう、同じ書き方で比べる）
    const expected = await browser.execute(() => {
      const leaf = document.querySelector('.workspace-leaf.mod-active') as HTMLElement
      const p = document.createElement('div')
      p.style.background = 'color-mix(in srgb, var(--mw-accent) 12%, transparent)'
      leaf.appendChild(p)
      const v = getComputedStyle(p).backgroundColor
      p.remove()
      return v
    })
    expect(lines[0].bg).toBe(expected)
  })

  it('場面 ④（ソースモードは # が見える）：Ctrl+Q でソースモードにすると節の題の # が見え、もう一度 Ctrl+Q でライブプレビューに戻ると見えなくなる', async () => {
    await setOuterCursor(0, 0)
    await browser.keys(['Control', 'q'])
    await browser.waitUntil(async () => (await visibleHashes('節の題')) > 0, { timeout: 5000, interval: 200, timeoutMsg: 'ソースモードで # が見えない' })
    await browser.keys(['Control', 'q'])
    await browser.waitUntil(async () => (await visibleHashes('節の題')) === 0, { timeout: 5000, interval: 200, timeoutMsg: 'ライブプレビューに戻っても # が出たまま' })
  })

  it('場面 ⑤（差し込みの中の見出し）：差し込みの中の見出しの # は、ライブプレビューで出ない（見出しの行があることを先に確かめる）', async () => {
    await browser.waitUntil(async () => (await bodyVisibleHashes()).lines > 0, { timeout: 8000, interval: 200, timeoutMsg: '差し込みの中身が出ない' })
    const body = await bodyVisibleHashes()
    console.log('[editor-20261201 記録] 差し込みの中: ' + JSON.stringify(body))
    expect(body.lines).toBeGreaterThan(0)
    expect(body.hashes).toBe(0)
  })

  it('場面 ⑥⑧（ヘッダー）：差し込みのヘッダーのボタンは「開く ↗」と「参照先変更」の 2 つ。字は 11px・高さは 22px（±1）', async () => {
    await browser.waitUntil(async () => (await headButtonTexts()).length > 0, { timeout: 8000, interval: 200, timeoutMsg: 'ヘッダーが出ない' })
    expect(await headButtonTexts()).toEqual(['開く ↗', '参照先変更'])
    const style = await browser.execute(() => {
      const head = document.querySelector('.workspace-leaf.mod-active [data-testid="mw-include-head"]') as HTMLElement
      const cs = getComputedStyle(head)
      return { fontSize: cs.fontSize, height: parseFloat(cs.height) }
    })
    expect(style.fontSize).toBe('11px')
    expect(Math.abs(style.height - 22)).toBeLessThanOrEqual(1)
  })

  it('場面 ⑦（廃止の確かめ）：ヘッダーに「中身」（mw-include-toggle）・「変える」（mw-include-change）・小窓（mw-include-choose*）が 0 個', async () => {
    const counts = await browser.execute(() => {
      const root = document.querySelector('.workspace-leaf.mod-active') as HTMLElement
      const n = (sel: string) => root.querySelectorAll(sel).length
      return {
        toggle: n('[data-testid="mw-include-toggle"]'),
        change: n('[data-testid="mw-include-change"]'),
        choose: n('[data-testid^="mw-include-choose"]'),
      }
    })
    expect(counts).toEqual({ toggle: 0, change: 0, choose: 0 })
  })
})
