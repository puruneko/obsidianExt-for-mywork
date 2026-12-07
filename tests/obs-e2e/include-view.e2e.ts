import { browser, expect } from '@wdio/globals'
import { openFile, readVaultFile, writeVaultFile } from './helpers/obsidian-helpers'

// 差し込みの中と外を矢印キーで行き来し、囲みの文字が現れる動き・入れ子の自動読み込み・中の Alt+Q を、Obsidian の実機で確かめる（M40・TASK-93）。
// 矢印キー・Alt+Q は browser.keys で本物のキーを送る（デモでは確かめられなかった、Obsidian 側のキーの処理を通す）。
// 試験の md は before で writeVaultFile で書く。このファイル専用の名前にして、ほかの spec の md と重ならないようにする。

const VIEW_SOURCE = '案件/見る差し込み元.md'
const VIEW_MEMO = '会議/見る差し込み試験.md'
const NEST_INNER = '案件/見る入れ子の元.md'
const NEST_MID = '案件/見る入れ子の中.md'
const NEST_MEMO = '会議/見る入れ子試験.md'

const SOURCE_TEXT = '# 見る元の案件\n## タスク\n- [>] 見る元のタスク\n  - @期限: 2026-11-17\n'
// 行番号: 0 見出し・1 空・2 前の行（差し込みの直前）・3 囲みの開始・4 差し込みの指定・5 囲みの終わり・6 後の行（直後）
const MEMO_TEXT = ['# 見る差し込み試験', '', '前の行', '```include', '[[見る差し込み元#見る元の案件#タスク]]', '```', '後の行', ''].join('\n')
const INNER_TEXT = '# 入れ子の元\n## 中身\n- [ ] 入れ子のタスク\n'
const MID_TEXT = '# 中間\n## 中身\n```include\n[[見る入れ子の元#入れ子の元#中身]]\n```\n'
const NEST_MEMO_TEXT = '# 入れ子試験\n\n```include\n[[見る入れ子の中#中間#中身]]\n```\n'

async function open(path: string): Promise<void> {
  await openFile(path)
  await browser.waitUntil(
    async () =>
      browser.execute(
        (p: string) => (window as any).app.workspace.getLeavesOfType('markdown').some((l: any) => l.view.file?.path === p && !!l.view.editor?.getValue),
        path,
      ),
    { timeout: 5000, interval: 100 },
  )
}

/** 索引に、そのファイルの文字（text）が入ったか（差し込みの元を読めるように） */
async function waitIndexed(path: string, text: string): Promise<void> {
  await browser.waitUntil(
    async () =>
      browser.execute(
        (p: string, t: string) => ((window as any).app.plugins.plugins['mywork'].index.index.doc(p)?.text ?? '').includes(t),
        path,
        text,
      ),
    { timeout: 5000, interval: 100, timeoutMsg: `索引に ${path} が入らない` },
  )
}

/** 外のエディタ（アクティブな md）のカーソルを、line・ch に置き、フォーカスする */
async function outerCursor(line: number, ch: number): Promise<void> {
  await browser.execute(
    (l: number, c: number) => {
      const e = (window as any).app.workspace.activeEditor.editor
      e.setCursor({ line: l, ch: c })
      e.focus()
      return null
    },
    line,
    ch,
  )
}

/** 外のエディタのカーソル位置（Obsidian の Editor の行と列） */
async function outerPos(): Promise<{ line: number; ch: number }> {
  return browser.execute(() => {
    const c = (window as any).app.workspace.activeEditor.editor.getCursor()
    return { line: c.line as number, ch: c.ch as number }
  })
}

/** フォーカスが中の差し込みのエディタ（mw-include-body の中）にあるか */
async function focusInner(): Promise<boolean> {
  return browser.execute(() => !!(document.activeElement as HTMLElement | null)?.closest('.workspace-leaf.mod-active [data-testid="mw-include-body"]'))
}

/**
 * 中のエディタのカーソル位置。index は中の行の番号（0 始まり）、col は行の中の列、count は中の行数。
 * 中にフォーカスがなければ null
 */
async function innerCaret(): Promise<{ index: number; col: number; end: number; count: number } | null> {
  return browser.execute(() => {
    const body = document.querySelector('.workspace-leaf.mod-active [data-testid="mw-include-body"]') as HTMLElement | null
    const sel = window.getSelection()
    if (!body || !sel || !sel.anchorNode || !body.contains(sel.anchorNode)) return null
    const lines = Array.from(body.querySelectorAll('.cm-line')) as HTMLElement[]
    const line = lines.find((l) => l.contains(sel.anchorNode as Node))
    if (!line) return null
    const r = document.createRange()
    r.setStart(line, 0)
    r.setEnd(sel.anchorNode, sel.anchorOffset)
    // end は、行の末尾の値（2026-11-17）の直後の列。画面には後ろに「超過」などの装飾も出るので、行の全部の長さでは比べない
    const VALUE = '2026-11-17'
    const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT)
    let last: Text | null = null
    for (let n = walker.nextNode(); n; n = walker.nextNode()) if ((n.textContent ?? '').includes(VALUE)) last = n as Text
    let end = -1
    if (last) {
      const e = document.createRange()
      e.setStart(line, 0)
      e.setEnd(last, (last.textContent ?? '').lastIndexOf(VALUE) + VALUE.length)
      end = e.toString().length
    }
    return { index: lines.indexOf(line), col: r.toString().length, end, count: lines.length }
  })
}

