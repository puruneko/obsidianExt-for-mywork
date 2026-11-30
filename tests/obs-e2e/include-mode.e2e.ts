import { browser, expect } from '@wdio/globals'
import { openFile, readVaultFile, writeVaultFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

// 差し込みの中のエディタが、外のエディタのモード（ライブプレビュー・ソースモード）・キー・候補に合うことを、Obsidian の実機で確かめる（M31・TASK-82）。
// 外のモードの切り替えは Ctrl+Q（Obsidian のコマンド。ソースモードの切り替え）。中のキーは既定のキーを WebDriver の keys で押す。
// 試験用の md は、before で writeVaultFile で書く（include.e2e.ts と同じ形。vault のほかの spec の一覧は変えない）。

const SOURCE = '案件/差し込み元.md'
const MEMO = '会議/差し込み試験.md'

const SOURCE_TEXT = '# 元の案件\n## タスク\n- [ ] 元のタスク\n  - @期限: 2026-11-17\n'
const MEMO_TEXT = '# 差し込み試験\n\n```include\n[[差し込み元#元の案件#タスク]]\n```\n\n## メモ\n'

const CTRL_SPACE = ['Control', ' ']
const CTRL_SHIFT_SPACE = ['Control', 'Shift', ' ']
const CTRL_Q = ['Control', 'q']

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

/** 外のエディタ（アクティブな md）のカーソルを、先頭の行に置き、フォーカスする。外の Ctrl+Q を押すための準備 */
async function outerFocus(): Promise<void> {
  await browser.execute(() => {
    const e = (window as any).app.workspace.activeEditor.editor
    e.setCursor({ line: 0, ch: 0 })
    e.focus()
    return null
  })
}

/** 差し込みの枠の中の文字（見えているもの）。読み込みが要る枠は、読み込む */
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

/** 差し込みの枠の数（ライブプレビューの枠。ソースモードでは 0） */
async function frameCount(): Promise<number> {
  return browser.execute(() => document.querySelectorAll('.workspace-leaf.mod-active .mw-include-host').length)
}

/**
 * ライブプレビューの差し込みの見た目。外枠の罫線の太さ・背景・帯の数と、
 * 中の最初の行の左端・外の最初の行の左端（枠の中と外が同じ行の続きに見えるか）
 */
async function frameLook(): Promise<{
  borderTop: string
  borderLeftWidth: string
  borderLeftStyle: string
  borderTopColor: string
  borderRadius: string
  background: string
  bands: number
  heads: number
  innerLeft: number
  outerLeft: number
}> {
  return browser.execute(() => {
    const leaf = document.querySelector('.workspace-leaf.mod-active') as HTMLElement
    const frame = leaf.querySelector('[data-testid="mw-include"]') as HTMLElement
    const cs = getComputedStyle(frame)
    const inner = leaf.querySelector('[data-testid="mw-include-body"] .cm-line') as HTMLElement
    const outer = Array.from(leaf.querySelectorAll('.cm-content')).find((c) => !c.closest('[data-testid="mw-include-body"]'))
    const outerLine = outer?.querySelector('.cm-line') as HTMLElement
    return {
      borderTop: cs.borderTopWidth,
      borderLeftWidth: cs.borderLeftWidth,
      borderLeftStyle: cs.borderLeftStyle,
      borderTopColor: cs.borderTopColor,
      borderRadius: cs.borderTopLeftRadius,
      background: cs.backgroundColor,
      bands: leaf.querySelectorAll('.mw-include-band').length,
      heads: leaf.querySelectorAll('[data-testid="mw-include-head"]').length,
      innerLeft: inner.getBoundingClientRect().left,
      outerLeft: outerLine.getBoundingClientRect().left,
    }
  })
}

/**
 * 罫線の色の透明度（a）。Electron の getComputedStyle は rgba(r, g, b, a) か color(srgb r g b / a) の形で返すので、両方を読む。読めなければ null
 */
function alphaOf(color: string): number | null {
  const rgba = /^rgba?\(([^)]+)\)$/.exec(color.trim())
  if (rgba) {
    const parts = rgba[1].split(/[ ,\/]+/).filter((s) => s !== '')
    return parts.length === 4 ? Number(parts[3]) : 1
  }
  const srgb = /^color\(srgb\s+([^)]+)\)$/.exec(color.trim())
  if (srgb) {
    const parts = srgb[1].split(/[ \/]+/).filter((s) => s !== '')
    return parts.length === 4 ? Number(parts[3]) : 1
  }
  return null
}

/** 外のエディタの、画面に見えている文字（枠の中の文字は除く）。ソースモードでは囲みの ```include が見える */
async function outerVisibleText(): Promise<string> {
  return browser.execute(() => {
    const leaf = document.querySelector('.workspace-leaf.mod-active') as HTMLElement
    const outer = Array.from(leaf.querySelectorAll('.cm-content')).find((c) => !c.closest('[data-testid="mw-include-body"]'))
    return outer?.textContent ?? ''
  })
}

