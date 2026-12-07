import { browser, expect } from '@wdio/globals'
import { deleteVaultFile, openFile, readVaultFile, writeVaultFile } from './helpers/obsidian-helpers'

// 差し込みの中の Tab・Shift+Tab を、外のエディタ（Obsidian の本物）と並べ比べる（M76・TASK-121）。
// 同じ spec を「直す前」（build を挟まない今の main.js）と「直した後」（npm run build で作り直した main.js）で動かす。
// 記録: 誰が Tab を取ったか（window の捕捉・泡の段階）・押した後のフォーカスの位置・源（案件/Tab元.md）と呼ぶ側（会議/Tab試験.md）の文字。
// 入口は利用者の操作: 外は行へのカーソルと本物の Tab、中は本物のマウスのクリックと本物の Tab・Shift+Tab。
// 試験の md は before で書き、after で消す。待ちは「源が変わる」「フォーカスが中に入る」の合図で行う。

const SOURCE = '案件/Tab元.md'
const MEMO = '会議/Tab試験.md'

const SOURCE_TEXT = '# 元の案件\n## タスク\n- [ ] 親\n  - [ ] 子\n- [ ] 兄弟\n'
const MEMO_TEXT = '# Tab 試験\n\n```include\n[[Tab元#元の案件#タスク]]\n```\n\n## メモ\n'
const OUTER_LINE = 4 // 「- [ ] 兄弟」の行（0 始まり）
const INNER_TEXT = '兄弟'

type Point = { x: number; y: number }
type Focus = { tag: string; cls: string; inBody: boolean; inHead: boolean; testid: string | null }

// 場面 A で取った、外の Tab の結果（場面 B・C の基準）
let OUTSIDE = ''

/** 外のエディタの文字（今のアクティブなエディタ） */
async function outerText(): Promise<string> {
  return browser.execute(() => (window as any).app.workspace.activeEditor?.editor?.getValue() ?? '')
}

/** 外のエディタのカーソルを行の先頭に置き、フォーカスする（Tab を本物のキーで送るため） */
async function setOuterCursor(line: number): Promise<void> {
  await browser.execute((l: number) => {
    const ed = (window as any).app.workspace.activeEditor.editor
    ed.setCursor({ line: l, ch: 0 })
    ed.focus()
  }, line)
}

/** 今のフォーカス（document.activeElement）の場所 */
async function focusState(): Promise<Focus> {
  return browser.execute(() => {
    const el = document.activeElement as HTMLElement | null
    return {
      tag: el?.tagName ?? '',
      cls: (el?.className?.toString?.() ?? '').slice(0, 80),
      inBody: !!el?.closest('.workspace-leaf.mod-active [data-testid="mw-include-body"]'),
      inHead: !!el?.closest('.workspace-leaf.mod-active [data-testid="mw-include-head"]'),
      testid: el?.closest('[data-testid]')?.getAttribute('data-testid') ?? null,
    }
  })
}

/** Tab の記録を始める。window の捕捉段階（最初）と泡の段階（最後）で、誰が Tab を取ったかを残す */
async function installTabLog(): Promise<void> {
  await browser.execute(() => {
    const w = window as any
    w.__tabLog = []
    if (w.__tabHooked) return
    w.__tabHooked = true
    const who = (e: Event) => {
      const t = e.target as HTMLElement | null
      return {
        target: (t?.className?.toString?.() || t?.tagName || '').slice(0, 80),
        inBody: !!t?.closest?.('[data-testid="mw-include-body"]'),
      }
    }
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') w.__tabLog.push({ phase: '捕捉', ...who(e) })
    }, true)
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') w.__tabLog.push({ phase: '泡', defaultPrevented: e.defaultPrevented, ...who(e) })
    }, false)
  })
}

async function tabLog(): Promise<unknown[]> {
  return browser.execute(() => (window as any).__tabLog ?? [])
}

/** 差し込みの中の、text の文字の中央（なければ null） */
async function innerTextCenter(text: string): Promise<Point | null> {
  return browser.execute((t: string) => {
    const body = document.querySelector('.workspace-leaf.mod-active [data-testid="mw-include-body"]') as HTMLElement | null
    if (!body) return null
    const line = Array.from(body.querySelectorAll<HTMLElement>('.cm-line')).find((l) => (l.textContent ?? '').includes(t))
    if (!line) return null
    const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const s = (n.textContent ?? '').indexOf(t)
      if (s >= 0) {
        const r = document.createRange()
        r.setStart(n, s)
        r.setEnd(n, s + t.length)
        const b = r.getBoundingClientRect()
        return { x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) }
      }
    }
    return null
  }, text)
}

/** 点を、本物のマウスで押す（mousedown → mouseup） */
async function pressAt(p: Point): Promise<void> {
  await browser.action('pointer', { parameters: { pointerType: 'mouse' } }).move({ x: p.x, y: p.y }).down().up().perform()
}

