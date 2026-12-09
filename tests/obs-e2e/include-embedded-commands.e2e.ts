import { browser, expect } from '@wdio/globals'
import { deleteVaultFile, readVaultFile, writeVaultFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

// 差し込みの中（埋め込みエディタ）にフォーカスがあるとき、ホットキー（Ctrl+L）で動く Obsidian のエディタのコマンドが、外のメモでなく中に効くことを実機で確かめる（M96・TASK-154）。
// 入口は利用者の操作（枠の中の行を本物のマウスで押す・本物のキー）。試験の md は spec だけの名前で、after で消す。
// ホットキーの割り当ては app.hotkeyManager.setHotkeys で変え、終わりに元（既定）に戻す（vault の設定を汚さない）。

const SOURCE = '案件/測定元.md'
const MEMO = '会議/測定.md'
const SOURCE_TEXT = '# 元の案件\n## タスク\n- [ ] 元のタスク\n普通の文\n# 後ろ\n- 範囲の外\n'
const MEMO_TEXT = '# 測定\n\n前の行\n```include\n[[測定元#元の案件#タスク]]\n```\n後の行\n'
const ACTIVE = '.workspace-leaf.mod-active'
const CHECK = 'editor:toggle-checklist-status'
const BULLET = 'editor:toggle-bullet-list'

type Point = { x: number; y: number }

async function waitFor(fn: () => Promise<boolean>, msg: string, timeout = 8000): Promise<void> {
  await browser.waitUntil(fn, { timeout, interval: 150, timeoutMsg: msg })
}

async function openMemo(): Promise<void> {
  // 埋め込みのあるメモでは getActiveFile() を待てないことがあるので、葉の持ち主で待つ（include-embedded.e2e.ts と同じ）
  await browser.execute((p: string) => {
    const app = (window as any).app
    void app.workspace.getLeaf(false).openFile(app.vault.getAbstractFileByPath(p))
    return null
  }, MEMO)
  await waitFor(
    async () => browser.execute((p: string) => (window as any).app.workspace.getLeavesOfType('markdown').some((l: any) => l.view.file?.path === p && !!l.view.editor?.getValue), MEMO),
    'メモが開かない',
  )
  await waitFor(async () => browser.execute((a: string) => document.querySelectorAll(`${a} .mw-nested-embedded`).length >= 1, ACTIVE), '埋め込みの編集欄が出ない')
}

async function closeMemo(): Promise<void> {
  await browser.execute(() => {
    ;(window as any).app.workspace.detachLeavesOfType('markdown')
    return null
  })
}

/** 外のメモのエディタの文字 */
async function outerText(): Promise<string> {
  return browser.execute((p: string) => {
    const leaf = (window as any).app.workspace.getLeavesOfType('markdown').find((l: any) => l.view.file?.path === p)
    return leaf.view.editor.getValue() as string
  }, MEMO)
}

/** 外のカーソルを line に置く。focus が true なら外にフォーカスを置く */
async function outerCursor(line: number, focus: boolean): Promise<void> {
  await browser.execute((p: string, l: number, f: boolean) => {
    const leaf = (window as any).app.workspace.getLeavesOfType('markdown').find((l2: any) => l2.view.file?.path === p)
    ;(window as any).app.workspace.setActiveLeaf(leaf, { focus: false })
    leaf.view.editor.setCursor({ line: l, ch: 0 })
    if (f) leaf.view.editor.focus()
    return null
  }, MEMO, line, focus)
}

/** 中の、text を含む行の（左から 60px の）画面の座標 */
async function innerLinePoint(text: string): Promise<Point> {
  const p = await browser.execute((a: string, t: string) => {
    const el = Array.from(document.querySelectorAll(`${a} .mw-nested-embedded .cm-line`)).find((l) => (l.textContent ?? '').includes(t)) as HTMLElement | undefined
    if (!el) return null
    const r = el.getBoundingClientRect()
    return { x: Math.round(r.left + 60), y: Math.round(r.top + r.height / 2) }
  }, ACTIVE, text)
  if (!p) throw new Error(`中に「${text}」の行がない`)
  return p
}

/** 本物のマウスで中の行を押して、行末へ（フォーカスが中になる） */
async function clickInner(text: string): Promise<void> {
  const p = await innerLinePoint(text)
  await browser.action('pointer', { parameters: { pointerType: 'mouse' } }).move(p).down().up().perform()
  await browser.keys(['End'])
}

async function sourceHas(text: string): Promise<boolean> {
  return ((await readVaultFile(SOURCE)) ?? '').split('\n').includes(text)
}

describe('差し込みの中のホットキーのコマンド（M96・TASK-154）', function () {
  this.timeout(180_000)
  let defaults: { check: unknown; bullet: unknown } = { check: null, bullet: null }

  before(async () => {
    await installShadowQuery()
    defaults = await browser.execute((c: string, b: string) => {
      const hm = (window as any).app.hotkeyManager
      return { check: hm.getHotkeys(c) ?? null, bullet: hm.getHotkeys(b) ?? null }
    }, CHECK, BULLET)
    await writeVaultFile(SOURCE, SOURCE_TEXT)
    await writeVaultFile(MEMO, MEMO_TEXT)
    await waitFor(
      async () => browser.execute((p: string) => ((window as any).app.plugins.plugins['mywork'].index.index.doc(p)?.text ?? '').includes('範囲の外'), SOURCE),
      '元の md が索引に入らない',
    )
    await openMemo()
  })

  after(async () => {
    // ホットキーを元に戻す（null は「カスタムなし」＝既定のまま）
    await browser.execute((c: string, b: string, d: any) => {
      const hm = (window as any).app.hotkeyManager
      hm.setHotkeys(c, d.check ?? [])
      hm.setHotkeys(b, d.bullet ?? [])
      return null
    }, CHECK, BULLET, defaults)
    await closeMemo()
    await deleteVaultFile(MEMO).catch(() => undefined)
    await deleteVaultFile(SOURCE).catch(() => undefined)
  })

  it('場面 1：[操作] 外のカーソルは「前の行」・中の「普通の文」を押して Ctrl+L [結果] 差し込み元が「- [ ] 普通の文」になり、外のメモは 1 文字も変わらない', async () => {
    await outerCursor(2, false)
    await clickInner('普通の文')
    await browser.keys(['Control', 'l'])
    await waitFor(async () => sourceHas('- [ ] 普通の文'), `Ctrl+L で差し込み元が変わらない（元: ${JSON.stringify(await readVaultFile(SOURCE))}）`)
    expect(await outerText()).toBe(MEMO_TEXT)
    expect(await readVaultFile(MEMO)).toBe(MEMO_TEXT)
  })

  it('場面 4：[操作] 中で Ctrl+L の直後 [結果] getActiveFile() は外のメモのまま', async () => {
    const active = await browser.execute(() => (window as any).app.workspace.getActiveFile()?.path as string)
    expect(active).toBe(MEMO)
  })

  it('場面 6：[操作] 中で Ctrl+Z [結果] 差し込み元が「普通の文」に戻る（Obsidian の履歴）', async () => {
    await browser.keys(['Control', 'z'])
    await waitFor(async () => sourceHas('普通の文'), `Ctrl+Z で戻らない（元: ${JSON.stringify(await readVaultFile(SOURCE))}）`)
    expect(await outerText()).toBe(MEMO_TEXT)
  })

  it('場面 3（対照）：[操作] 外の「前の行」にフォーカスして Ctrl+L [結果] 外の 3 行目が「- [ ] 前の行」になり、差し込み元は変わらない', async () => {
    const before = await readVaultFile(SOURCE)
    await outerCursor(2, true)
    await browser.keys(['Control', 'l'])
    await waitFor(async () => (await outerText()).split('\n')[2] === '- [ ] 前の行', `外の 3 行目が変わらない（外: ${JSON.stringify((await outerText()).split('\n')[2])}）`)
    expect(await readVaultFile(SOURCE)).toBe(before)
    // 次の場面のために、メモを元の文字に戻して開き直す
    await closeMemo()
    await writeVaultFile(MEMO, MEMO_TEXT)
    await openMemo()
  })

  it('場面 2：[操作] Ctrl+L を editor:toggle-bullet-list に割り当て、中の「普通の文」で Ctrl+L [結果] 差し込み元が「- 普通の文」になり、外のメモは変わらない', async () => {
    await browser.execute((c: string, b: string) => {
      const hm = (window as any).app.hotkeyManager
      hm.setHotkeys(c, [])
      hm.setHotkeys(b, [{ modifiers: ['Mod'], key: 'L' }])
      return null
    }, CHECK, BULLET)
    await outerCursor(2, false)
    await clickInner('普通の文')
    await browser.keys(['Control', 'l'])
    await waitFor(async () => sourceHas('- 普通の文'), `Ctrl+L（リスト化）で差し込み元が変わらない（元: ${JSON.stringify(await readVaultFile(SOURCE))}）`)
    expect(await outerText()).toBe(MEMO_TEXT)
    expect(await readVaultFile(MEMO)).toBe(MEMO_TEXT)
  })

  const suggestLabels = async () =>
    browser.execute(() => ((window as unknown as MwWin).mwqa('[data-testid="mw-suggest-item"]')).map((e) => (e.textContent ?? '').trim()))

  /**
   * 一覧を一番下までスクロールした（ホイールで下まで送った）ときの最後の項目の中心を測る（項目を中ほどへ寄せる回避はしない）。
   * 中心にある要素が項目自身（またはその中）か（ステータスバーなどに重なっていないか）、ステータスバーの上端・項目の下端・一覧の下端・窓の高さも返す
   * （editor TASK-141・142：一覧の下端を、ステータスバーの上端＝host.viewportBottom() の内に収める）
   */
  async function lastItemPoint(): Promise<{ x: number; y: number; label: string; hit: boolean; itemBottom: number; hostBottom: number; statusTop: number | null; innerHeight: number }> {
    return browser.execute(() => {
      const items = (window as unknown as MwWin).mwqa('[data-testid="mw-suggest-item"]') as HTMLElement[]
      const el = items[items.length - 1]
      // 一覧は窓に合わせた高さの中でスクロールする。ホイールで一番下まで送った状態にする
      const scroller = (el.getRootNode() as ShadowRoot).host as HTMLElement | undefined
      if (scroller) scroller.scrollTop = scroller.scrollHeight
      const r = el.getBoundingClientRect()
      const x = Math.round(r.left + r.width / 2)
      const y = Math.round(r.top + r.height / 2)
      const root = el.getRootNode() as Document | ShadowRoot
      const top = root.elementFromPoint(x, y)
      const status = document.querySelector('.status-bar') as HTMLElement | null
      return {
        x,
        y,
        label: (el.textContent ?? '').trim(),
        hit: !!top && (top === el || el.contains(top)),
        itemBottom: Math.round(r.bottom),
        hostBottom: Math.round(((root as ShadowRoot).host?.getBoundingClientRect().bottom ?? 0)),
        statusTop: status ? Math.round(status.getBoundingClientRect().top) : null,
        innerHeight: window.innerHeight,
      }
    })
  }

  it('場面 7（TASK-159）：[操作] 中の行で Ctrl+Space → 一覧を一番下まで送って、最後の項目を本物のマウス（要素へ移動して押す）で選ぶ [結果] 項目の中心が項目自身（ステータスバーに重ならない）で、選べて一覧が閉じる', async () => {
    // 「会議の挿入」は 空の行・見出し・タスク・リストの行にだけ出る（文の行には出ない）。前の場面に頼らず、リストの行「- 普通の文」のある状態から始める
    await closeMemo()
    await writeVaultFile(SOURCE, SOURCE_TEXT.replace('\n普通の文\n', '\n- 普通の文\n'))
    await writeVaultFile(MEMO, MEMO_TEXT)
    await openMemo()
    await outerCursor(2, false)
    await clickInner('普通の文')
    await browser.keys(['Control', ' '])
    await waitFor(async () => (await suggestLabels()).length > 0, 'Ctrl+Space で候補が出ない')
    const p = await lastItemPoint()
    console.log(`[TASK-159 場面 7] ${JSON.stringify(p)}`)
    expect(p.hit).toBe(true)
    // 押す項目が「会議の挿入」であること（最後の項目）
    expect(p.label).toContain('会議の挿入')
    await browser.action('pointer', { parameters: { pointerType: 'mouse' } }).move({ x: p.x, y: p.y }).down().up().perform()
    await waitFor(async () => (await suggestLabels()).length === 0, `最後の項目（${p.label}）を押しても一覧が閉じない（選べない）`)
    // 差し込み元に会議が入る（範囲の外は変わらない）。外のメモは変わらない
    await waitFor(async () => ((await readVaultFile(SOURCE)) ?? '').includes('- [ ] 会議 ##会議'), `差し込み元に会議が入らない（元: ${JSON.stringify(await readVaultFile(SOURCE))}）`)
    expect(((await readVaultFile(SOURCE)) as string).endsWith('# 後ろ\n- 範囲の外\n')).toBe(true)
    expect(await outerText()).toBe(MEMO_TEXT)
    expect(await readVaultFile(MEMO)).toBe(MEMO_TEXT)
  })

  it('場面 8（TASK-159。外のエディタ）：[操作] 外のメモの行で Ctrl+Space → 一覧を一番下まで送って、最後の項目を本物のマウスで選ぶ [結果] 中心が項目自身で、選べて一覧が閉じる', async () => {
    await closeMemo()
    await writeVaultFile(MEMO, MEMO_TEXT)
    await openMemo()
    const srcBefore = await readVaultFile(SOURCE)
    await outerCursor(1, true) // 空の行（「会議の挿入」は空の行・見出し・タスク・リストの行に出る）
    await browser.keys(['Control', ' '])
    await waitFor(async () => (await suggestLabels()).length > 0, '外で Ctrl+Space で候補が出ない')
    const p = await lastItemPoint()
    console.log(`[TASK-159 場面 8] ${JSON.stringify(p)}`)
    expect(p.hit).toBe(true)
    expect(p.label).toContain('会議の挿入')
    await browser.action('pointer', { parameters: { pointerType: 'mouse' } }).move({ x: p.x, y: p.y }).down().up().perform()
    await waitFor(async () => (await suggestLabels()).length === 0, `最後の項目（${p.label}）を押しても一覧が閉じない（選べない）`)
    // 外のメモに会議が入る（差し込み元は変わらない）
    await waitFor(async () => (await outerText()).includes('- [ ] 会議 ##会議'), `外のメモに会議が入らない（外: ${JSON.stringify(await outerText())}）`)
    expect(await readVaultFile(SOURCE)).toBe(srcBefore)
  })
})