/** アクティブな md の葉の、状態（source が true はソースモード） */
async function viewState(): Promise<{ mode: string; source: boolean }> {
  return browser.execute(() => {
    const s = (window as any).app.workspace.activeLeaf.view.getState()
    return { mode: s.mode as string, source: s.source === true }
  })
}

/**
 * 枠の中の、text を含む行の、text の最初の文字の中央をクリックして、中のエディタにカーソルを置く（呼ぶ側で End を押して行の終わりへ）。
 * 行の右端は使わない。カーソルのタスクの行の右端に、通知のボタンが重なって出るため（markdownEditor の TASK-43。押すとリマインドを追加する。TASK-68）。
 */
async function clickInFrame(text: string): Promise<void> {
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

/** 開いている補助（日付ピッカー）と候補（一覧）の数 */
async function helpersNow(): Promise<{ picker: number; suggest: number }> {
  return browser.execute(() => {
    const w = window as unknown as MwWin
    return {
      picker: w.mwqa('[data-testid="mw-picker"]').length,
      suggest: w.mwqa('[data-testid="mw-suggest"]').length,
    }
  })
}

/** 開いているものを閉じる（Escape）。閉じたことを待つ */
async function closeHelpers(): Promise<void> {
  const h = await helpersNow()
  if (h.picker > 0 || h.suggest > 0) {
    await browser.keys(['Escape'])
    await browser.waitUntil(
      async () => {
        const now = await helpersNow()
        return now.picker === 0 && now.suggest === 0
      },
      { timeout: 3000, interval: 100, timeoutMsg: '補助・候補が閉じない' },
    )
  }
}

/** 候補の一覧が、中のエディタの位置（枠の上下の近く）に出ているか。判定の数値も返す（失敗の原因を見るため） */
async function suggestNearInner(): Promise<{ near: boolean; detail: string }> {
  return browser.execute(() => {
    const w = window as unknown as MwWin
    const s = w.mwqa('[data-testid="mw-suggest"]')[0]?.getBoundingClientRect()
    const body = document.querySelector('.workspace-leaf.mod-active [data-testid="mw-include-body"]')?.getBoundingClientRect()
    const detail = `候補 top=${s?.top} bottom=${s?.bottom} / 枠 top=${body?.top} bottom=${body?.bottom}`
    if (!s || !body) return { near: false, detail }
    return { near: s.top >= body.top - 60 && s.top <= body.bottom + 60, detail }
  })
}

/** 候補の一覧の、text を含む項目の中央（マウスで選ぶための座標） */
async function suggestItemCenter(text: string): Promise<{ x: number; y: number } | null> {
  return browser.execute((t: string) => {
    const w = window as unknown as MwWin
    const el = w.mwqa('[data-testid="mw-suggest-item"]').find((e) => (e.textContent ?? '').includes(t))
    if (!el) return null
    const r = el.getBoundingClientRect()
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }
  }, text)
}

/** 日付ピッカーの「決定」を押す（ボタンの click。ピッカーの中の決定は、Enter と同じ動き） */
async function clickDecide(): Promise<void> {
  await browser.execute(() => {
    const w = window as unknown as MwWin
    ;(w.mwqa('[data-testid="mw-picker-decide"]')[0] as HTMLElement | undefined)?.click()
    return null
  })
}

/** 中のタスクの行の終わりにカーソルを置く（クリックして End） */
async function cursorAtInnerTask(): Promise<void> {
  await clickInFrame('元のタスク')
  await browser.keys(['End'])
}

