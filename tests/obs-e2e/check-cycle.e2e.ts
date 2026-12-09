import { browser, expect } from '@wdio/globals'
import { deleteVaultFile, openFile, readVaultFile, writeVaultFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

// 箱のクリック＝完了 ↔ まだの切り替え、Ctrl＋クリック＝設定 parser.stateCycle の順に 1 つ進む、Alt+X＝完了の切り替え、@DONE の設定を、Obsidian の実機で確かめる（TASK-114）。
// 箱のクリックは、markdownEditor の状態の箱（data-testid="mw-state"）の mousedown を WebDriver の pointer で押す。Ctrl は key の down と同時に送る。
// 試験用の md は、このファイルだけの名前で writeVaultFile する。before で addDoneOnCheck・askGoalOnStart・stateCycle を控えて固定し、after で戻す。
// 前の AC1〜5（WIP → DONE → TODO の循環）は、新 AC1〜5（完了の切り替え）に置き換え、新 AC6〜8（Ctrl＋クリック・設定の順・Shift）を足した。

const LIVE = '循環の確かめ.md'
const SOURCE = '案件/循環元.md'
const MEMO = '会議/循環試験.md'

const LIVE_TEXT = ['# 循環の確かめ', '- [ ] 循環の試験', '- [!] 待ちの試験', 'ふつうの行', ''].join('\n')
const SOURCE_TEXT = '# 循環元の案件\n## タスク\n- [ ] 循環の差し込み\n'
const MEMO_TEXT = '# 循環試験\n\n```include\n[[循環元#循環元の案件#タスク]]\n```\n\n## メモ\n'

const ALT_Q_SOURCE = ['Alt', 'q'] // ソースモードの切り替え（2026-12-09 に Ctrl+Q から）
const ALT_X = ['Alt', 'x']

// @DONE の日付（今日。ローカルの日付）
const TODAY = (() => {
  const d = new Date()
  const p = (n: number): string => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
})()

/** 設定 addDoneOnCheck の今の値 */
async function getAddDone(): Promise<boolean> {
  return browser.execute(() => (window as any).app.plugins.plugins['mywork'].settings.parser.addDoneOnCheck as boolean)
}

/** 設定 addDoneOnCheck を変える（この spec の中だけ。after で戻す） */
async function setAddDone(value: boolean): Promise<void> {
  await browser.execute((v: boolean) => {
    ;(window as any).app.plugins.plugins['mywork'].settings.parser.addDoneOnCheck = v
    return null
  }, value)
}

/** 開いている md の葉の、状態（source が true はソースモード） */
async function viewState(): Promise<{ mode: string; source: boolean }> {
  return browser.execute(() => {
    const s = (window as any).app.workspace.activeLeaf.view.getState()
    return { mode: s.mode as string, source: s.source === true }
  })
}

/** アクティブなエディタのカーソルを、文字 text を含む行の末尾へ置き、フォーカスする */
async function cursorInLine(text: string): Promise<void> {
  await browser.execute((t: string) => {
    const editor = (window as any).app.workspace.activeEditor.editor
    const lines = editor.getValue().split('\n') as string[]
    const line = lines.findIndex((l) => l.includes(t))
    editor.setCursor({ line, ch: lines[line].length })
    editor.focus()
    return null
  }, text)
}

/** 画面の、text を含む行の状態の箱の中央の位置（箱がなければ null） */
async function boxPoint(text: string): Promise<{ x: number; y: number } | null> {
  return browser.execute((t: string) => {
    const leaf = document.querySelector('.workspace-leaf.mod-active') as HTMLElement | null
    const box = Array.from(leaf?.querySelectorAll('[data-testid="mw-state"]') ?? []).find((b) =>
      (b.closest('.cm-line')?.textContent ?? '').includes(t),
    ) as HTMLElement | undefined
    if (!box) return null
    const r = box.getBoundingClientRect()
    if (r.width === 0) return null
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }
  }, text)
}

/** text を含む行の状態の箱を、マウスで押す（mousedown で循環する） */
async function clickBox(text: string): Promise<void> {
  await browser.waitUntil(async () => (await boxPoint(text)) !== null, { timeout: 5000, interval: 100, timeoutMsg: `状態の箱が見つからない: ${text}` })
  const p = await boxPoint(text)
  if (p === null) throw new Error(`状態の箱が見つからない: ${text}`)
  await browser.action('pointer', { parameters: { pointerType: 'mouse' } }).move({ x: p.x, y: p.y }).down().up().perform()
}

/** WebDriver の Control・Shift キー */
const CTRL = ''
const SHIFT = ''
const DEFAULT_CYCLE = ['todo', 'doing', 'waiting', 'done', 'later', 'cancelled', 'planning']

