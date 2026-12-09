import { browser, expect } from '@wdio/globals'
import { deleteVaultFile, openFile, writeVaultFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

// Ctrl+Space の一覧の「差し込み」（M81）を、利用者の操作どおりに実機で確かめる（M83・TASK-134）。
// 入口は利用者の操作: Ctrl+Space・↓・Enter・キー入力・Ctrl+Z・Alt+Q。試験用の md は spec だけの名前で、after で消す。

const SRC = '案件/keysrc.md'
const MEMO = '会議/差し込み入力.md'
const SRC_TEXT = '# proj\n## tasks\n- [ ] item\n'
const ORIG = '# 入力試験\n\n前の行\n\n後の行\n'
// 挿入の結果: 空の行 3 が「```include」「[[]]」「```」の 3 行に置き換わる（前後の行は変わらない。カーソルは [[ と ]] の間＝4 行目の 2 文字目）。
// task の本文の期待（``` の後に空の行）は、「空の行を 3 行にする」と食い違っていたので、規則のほうに合わせた（実装メモに記録）
const INSERTED = '# 入力試験\n\n前の行\n```include\n[[]]\n```\n後の行\n'
const BLANK_LINE = 3
const CTRL_SPACE = ['Control', ' ']
const ALT_Q_SOURCE = ['Alt', 'q'] // ソースモードの切り替え（2026-12-09 に Alt+Q から）

async function helpersNow(): Promise<{ picker: number; suggest: number }> {
  return browser.execute(() => {
    const w = window as unknown as MwWin
    return { picker: w.mwqa('[data-testid="mw-picker"]').length, suggest: w.mwqa('[data-testid="mw-suggest"]').length }
  })
}

/** 一覧の項目の名前（今の選択の印つき） */
async function items(): Promise<{ label: string; selected: boolean }[]> {
  return browser.execute(() => {
    const w = window as unknown as MwWin
    return w.mwqa('[data-testid="mw-suggest-item"]').map((e) => ({
      label: (e.querySelector('[data-testid="mw-suggest-label"]')?.textContent ?? '').replace('（今）', '').trim(),
      selected: e.getAttribute('aria-selected') === 'true',
    }))
  })
}

async function suggestText(): Promise<string> {
  return browser.execute(() => (window as unknown as MwWin).mwqa('[data-testid="mw-suggest"]').map((e) => e.textContent ?? '').join('\n'))
}

async function viewState(): Promise<{ mode: string; source: boolean }> {
  return browser.execute(() => {
    const s = (window as any).app.workspace.activeLeaf.view.getState()
    return { mode: s.mode as string, source: s.source === true }
  })
}

async function frameCount(): Promise<number> {
  return browser.execute(() => document.querySelectorAll('.workspace-leaf.mod-active .mw-include-host').length)
}

async function modalCount(): Promise<number> {
  return browser.execute(() => document.querySelectorAll('.modal-container').length)
}

/** 試験の md のエディタの文字 */
async function memoText(): Promise<string> {
  return browser.execute((p: string) => {
    const leaf = (window as any).app.workspace.getLeavesOfType('markdown').find((l: any) => l.view.file?.path === p)
    return leaf ? (leaf.view.editor.getValue() as string) : ''
  }, MEMO)
}

/** 試験の md のエディタのカーソル（行・列）。フォーカスも置く */
async function placeCursor(line: number, ch: number): Promise<void> {
  await browser.execute(
    (p: string, l: number, c: number) => {
      const leaf = (window as any).app.workspace.getLeavesOfType('markdown').find((x: any) => x.view.file?.path === p)
      ;(window as any).app.workspace.setActiveLeaf(leaf, { focus: true })
      leaf.view.editor.setCursor({ line: l, ch: c })
      leaf.view.editor.cm.focus()
      return null
    },
    MEMO,
    line,
    ch,
  )
}

async function cursor(): Promise<{ line: number; ch: number }> {
  return browser.execute((p: string) => {
    const leaf = (window as any).app.workspace.getLeavesOfType('markdown').find((x: any) => x.view.file?.path === p)
    const c = leaf.view.editor.getCursor()
    return { line: c.line as number, ch: c.ch as number }
  }, MEMO)
}

/** 一覧を開いて、「差し込み」が選ばれるまで ↓ を押し、Enter で決める */
async function insertFromList(): Promise<void> {
  await browser.keys(CTRL_SPACE)
  await browser.waitUntil(async () => (await helpersNow()).suggest > 0, { timeout: 5000, interval: 100, timeoutMsg: 'Ctrl+Space で一覧が出ない' })
  for (let i = 0; i < 40; i++) {
    const list = await items()
    if (list.some((x) => x.selected && x.label === '差し込み')) break
    await browser.keys(['ArrowDown'])
  }
  await browser.waitUntil(async () => (await items()).some((x) => x.selected && x.label === '差し込み'), { timeout: 3000, interval: 100, timeoutMsg: '「差し込み」が選ばれない' })
  await browser.keys(['Enter'])
  await browser.waitUntil(async () => (await memoText()) === INSERTED, { timeout: 5000, interval: 100, timeoutMsg: `挿入の結果が違う（今: ${JSON.stringify(await memoText())}）` })
}

/** 始まりの状態（ORIG）に戻し、ライブプレビューで空の行にカーソルを置く */
async function resetLP(): Promise<void> {
  await writeVaultFile(MEMO, ORIG)
  await openFile(MEMO)
  // 前の場面の編集が残っていると、書き換えがエディタに反映されないことがあるので、エディタの中身も入れ替える
  await browser.execute((p: string, t: string) => {
    const leaf = (window as any).app.workspace.getLeavesOfType('markdown').find((x: any) => x.view.file?.path === p)
    if (leaf && leaf.view.editor.getValue() !== t) leaf.view.editor.setValue(t)
    return null
  }, MEMO, ORIG)
  await browser.waitUntil(async () => (await memoText()) === ORIG, { timeout: 5000, interval: 100, timeoutMsg: '試験の md が元に戻らない' })
  if ((await viewState()).source) {
    await placeCursor(0, 0)
    await browser.keys(ALT_Q_SOURCE)
    await browser.waitUntil(async () => (await viewState()).source === false, { timeout: 3000, interval: 100, timeoutMsg: 'LP に戻らない' })
  }
  await placeCursor(BLANK_LINE, 0)
}

async function closeAll(): Promise<void> {
  const h = await helpersNow()
  if (h.picker > 0 || h.suggest > 0) {
    await browser.keys(['Escape'])
    await browser.waitUntil(async () => {
      const x = await helpersNow()
      return x.picker === 0 && x.suggest === 0
    }, { timeout: 3000, interval: 100, timeoutMsg: '補助・候補が閉じない' })
  }
}

describe('Ctrl+Space の一覧の「差し込み」（実機。M83・TASK-134）', function () {
  this.timeout(120_000)

  before(async () => {
    await installShadowQuery()
    await writeVaultFile(SRC, SRC_TEXT)
    await browser.waitUntil(
      async () => browser.execute((p: string) => ((window as any).app.plugins.plugins['mywork'].index.index.doc(p)?.text ?? '').includes('item'), SRC),
      { timeout: 8000, interval: 200, timeoutMsg: '元の md が索引に入らない' },
    )
    await writeVaultFile(MEMO, ORIG)
    await openFile(MEMO)
    await browser.waitUntil(async () => (await memoText()) === ORIG, { timeout: 5000, interval: 100 })
  })

  after(async () => {
    await closeAll()
    await deleteVaultFile(SRC)
    await deleteVaultFile(MEMO)
  })

  it('K1（出る）：ライブプレビューで空の行から Ctrl+Space を押すと一覧が出て、「差し込み」と「わからない」が含まれる', async () => {
    await resetLP()
    await browser.keys(CTRL_SPACE)
    await browser.waitUntil(async () => (await helpersNow()).suggest > 0, { timeout: 5000, interval: 100, timeoutMsg: 'Ctrl+Space で一覧が出ない' })
    const t = await suggestText()
    expect(t).toContain('差し込み')
    expect(t).toContain('わからない')
    await closeAll()
  })

  it('K2（挿入）：「差し込み」を選ぶと、空の行が 3 行（```include・[[]]・```）になり、カーソルは [[ と ]] の間、一覧が閉じ、部品は 0 個', async () => {
    await resetLP()
    await insertFromList()
    expect(await cursor()).toEqual({ line: 4, ch: 2 })
    expect((await helpersNow()).suggest).toBe(0)
    expect(await frameCount()).toBe(0)
  })

  it('K3（打つと枠が出る）：そのまま keysrc#proj#tasks と打つと、行が [[keysrc#proj#tasks]]・部品が 1 個・名前が proj › tasks・中身に item。打つ間にモーダルは 0 個', async () => {
    await resetLP()
    await insertFromList()
    await browser.keys(Array.from('keysrc#proj#tasks'))
    expect(await modalCount()).toBe(0)
    await browser.waitUntil(async () => (await memoText()).includes('[[keysrc#proj#tasks]]'), { timeout: 5000, interval: 100, timeoutMsg: '打った文字が入らない' })
    await browser.waitUntil(async () => (await frameCount()) === 1, { timeout: 5000, interval: 100, timeoutMsg: '打ったあと部品が 1 個出ない' })
    const name = await browser.execute(() => ((window as unknown as MwWin).mwq('.workspace-leaf.mod-active [data-testid="mw-include-label"]')?.textContent ?? '').trim())
    expect(name).toBe('proj › tasks')
    await browser.waitUntil(async () => (await browser.execute(() => ((window as unknown as MwWin).mwq('.workspace-leaf.mod-active [data-testid="mw-include-body"]')?.textContent ?? '').includes('item'))), {
      timeout: 5000,
      interval: 200,
      timeoutMsg: '中身に item が出ない',
    })
  })

  it('K4（Ctrl+Z）：挿入の直後に Ctrl+Z を 1 回押すと、md が挿入の前（空の行）と 1 文字も違わない', async () => {
    await resetLP()
    await insertFromList()
    await browser.execute((p: string) => {
      const leaf = (window as any).app.workspace.getLeavesOfType('markdown').find((x: any) => x.view.file?.path === p)
      ;(window as any).app.workspace.setActiveLeaf(leaf, { focus: true })
      leaf.view.editor.cm.focus()
      return null
    }, MEMO)
    await browser.keys(['Control', 'z'])
    await browser.waitUntil(async () => (await memoText()) === ORIG, { timeout: 3000, interval: 100, timeoutMsg: 'Ctrl+Z で元に戻らない' })
  })

  it('K5（ソースモード）：Alt+Q でソースモードにして、同じ操作で同じ結果になる（ソースモードのまま）。打つと部品が 1 個出る', async () => {
    await resetLP()
    await placeCursor(0, 0)
    await browser.keys(ALT_Q_SOURCE)
    await browser.waitUntil(async () => (await viewState()).source === true, { timeout: 3000, interval: 100, timeoutMsg: 'ソースモードにならない' })
    await placeCursor(BLANK_LINE, 0)
    await insertFromList()
    expect(await cursor()).toEqual({ line: 4, ch: 2 })
    expect((await viewState()).source).toBe(true)
    await browser.keys(Array.from('keysrc#proj#tasks'))
    await browser.waitUntil(async () => (await frameCount()) === 1, { timeout: 5000, interval: 100, timeoutMsg: 'ソースモードで打ったあと部品が 1 個出ない' })
    expect((await viewState()).source).toBe(true)
  })

  it('K6（出ない場所）：[[ と ]] の間では一覧が出ない。文の行（前の行）と見出しの行で出た一覧に「差し込み」が含まれない', async () => {
    // [[ と ]] の間
    await resetLP()
    await insertFromList()
    await placeCursor(4, 2)
    await browser.keys(CTRL_SPACE)
    await browser.pause(500)
    expect((await helpersNow()).suggest).toBe(0)
    await closeAll()
    // 文の行の行末
    await resetLP()
    await placeCursor(2, 3)
    await browser.keys(CTRL_SPACE)
    await browser.waitUntil(async () => (await helpersNow()).suggest > 0 || (await memoText()) === ORIG, { timeout: 3000, interval: 100 })
    if ((await helpersNow()).suggest > 0) expect(await suggestText()).not.toContain('差し込み')
    await closeAll()
    // 見出しの行
    await resetLP()
    await placeCursor(0, 3)
    await browser.keys(CTRL_SPACE)
    await browser.waitUntil(async () => (await helpersNow()).suggest > 0 || (await memoText()) === ORIG, { timeout: 3000, interval: 100 })
    if ((await helpersNow()).suggest > 0) expect(await suggestText()).not.toContain('差し込み')
    await closeAll()
  })

  it('K7（記録だけ）：挿入の直後に k と打ち、Obsidian 自身の [[ のリンク候補の個数を記録する（出ても出なくても通す）', async () => {
    await resetLP()
    await insertFromList()
    await browser.keys(['k'])
    await browser.pause(500)
    const links = await browser.execute(() => document.querySelectorAll('.suggestion-container .suggestion-item').length)
    console.log('[TASK-134 K7] ' + JSON.stringify({ links }))
    // Obsidian の候補が出ていれば、Escape で閉じる
    if (links > 0) await browser.keys(['Escape'])
    expect(links).toBeGreaterThanOrEqual(0)
  })
})