describe('差し込みの中を、外のモード・キー・候補に合わせる（Obsidian の実機）', () => {
  before(async () => {
    await installShadowQuery()
    await writeVaultFile(SOURCE, SOURCE_TEXT)
    await writeVaultFile(MEMO, MEMO_TEXT)
    await browser.waitUntil(
      async () => browser.execute((p: string) => ((window as any).app.plugins.plugins['mywork'].index.index.doc(p)?.text ?? '').includes('元のタスク'), SOURCE),
      { timeout: 5000, interval: 100 },
    )
    await open(MEMO)
    await outerFocus()
    await waitFrame('元のタスク')
    // 出発点はライブプレビュー
    expect((await viewState()).source).toBe(false)
  })

  after(async () => {
    await closeHelpers()
  })

  // 置き換え（2026-11-30 の要望・markdownEditor M60・TASK-115）: 薄い枠 1px・角丸 4px・左端 8〜10px → 枠なし（上 0・角丸 0）・左に 3px の線・左端 13〜15px。
  // 背景が透明・帯 0 個・ヘッダー 1 つの確かめはそのまま残す
  it('場面 1：ライブプレビューの差し込みは、枠が無く（上の線 0・角丸 0）、左に 3px の線・背景が透明・帯が 0 個で、ヘッダーが 1 つ。中の最初の行の左端は外の行の左端 + 13〜15px', async () => {
    expect((await viewState()).source).toBe(false)
    const look = await frameLook()
    console.log(`[TASK-115 include 場面 1] ${JSON.stringify(look)}`)
    expect(look.borderTop).toBe('0px')
    expect(look.borderLeftWidth).toBe('3px')
    expect(look.borderLeftStyle).toBe('solid')
    expect(look.borderRadius).toBe('0px')
    expect(look.background).toBe('rgba(0, 0, 0, 0)')
    expect(look.bands).toBe(0)
    expect(look.heads).toBe(1)
    const offset = look.innerLeft - look.outerLeft
    expect(offset).toBeGreaterThanOrEqual(13)
    expect(offset).toBeLessThanOrEqual(15)
  })

  it('場面 1（ソースモード）：Ctrl+Q でソースモードにすると、差し込みの枠（mw-include-host）が 0 個になり、囲みの文字が見え、md の文字は変わらない', async () => {
    await outerFocus()
    await browser.keys(CTRL_Q)
    await browser.waitUntil(async () => (await viewState()).source === true, { timeout: 3000, interval: 100, timeoutMsg: 'Ctrl+Q でソースモードにならない' })
    await browser.waitUntil(async () => (await frameCount()) === 0, { timeout: 3000, interval: 100, timeoutMsg: 'ソースモードで差し込みの枠が残る' })
    // 囲みの文字（```include）が、外のエディタの行として見えている（ソースモードは囲みを文字のまま残す）
    expect(await outerVisibleText()).toContain('```include')
    expect(await readVaultFile(MEMO)).toBe(MEMO_TEXT)
  })

  it('場面 1（戻る）：もう一度 Ctrl+Q でライブプレビューに戻ると、枠と中身が戻る', async () => {
    await outerFocus()
    await browser.keys(CTRL_Q)
    await browser.waitUntil(async () => (await viewState()).source === false, { timeout: 3000, interval: 100, timeoutMsg: 'Ctrl+Q でライブプレビューに戻らない' })
    await browser.waitUntil(async () => (await frameCount()) > 0, { timeout: 3000, interval: 100, timeoutMsg: 'ライブプレビューに戻っても枠が出ない' })
    await waitFrame('元のタスク')
  })

  it('場面 2：中のタスクの行の終わりで Ctrl+Space → 候補の一覧が中のエディタの位置で開き、外の文書は変わらない', async () => {
    await cursorAtInnerTask()
    await browser.keys(CTRL_SPACE)
    await browser.waitUntil(async () => (await helpersNow()).suggest > 0, { timeout: 3000, interval: 100, timeoutMsg: '中の Ctrl+Space で候補が出ない' })
    const placed = await suggestNearInner()
    // 外れたときは、座標（detail）をエラーに出す
    if (!placed.near) throw new Error(`候補が中のエディタの位置に出ていない: ${placed.detail}`)
    expect(await readVaultFile(MEMO)).toBe(MEMO_TEXT)
    await closeHelpers()
  })

  it('場面 2（続き）：候補の @実施日時 を選ぶと日付の入力が開き、決定すると 0.5 秒後に元のファイルに @実施日時 が入る', async () => {
    await cursorAtInnerTask()
    await browser.keys(CTRL_SPACE)
    await browser.waitUntil(async () => (await helpersNow()).suggest > 0, { timeout: 3000, interval: 100, timeoutMsg: '中の Ctrl+Space で候補が出ない' })
    await browser.waitUntil(async () => (await suggestItemCenter('実施日時')) !== null, { timeout: 3000, interval: 100, timeoutMsg: '候補に 実施日時 がない' })
    const p = await suggestItemCenter('実施日時')
    await browser.action('pointer', { parameters: { pointerType: 'mouse' } }).move({ x: p!.x, y: p!.y }).down().up().perform()
    await browser.waitUntil(async () => (await helpersNow()).picker > 0, { timeout: 3000, interval: 100, timeoutMsg: '@実施日時 で日付の入力が開かない' })
    await clickDecide()
    await browser.waitUntil(async () => ((await readVaultFile(SOURCE)) ?? '').includes('@実施日時'), {
      timeout: 5000,
      interval: 100,
      timeoutMsg: '決定したあとに元のファイルへ @実施日時 が入らない',
    })
    expect(await readVaultFile(SOURCE)).toContain('@実施日時')
    // 外の文書は、元のファイルの書き込みのときも変わらない
    expect(await readVaultFile(MEMO)).toBe(MEMO_TEXT)
    await closeHelpers()
  })

  it('場面 3a：中の期限の値にカーソルを置いて Ctrl+Shift+Space → 日付の入力が開く。閉じても元のファイルは変わらない', async () => {
    const sourceBefore = (await readVaultFile(SOURCE)) ?? ''
    await clickInFrame('2026-11-17')
    await browser.keys(CTRL_SHIFT_SPACE)
    await browser.waitUntil(async () => (await helpersNow()).picker > 0, { timeout: 3000, interval: 100, timeoutMsg: '中の Ctrl+Shift+Space で日付の入力が開かない' })
    await closeHelpers()
    expect(await readVaultFile(SOURCE)).toBe(sourceBefore)
  })

  it('場面 3b：中のタスクの行で Alt+P → プロパティパネルが開く。元のファイルは変わらない', async () => {
    const sourceBefore = (await readVaultFile(SOURCE)) ?? ''
    await cursorAtInnerTask()
    await browser.keys(['Alt', 'p'])
    await browser.waitUntil(async () => browser.execute(() => (window as unknown as MwWin).mwqa('[data-testid="mw-panel"]').length > 0), {
      timeout: 4000,
      interval: 100,
      timeoutMsg: '中の Alt+P でプロパティパネルが開かない',
    })
    // パネルは外のタブへ移ると閉じる（確かめのあとに、外をクリックして閉じる）
    await browser.execute(() => {
      document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
      return null
    })
    expect(await readVaultFile(SOURCE)).toBe(sourceBefore)
  })

  it('場面 3c：中のタスクの行で Alt+S → 状態が次へ変わり元のファイルに書かれる。Alt+Shift+S で戻る', async () => {
    await cursorAtInnerTask()
    await browser.keys(['Alt', 's'])
    await browser.waitUntil(async () => ((await readVaultFile(SOURCE)) ?? '').includes('- [>] 元のタスク'), { timeout: 5000, interval: 100, timeoutMsg: '中の Alt+S で状態が変わらない' })
    await cursorAtInnerTask()
    await browser.keys(['Alt', 'Shift', 's'])
    await browser.waitUntil(async () => ((await readVaultFile(SOURCE)) ?? '').includes('- [ ] 元のタスク'), { timeout: 5000, interval: 100, timeoutMsg: '中の Alt+Shift+S で状態が戻らない' })
  })

  it('場面 3d：中のタスクの行で Alt+T → リストとタスクが切り替わり元のファイルに書かれる。もう一度 Alt+T で戻る', async () => {
    await cursorAtInnerTask()
    await browser.keys(['Alt', 't'])
    await browser.waitUntil(async () => !((await readVaultFile(SOURCE)) ?? '').includes('- [ ] 元のタスク'), { timeout: 5000, interval: 100, timeoutMsg: '中の Alt+T で切り替わらない' })
    await cursorAtInnerTask()
    await browser.keys(['Alt', 't'])
    await browser.waitUntil(async () => ((await readVaultFile(SOURCE)) ?? '').includes('- [ ] 元のタスク'), { timeout: 5000, interval: 100, timeoutMsg: '中の Alt+T で元に戻らない' })
    expect(await readVaultFile(MEMO)).toBe(MEMO_TEXT)
  })

  // 置き換え（2026-11-29 の要望: 「元を開く」はヘッダーに集約し、マウスを乗せると出るチップは廃止）: マウスを乗せる手順をやめ、乗せる前から見えていることを確かめる
  it('場面 4（開く）：ヘッダーの「開く ↗」（mw-include-open）は、マウスを乗せなくても見えていて（opacity 1・pointer-events auto・高さ 20px）、押すとアクティブなファイルが元のパスになる', async () => {
    const style = await browser.execute(() => {
      const cs = getComputedStyle(document.querySelector('.workspace-leaf.mod-active [data-testid="mw-include-open"]') as HTMLElement)
      return { opacity: cs.opacity, pointerEvents: cs.pointerEvents, height: cs.height }
    })
    expect(style.opacity).toBe('1')
    expect(style.pointerEvents).toBe('auto')
    expect(style.height).toBe('20px')
    const chip = await browser.execute(() => {
      const r = (document.querySelector('.workspace-leaf.mod-active [data-testid="mw-include-open"]') as HTMLElement).getBoundingClientRect()
      return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }
    })
    await browser.action('pointer', { parameters: { pointerType: 'mouse' } }).move({ x: chip.x, y: chip.y }).down().up().perform()
    await browser.waitUntil(
      async () => browser.execute((p: string) => (window as any).app.workspace.activeLeaf?.view?.file?.path === p, SOURCE),
      { timeout: 5000, interval: 100, timeoutMsg: '「元を開く」を押しても元のファイルが開かない' },
    )
  })
})