/** 設定（askGoalOnStart・parser.stateCycle）の今の値 */
async function getExtra(): Promise<{ ask: boolean; cycle: string[] }> {
  return browser.execute(() => {
    const s = (window as any).app.plugins.plugins['mywork'].settings
    return { ask: s.askGoalOnStart as boolean, cycle: [...s.parser.stateCycle] as string[] }
  })
}

/** 設定を変えて applySettings する（この spec の before・after・場面 7 だけ） */
async function setExtra(ask: boolean, cycle: string[]): Promise<void> {
  await browser.execute(async (a: boolean, c: string[]) => {
    const p = (window as any).app.plugins.plugins['mywork']
    p.settings.askGoalOnStart = a
    p.settings.parser.stateCycle = c
    await p.applySettings()
    return null
  }, ask, cycle)
}

/** 修飾キーを押したまま、text を含む行の箱を左クリックする */
async function modClick(text: string, key: string): Promise<void> {
  await browser.waitUntil(async () => (await boxPoint(text)) !== null, { timeout: 5000, interval: 100, timeoutMsg: `状態の箱が見つからない: ${text}` })
  const p = await boxPoint(text)
  if (p === null) throw new Error(`状態の箱が見つからない: ${text}`)
  await browser.actions([
    browser.action('key').down(key).pause(100).pause(100).pause(100).up(key),
    browser
      .action('pointer', { parameters: { pointerType: 'mouse' } })
      .pause(100)
      .move({ x: p.x, y: p.y, origin: 'viewport' })
      .down()
      .up(),
  ])
}

/** アクティブな葉の mw-state-flash の字 */
async function flashText(): Promise<string> {
  return browser.execute(() => document.querySelector('.workspace-leaf.mod-active [data-testid="mw-state-flash"]')?.textContent ?? '')
}

async function flashCount(): Promise<number> {
  return browser.execute(() => document.querySelectorAll('.workspace-leaf.mod-active [data-testid="mw-state-flash"]').length)
}

/** ファイルの内容に line が入るまで待つ */
async function waitFileHas(path: string, line: string, msg: string): Promise<void> {
  await browser.waitUntil(async () => ((await readVaultFile(path)) ?? '').includes(line), {
    timeout: 5000,
    interval: 100,
    timeoutMsg: `${msg}（期待: ${line}）`,
  }).catch(async (e: Error) => {
    throw new Error(`${e.message} 実際: ${JSON.stringify(await readVaultFile(path))}`)
  })
}

/** 名前の flash（1 秒で消える）が text を含むまで、50ms ごとに見る。操作の直後（ファイルを待つ前）に呼ぶ */
async function waitFlash(text: string): Promise<void> {
  await browser.waitUntil(async () => (await flashText()).includes(text), { timeout: 3000, interval: 50, timeoutMsg: `flash に「${text}」が出ない` })
}

/** 差し込みの枠の中の文字（見えているもの）。読み込みが要る枠は、読み込む */
async function frameText(): Promise<string> {
  return browser.execute(() => {
    const root = document.querySelector('.workspace-leaf.mod-active') as HTMLElement
    return (root.querySelector('[data-testid="mw-include-body"]')?.textContent ?? '').trim()
  })
}

/** 枠の中の、text を含む行の、text の最初の文字の中央をクリックして、中のエディタにカーソルを置く（include-mode.e2e.ts と同じ） */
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

/** 中のタスクの行の末尾へカーソルを置く（Alt+X の前） */
async function cursorAtInnerTask(): Promise<void> {
  await clickInFrame('循環の差し込み')
  await browser.keys(['End'])
}