/** 差し込みの枠の中の文字（見えているもの）。枠の中の body の文字 */
async function frameText(): Promise<string> {
  return browser.execute(() => {
    const root = document.querySelector('.workspace-leaf.mod-active') as HTMLElement
    return (root.querySelector('[data-testid="mw-include-body"]')?.textContent ?? '').trim()
  })
}

async function waitFrame(includes: string): Promise<void> {
  await browser.waitUntil(async () => (await frameText()).includes(includes), {
    timeout: 8000,
    interval: 200,
    timeoutMsg: `差し込みの枠に「${includes}」が出ない（出ている文字: ${await frameText()}）`,
  })
}

/** 囲みの開始の行（```include）が、外のエディタに見えているか（囲みの行に、カーソルが触れたときの印） */
async function fenceVisible(): Promise<boolean> {
  return browser.execute(() =>
    Array.from(document.querySelectorAll('.workspace-leaf.mod-active .cm-line.mw-include-fence-line')).some((l) =>
      (l.textContent ?? '').includes('```include'),
    ),
  )
}

/** 中のタスクの行の、文字の中央をクリックして、中のエディタにカーソルを置く（Alt+Q の前。行の右端は使わない） */
async function clickInnerTask(text: string): Promise<void> {
  const p = await browser.execute((t: string) => {
    const body = document.querySelector('.workspace-leaf.mod-active [data-testid="mw-include-body"]') as HTMLElement
    const line = Array.from(body.querySelectorAll('.cm-line')).find((l) => (l.textContent ?? '').includes(t)) as HTMLElement
    const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const at = (n.textContent ?? '').indexOf(t[0])
      if (at < 0) continue
      const range = document.createRange()
      range.setStart(n, at)
      range.setEnd(n, at + 1)
      const r = range.getBoundingClientRect()
      return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }
    }
    throw new Error(`行の中に文字が見つからない: ${t}`)
  }, text)
  await browser.action('pointer', { parameters: { pointerType: 'mouse' } }).move({ x: p.x, y: p.y }).down().up().perform()
}