describe('差し込みの中の Tab・Shift+Tab（Obsidian の実機。外と並べ比べる）', () => {
  // 外のエディタの字下げを、task の仮定①（半角スペース 2 つ・タブを使う OFF）に揃える。vault の既定はタブ文字で、
  // そのままだと外と中の字下げの文字が違って並べ比べにならない。終わったら元の設定に戻す
  let savedUseTab: unknown = true
  let savedTabSize: unknown = 4

  before(async () => {
    const saved = await browser.execute(() => {
      const v = (window as any).app.vault
      return { useTab: v.getConfig('useTab'), tabSize: v.getConfig('tabSize') }
    })
    savedUseTab = saved.useTab ?? true
    savedTabSize = saved.tabSize ?? 4
    await browser.execute(() => {
      const v = (window as any).app.vault
      v.setConfig('useTab', false)
      v.setConfig('tabSize', 2)
    })
    await writeVaultFile(SOURCE, SOURCE_TEXT)
    await writeVaultFile(MEMO, MEMO_TEXT)
  })

  after(async () => {
    await deleteVaultFile(SOURCE)
    await deleteVaultFile(MEMO)
    await browser.execute((u: unknown, s: unknown) => {
      const v = (window as any).app.vault
      v.setConfig('useTab', u)
      v.setConfig('tabSize', s)
    }, savedUseTab, savedTabSize)
  })

  it('場面 A（基準）：外のエディタで「- [ ] 兄弟」の行で Tab → 源が字下げされる（OUTSIDE を記録）', async () => {
    await openFile(SOURCE)
    await browser.waitUntil(async () => (await outerText()).includes(INNER_TEXT), { timeout: 5000, interval: 100, timeoutMsg: '外のエディタに兄弟が出ない' })
    await setOuterCursor(OUTER_LINE)
    await browser.keys(['Tab'])
    await browser.waitUntil(async () => (await outerText()) !== SOURCE_TEXT, { timeout: 3000, interval: 100, timeoutMsg: '外の Tab で字下げされない' })
    OUTSIDE = await outerText()
    console.log('[include-tab 記録] 場面A OUTSIDE=' + JSON.stringify(OUTSIDE))
    expect(OUTSIDE).toContain('兄弟')
    expect(OUTSIDE).not.toBe(SOURCE_TEXT)

    // 元の文字に戻す（場面 B の基準を揃える）。源を外のエディタで開いたままなので、writeVaultFile で書くと
    // 外のエディタが保持している文字（A の Tab 後）で保存し直して上書きされる。そのため外のエディタに元の文字を入れ、
    // Obsidian が保存するまで少し待つ
    await browser.execute((t: string) => (window as any).app.workspace.activeEditor.editor.setValue(t), SOURCE_TEXT)
    await browser.pause(2500)
    await browser.waitUntil(async () => (await readVaultFile(SOURCE)) === SOURCE_TEXT, { timeout: 3000, interval: 100, timeoutMsg: '源を元に戻せない' })
  })

  it('場面 B（中の Tab）：中の「兄弟」の行で Tab → フォーカスは中に残り、源は外と同じ字下げになり、呼ぶ側の md は変わらない（INSIDE を記録）', async () => {
    await openFile(MEMO)
    await browser.waitUntil(async () => (await innerTextCenter(INNER_TEXT)) !== null, { timeout: 8000, interval: 200, timeoutMsg: '差し込みの中に兄弟が出ない' })
    await pressAt((await innerTextCenter(INNER_TEXT))!)
    await browser.waitUntil(async () => (await focusState()).inBody, { timeout: 3000, interval: 100, timeoutMsg: '中のクリックでフォーカスが中に入らない' })

    // 前提: 源は元の文字（場面 A のあとに戻してある）。ここで違えば、場面 B の結果は当てにならない
    expect(await readVaultFile(SOURCE)).toBe(SOURCE_TEXT)

    const memoBefore = await readVaultFile(MEMO)
    await installTabLog()
    await browser.keys(['Tab'])
    // 期待する字下げの文字（外の Tab の結果）になるまで待つ（中の Tab の書き戻しの合図）。届かなければ、その結果を記録する
    await browser.waitUntil(async () => (await readVaultFile(SOURCE)) === OUTSIDE, { timeout: 3000, interval: 100 }).catch(() => undefined)

    const inside = (await readVaultFile(SOURCE)) ?? ''
    const focus = await focusState()
    const log = await tabLog()
    const memoAfter = await readVaultFile(MEMO)
    console.log('[include-tab 記録] 場面B ' + JSON.stringify({ INSIDE: inside, focus, log, memoSame: memoBefore === memoAfter }))

    expect(inside).toBe(OUTSIDE)
    expect(focus.inBody).toBe(true)
    expect(memoAfter).toBe(memoBefore)
  })

  it('場面 C（Shift+Tab）：続けて Shift+Tab で源が元の文字に戻り、フォーカスは mw-include-head の中（開く ↗）に移らない', async () => {
    await installTabLog()
    await browser.keys(['Shift', 'Tab'])
    await browser.waitUntil(async () => (await readVaultFile(SOURCE)) === SOURCE_TEXT, { timeout: 3000, interval: 100 }).catch(() => undefined)

    const back = (await readVaultFile(SOURCE)) ?? ''
    const focus = await focusState()
    const log = await tabLog()
    console.log('[include-tab 記録] 場面C ' + JSON.stringify({ BACK: back, focus, log }))

    expect(back).toBe(SOURCE_TEXT)
    expect(focus.inHead).toBe(false)
  })
})