describe('完了の切り替え・Ctrl＋クリック・Alt+X・@DONE の設定（Obsidian の実機）', () => {
  let addDoneWas = false
  let extraWas: { ask: boolean; cycle: string[] } = { ask: true, cycle: DEFAULT_CYCLE }

  before(async () => {
    await installShadowQuery()
    addDoneWas = await getAddDone()
    extraWas = await getExtra()
    await setAddDone(false)
    await setExtra(false, DEFAULT_CYCLE)
    await writeVaultFile(LIVE, LIVE_TEXT)
    await openFile(LIVE)
  })

  after(async () => {
    await setAddDone(addDoneWas)
    await setExtra(extraWas.ask, extraWas.cycle)
    if ((await viewState()).source) {
      await browser.keys(ALT_Q_SOURCE)
      await browser.waitUntil(async () => (await viewState()).source === false, { timeout: 3000, interval: 100 })
    }
    await deleteVaultFile(LIVE)
    await deleteVaultFile(SOURCE)
    await deleteVaultFile(MEMO)
  })

  it('AC1: 既定 OFF で、箱を 2 回クリックすると [ ] → [x] → [ ]。@DONE の行は出ず、mw-state-flash は 0 個', async () => {
    expect(await getAddDone()).toBe(false)
    await clickBox('循環の試験')
    await waitFileHas(LIVE, '- [x] 循環の試験', '1 回目のクリックで完了にならない')
    expect(await flashCount()).toBe(0)
    await clickBox('循環の試験')
    await waitFileHas(LIVE, '- [ ] 循環の試験', '2 回目のクリックでまだに戻らない')
    expect(await readVaultFile(LIVE)).not.toContain('@DONE')
    expect(await flashCount()).toBe(0)
  })

  it('AC2: 設定を ON にして箱をクリックすると [x] と @DONE が入り、もう一度で [ ] になり @DONE が消える', async () => {
    await setAddDone(true)
    try {
      expect(await getAddDone()).toBe(true)
      await clickBox('循環の試験')
      await waitFileHas(LIVE, '- [x] 循環の試験', 'ON の 1 回目で完了にならない')
      await waitFileHas(LIVE, `  - @DONE: ${TODAY}`, 'ON の 1 回目で @DONE が入らない')
      await clickBox('循環の試験')
      await waitFileHas(LIVE, '- [ ] 循環の試験', 'ON の 2 回目でまだに戻らない')
      await browser.waitUntil(async () => !((await readVaultFile(LIVE)) ?? '').includes('@DONE'), {
        timeout: 5000,
        interval: 100,
        timeoutMsg: 'ON の 2 回目で @DONE が消えない',
      })
    } finally {
      await setAddDone(false)
    }
  })

  it('AC3: カーソルをタスクの行に置いて Alt+X を 2 回で [ ] → [x] → [ ]。ソースモードでも同じ（ライブの 1 回目は flash に「完了」）', async () => {
    expect(await getAddDone()).toBe(false)
    // ライブプレビュー
    await cursorInLine('循環の試験')
    await browser.keys(ALT_X)
    await waitFlash('完了')
    await waitFileHas(LIVE, '- [x] 循環の試験', 'Alt+X の 1 回目で完了にならない（ライブプレビュー）')
    await browser.keys(ALT_X)
    await waitFileHas(LIVE, '- [ ] 循環の試験', 'Alt+X の 2 回目でまだに戻らない（ライブプレビュー）')
    expect(await readVaultFile(LIVE)).not.toContain('@DONE')

    // ソースモード
    await browser.keys(ALT_Q_SOURCE)
    await browser.waitUntil(async () => (await viewState()).source === true, { timeout: 3000, interval: 100, timeoutMsg: 'Ctrl+Q でソースモードにならない' })
    await cursorInLine('循環の試験')
    await browser.keys(ALT_X)
    await waitFileHas(LIVE, '- [x] 循環の試験', 'Alt+X の 1 回目で完了にならない（ソースモード）')
    await browser.keys(ALT_X)
    await waitFileHas(LIVE, '- [ ] 循環の試験', 'Alt+X の 2 回目でまだに戻らない（ソースモード）')

    await browser.keys(ALT_Q_SOURCE)
    await browser.waitUntil(async () => (await viewState()).source === false, { timeout: 3000, interval: 100, timeoutMsg: 'Ctrl+Q でライブプレビューに戻らない' })
  })

  it('AC4: 差し込みの中のタスクで Alt+X を 2 回押すと、元のファイルが [x] → [ ] になる', async () => {
    await writeVaultFile(SOURCE, SOURCE_TEXT)
    await writeVaultFile(MEMO, MEMO_TEXT)
    // 差し込み元が索引に入ってから、差し込み先を開く（include-mode.e2e.ts と同じ順。先に開くと、枠が「ファイルが見つかりません」で作られることがある）
    await browser.waitUntil(
      async () => browser.execute((p: string) => ((window as any).app.plugins.plugins['mywork'].index.index.doc(p)?.text ?? '').includes('循環の差し込み'), SOURCE),
      { timeout: 5000, interval: 100 },
    )
    await openFile(MEMO)
    // include-mode.e2e.ts と同じ手順：エディタの値が読めるまで待ち、外のエディタにカーソルを置いてフォーカスする
    await browser.waitUntil(
      async () =>
        browser.execute((p: string) => (window as any).app.workspace.getLeavesOfType('markdown').some((l: any) => l.view.file?.path === p && !!l.view.editor?.getValue), MEMO),
      { timeout: 5000, interval: 100 },
    )
    await browser.execute(() => {
      const e = (window as any).app.workspace.activeEditor.editor
      e.setCursor({ line: 0, ch: 0 })
      e.focus()
      return null
    })
    try {
      await browser.waitUntil(async () => (await frameText()).includes('循環の差し込み'), { timeout: 8000, interval: 200 })
    } catch (e) {
      // 診断（原因を調べるため。判定は変えていない）：枠の DOM の印・解決の結果・見出しの名前
      const diag = await browser.execute((m: string, src: string) => {
        const root = document.querySelector('.workspace-leaf.mod-active') as HTMLElement | null
        const ids = Array.from(root?.querySelectorAll('[data-testid^="mw-include"]') ?? []).map((e) => e.getAttribute('data-testid'))
        const err = root?.querySelector('[data-testid="mw-include-error"]')?.textContent ?? null
        const idx = (window as any).app.plugins.plugins['mywork'].index.index
        const res = idx.findFile('循環元', m)
        const titles = (idx.doc(src)?.headings ?? []).map((h: any) => h.title)
        return { ids, err, res, titles, active: (window as any).app.workspace.getActiveFile()?.path ?? null }
      }, MEMO, SOURCE)
      throw new Error(`差し込みの枠に中身が出ない: ${JSON.stringify(diag)} / ${(e as Error).message}`)
    }

    await cursorAtInnerTask()
    await browser.keys(ALT_X)
    await waitFileHas(SOURCE, '- [x] 循環の差し込み', '中の Alt+X の 1 回目で元のファイルが完了にならない')
    await cursorAtInnerTask()
    await browser.keys(ALT_X)
    await waitFileHas(SOURCE, '- [ ] 循環の差し込み', '中の Alt+X の 2 回目で元のファイルがまだに戻らない')
    expect(await readVaultFile(MEMO)).toBe(MEMO_TEXT)
  })

  it('AC5: 待ち（[!]）の箱をクリックすると [x]。タスクでない行で Alt+X を押しても文字は変わらない', async () => {
    await openFile(LIVE)
    await clickBox('待ちの試験')
    await waitFileHas(LIVE, '- [x] 待ちの試験', '待ち（[!]）の箱のクリックで完了にならない')

    await cursorInLine('ふつうの行')
    const before = (await readVaultFile(LIVE)) ?? ''
    await browser.keys(ALT_X)
    expect(await readVaultFile(LIVE)).toBe(before)
  })

  it('AC6: 箱を Ctrl＋クリックすると既定の順に [ ] → [>] → [!]。名前が出て、カーソル 1 つ・タブは増えない', async () => {
    await openFile(LIVE)
    const leaves = async (): Promise<number> => browser.execute(() => (window as any).app.workspace.getLeavesOfType('markdown').length)
    const leavesBefore = await leaves()
    const textBefore = (await readVaultFile(LIVE)) ?? ''
    await modClick('循環の試験', CTRL)
    await waitFlash('作業中')
    await waitFileHas(LIVE, '- [>] 循環の試験', 'Ctrl＋クリックで作業中にならない')
    expect(await readVaultFile(LIVE)).toBe(textBefore.replace('- [ ] 循環の試験', '- [>] 循環の試験'))
    await modClick('循環の試験', CTRL)
    await waitFlash('待ち')
    await waitFileHas(LIVE, '- [!] 循環の試験', '2 回目の Ctrl＋クリックで待ちにならない')
    expect(await browser.execute(() => (window as any).app.workspace.activeEditor.editor.listSelections().length)).toBe(1)
    expect(await leaves()).toBe(leavesBefore)
    // 戻す（Alt+X で [x] → [ ]）
    await cursorInLine('循環の試験')
    await browser.keys(ALT_X)
    await waitFileHas(LIVE, '- [x] 循環の試験', '戻しの Alt+X 1 回目')
    await browser.keys(ALT_X)
    await waitFileHas(LIVE, '- [ ] 循環の試験', '戻しの Alt+X 2 回目')
  })

  it('AC7: 設定 parser.stateCycle を [todo, done] にすると、Ctrl＋クリックで [ ] → [x]', async () => {
    await setExtra(false, ['todo', 'done'])
    try {
      await modClick('循環の試験', CTRL)
      await waitFileHas(LIVE, '- [x] 循環の試験', '設定の順で [x] にならない')
      await clickBox('循環の試験')
      await waitFileHas(LIVE, '- [ ] 循環の試験', '戻しのクリック')
    } finally {
      await setExtra(false, DEFAULT_CYCLE)
    }
  })

  it('AC8: Shift＋クリックでは 1 秒の間、md が変わらない', async () => {
    const before = (await readVaultFile(LIVE)) ?? ''
    await modClick('循環の試験', SHIFT)
    const start = Date.now()
    let changed = false
    await browser.waitUntil(
      async () => {
        if (((await readVaultFile(LIVE)) ?? '') !== before) changed = true
        return changed || Date.now() - start >= 1000
      },
      { timeout: 3000, interval: 100 },
    )
    expect(changed).toBe(false)
  })
})