describe('差し込みの中と外を、矢印キーで行き来し、囲みの文字・入れ子・中の Alt+Q を確かめる（Obsidian の実機）', () => {
  before(async () => {
    await writeVaultFile(VIEW_SOURCE, SOURCE_TEXT)
    await writeVaultFile(VIEW_MEMO, MEMO_TEXT)
    await writeVaultFile(NEST_INNER, INNER_TEXT)
    await writeVaultFile(NEST_MID, MID_TEXT)
    await writeVaultFile(NEST_MEMO, NEST_MEMO_TEXT)
    await waitIndexed(VIEW_SOURCE, '見る元のタスク')
    await waitIndexed(NEST_INNER, '入れ子のタスク')
    await waitIndexed(NEST_MID, '見る入れ子の元')
    await open(VIEW_MEMO)
    await waitFrame('見る元のタスク')
  })

  it('場面 1：直前の行の行末で ↓ → 中のエディタにフォーカスが移り、カーソルが中の先頭になる', async () => {
    await outerCursor(2, 3)
    await browser.keys(['ArrowDown'])
    await browser.waitUntil(async () => focusInner(), { timeout: 3000, interval: 100, timeoutMsg: '↓ で中のエディタに移らない' })
    await browser.waitUntil(
      async () => {
        const c = await innerCaret()
        return c !== null && c.index === 0 && c.col === 0
      },
      { timeout: 3000, interval: 100, timeoutMsg: '中に移ったとき、カーソルが中の先頭にない' },
    )
  })

  it('場面 1（戻る）：中の先頭で ↑ → 外のカーソルが直前の行の行末に戻る', async () => {
    await clickInnerTask('見る元のタスク')
    await browser.keys(['Home'])
    // 置き換え（TASK-144。M94：中が Obsidian の埋め込みエディタ＝外と同じ体験）：前の期待は「Home で行の先頭（col 0）」。
    // Obsidian の Home は、行頭の記号（- [>] ）の後ろ（文字の先頭）へ動く（外のエディタと同じ）。今の期待は「先頭の行（index 0）で、col が 0 より大きい（記号の後ろ）」。
    // 先頭の行にいること・そこから ↑ で外へ戻ることの確かめはそのまま
    await browser.waitUntil(
      async () => {
        const c = await innerCaret()
        return c !== null && c.index === 0 && c.col > 0
      },
      { timeout: 3000, interval: 100, timeoutMsg: `Home で中の先頭の行（記号の後ろ）に行かない（今: ${JSON.stringify(await innerCaret())}）` },
    )
    await browser.keys(['ArrowUp'])
    await browser.waitUntil(async () => !(await focusInner()), { timeout: 3000, interval: 100, timeoutMsg: '中の先頭で ↑ を押しても外に戻らない' })
    expect(await outerPos()).toEqual({ line: 2, ch: 3 })
  })

  it('場面 2：中の末尾で ↓ → 外のカーソルが直後の行の行頭に移る', async () => {
    await clickInnerTask('@期限')
    await browser.keys(['End'])
    await browser.waitUntil(
      async () => {
        const c = await innerCaret()
        return c !== null && c.index === c.count - 1 && c.col === c.end
      },
      { timeout: 3000, interval: 100, timeoutMsg: '中の末尾に行かない' },
    )
    await browser.keys(['ArrowDown'])
    await browser.waitUntil(async () => !(await focusInner()), { timeout: 3000, interval: 100, timeoutMsg: '中の末尾で ↓ を押しても外に出ない' })
    expect(await outerPos()).toEqual({ line: 6, ch: 0 })
  })

  it('場面 2（戻る）：直後の行の行頭で ↑ → 中の末尾に戻る', async () => {
    await outerCursor(6, 0)
    await browser.keys(['ArrowUp'])
    await browser.waitUntil(async () => focusInner(), { timeout: 3000, interval: 100, timeoutMsg: '直後の行の行頭で ↑ を押しても中に戻らない' })
    await browser.waitUntil(
      async () => {
        const c = await innerCaret()
        return c !== null && c.index === c.count - 1 && c.col === c.end
      },
      { timeout: 3000, interval: 100, timeoutMsg: '中に戻ったとき、カーソルが中の末尾にない' },
    )
  })

  it('場面 3：外のカーソルを囲みの開始の行に置くと ```include の行が見え、中身も見えたまま。外へ動かすと消え、中のエディタは作り直されない', async () => {
    // 中のエディタに印を付け、作り直されたら印が消えることで確かめる
    await browser.execute(() => {
      const ed = document.querySelector('.workspace-leaf.mod-active [data-testid="mw-include-body"] .cm-editor') as HTMLElement
      ed.dataset.mwMark = 'same'
      return null
    })
    await outerCursor(3, 0)
    await browser.waitUntil(async () => fenceVisible(), { timeout: 3000, interval: 100, timeoutMsg: 'カーソルを囲みの開始の行に置いても ```include の行が見えない' })
    expect(await frameText()).toContain('見る元のタスク')
    await outerCursor(0, 0)
    await browser.waitUntil(async () => !(await fenceVisible()), { timeout: 3000, interval: 100, timeoutMsg: '外へ動かしても ```include の行が消えない' })
    const mark = await browser.execute(() => (document.querySelector('.workspace-leaf.mod-active [data-testid="mw-include-body"] .cm-editor') as HTMLElement | null)?.dataset.mwMark ?? null)
    expect(mark).toBe('same')
  })

  it('場面 5：中のタスクの行で Alt+Q → WIP（[>]）から DONE（[x]）・TODO（[ ]）と変わり、元のファイルに書かれる。差し込み試験の md は変わらない', async () => {
    // 中のタスクをクリックして中にフォーカスを置く（矢印キーの行き来は場面 1・2 が確かめる）
    await clickInnerTask('見る元のタスク')
    await browser.waitUntil(async () => focusInner(), { timeout: 3000, interval: 100, timeoutMsg: '中のタスクをクリックしても中にフォーカスが来ない' })
    await browser.keys(['Alt', 'q'])
    await browser.waitUntil(async () => ((await readVaultFile(VIEW_SOURCE)) ?? '').includes('- [x] 見る元のタスク'), {
      timeout: 5000,
      interval: 100,
      timeoutMsg: '中の Alt+Q で DONE（[x]）にならない',
    })
    await clickInnerTask('見る元のタスク')
    await browser.keys(['Alt', 'q'])
    await browser.waitUntil(async () => ((await readVaultFile(VIEW_SOURCE)) ?? '').includes('- [ ] 見る元のタスク'), {
      timeout: 5000,
      interval: 100,
      timeoutMsg: '中の Alt+Q で TODO（[ ]）に戻らない',
    })
    expect(await readVaultFile(VIEW_MEMO)).toBe(MEMO_TEXT)
  })

  it('場面 4：入れ子の差し込みは、ボタン（mw-include-load）なしで、入れ子の中身が見える', async () => {
    await open(NEST_MEMO)
    await waitFrame('入れ子のタスク')
    const loads = await browser.execute(() => document.querySelectorAll('.workspace-leaf.mod-active [data-testid="mw-include-load"]').length)
    expect(loads).toBe(0)
  })
})
